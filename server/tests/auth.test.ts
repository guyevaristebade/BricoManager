import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@config/db';
import { env } from '@config/env';
import { createApp } from '../src/createApp';
import { createTool, createUser, PASSWORD } from './helpers';

const account = { email: 'guy@test.fr', name: 'Guy', password: PASSWORD };
let app = createApp();
beforeEach(() => {
    app = createApp(); // compteur de tentatives remis à zéro
});

const post = (path: string, body = {}, cookie?: string) => {
    const req = request(app).post(`/api/v1/auth${path}`);
    if (cookie) req.set('Cookie', cookie);
    return req.send(body);
};
const cookieOf = (res: request.Response) => res.headers['set-cookie']?.[0]?.split(';')[0] ?? '';

describe('inscription', () => {
    it('crée le compte, le profil et ouvre la session', async () => {
        const res = await post('/register', account).expect(201);
        expect(res.body.data.accessToken).toBeTruthy();
        const user = await prisma.user.findUniqueOrThrow({
            where: { email: account.email },
            include: { profile: true },
        });
        expect(user.password).toMatch(/^\$2[aby]\$12\$/);
        expect(user.profile).not.toBeNull();
    });

    it('ignore un rôle envoyé par le client', async () => {
        await post('/register', { ...account, role: 'ADMIN' }).expect(201);
        expect((await prisma.user.findFirstOrThrow()).role).toBe('USER');
    });

    it('traite la même adresse en majuscules comme un doublon', async () => {
        await post('/register', account).expect(201);
        await post('/register', { ...account, email: 'GUY@Test.fr' }).expect(409);
    });

    it('refuse une adresse jetable', async () => {
        await post('/register', { ...account, email: 'x@yopmail.com' }).expect(400);
    });

    it.each([
        ['trop court', 'Abc123'],
        ['sans majuscule', 'marteau2026'],
        ['sans chiffre', 'Marteaumarteau'],
        ['trop long pour bcrypt', `A1${'é'.repeat(36)}`],
    ])('refuse un mot de passe %s', async (_label, password) => {
        const res = await post('/register', { ...account, password }).expect(400);
        expect(res.body.errors[0].path).toBe('password');
    });
});

describe('connexion', () => {
    beforeEach(() => post('/register', account));

    it('pose un cookie illisible par JavaScript et limité aux routes de session', async () => {
        const res = await post('/login', { email: account.email, password: PASSWORD }).expect(200);
        const cookie = res.headers['set-cookie']![0]!;
        expect(cookie).toContain('HttpOnly');
        expect(cookie).toContain('SameSite=Strict');
        expect(cookie).toContain('Path=/api/v1/auth');
        expect(JSON.stringify(res.body)).not.toContain(cookieOf(res).split('=')[1]);
    });

    it('donne la même réponse pour un e-mail inconnu et un mauvais mot de passe', async () => {
        const wrong = await post('/login', { email: account.email, password: 'Faux123456' }).expect(401);
        const unknown = await post('/login', { email: 'inconnu@test.fr', password: 'Faux123456' }).expect(401);
        expect(wrong.body.message).toBe(unknown.body.message);
    });

    it('bloque après 5 échecs', async () => {
        for (let i = 0; i < 5; i++) await post('/login', { email: account.email, password: 'faux' }).expect(401);
        await post('/login', { email: account.email, password: PASSWORD }).expect(429);
    });

    it('bloque aussi un attaquant qui change d’adresse IP à chaque essai', async () => {
        const attempt = (ip: number, password: string) =>
            post('/login', { email: account.email, password }).set('X-Forwarded-For', `9.9.9.${ip}`);
        for (let i = 0; i < 5; i++) await attempt(i, 'faux').expect(401);
        await attempt(99, PASSWORD).expect(429);
        // Les autres comptes restent accessibles
        await post('/login', { email: 'autre@test.fr', password: 'faux' })
            .set('X-Forwarded-For', '9.9.9.100')
            .expect(401);
    });

    it('utilise l’adresse IP donnée par l’hébergeur, pas celle que le visiteur invente', async () => {
        env.CLIENT_IP_HEADER = 'cf-connecting-ip';
        app = createApp();
        const attempt = (fake: number, real: string) =>
            post('/login', { email: `x${fake}@test.fr`, password: 'faux' })
                .set('X-Forwarded-For', `9.9.9.${fake}`)
                .set('CF-Connecting-IP', real);
        for (let i = 0; i < 5; i++) await attempt(i, '1.1.1.1').expect(401);
        await attempt(50, '1.1.1.1').expect(429);
        await attempt(51, '2.2.2.2').expect(401);
        env.CLIENT_IP_HEADER = undefined;
    });

    it('garde le compte des échecs si l’API redémarre, et le remet à zéro après 15 minutes', async () => {
        const wrong = () => post('/login', { email: account.email, password: 'faux' });
        for (let i = 0; i < 5; i++) await wrong().expect(401);
        app = createApp();
        await wrong().expect(429);
        await prisma.rateLimit.updateMany({ data: { resetAt: Date.now() - 1 } });
        await wrong().expect(401);
    });

    it('compte toutes les tentatives simultanées', async () => {
        const results = await Promise.all(
            Array.from({ length: 12 }, () => post('/login', { email: account.email, password: 'faux' }))
        );
        expect(results.filter((res) => res.status === 401)).toHaveLength(5);
    });

    it('ne compte pas les connexions réussies', async () => {
        for (let i = 0; i < 7; i++) await post('/login', { email: account.email, password: PASSWORD }).expect(200);
    });
});

describe('atelier privé', () => {
    beforeEach(() => {
        env.ALLOWED_EMAILS = ['guy@test.fr', 'second@test.fr'];
    });
    afterEach(() => {
        env.ALLOWED_EMAILS = [];
    });

    it('n’admet que les deux comptes invités', async () => {
        await post('/register', { ...account, email: 'GUY@test.fr' }).expect(201);
        await post('/register', { ...account, email: 'second@test.fr' }).expect(201);
        await post('/register', { ...account, email: 'intrus@test.fr' }).expect(403);
        expect(await prisma.user.count()).toBe(2);
    });

    it('bloque un compte retiré de la liste, même déjà connecté', async () => {
        const cookie = cookieOf(await post('/register', account));
        env.ALLOWED_EMAILS = ['second@test.fr'];
        await post('/refresh', {}, cookie).expect(401);
        await post('/login', { email: account.email, password: PASSWORD }).expect(403);
        await post('/login', { email: account.email, password: 'faux' }).expect(401);
    });

    it('empêche de contourner la liste en changeant d’e-mail', async () => {
        const { accessToken } = (await post('/register', account)).body.data;
        const change = (email: string) =>
            request(app)
                .patch('/api/v1/users/me')
                .set('Authorization', `Bearer ${accessToken}`)
                .send({ email, password: PASSWORD });
        await change('intrus@test.fr').expect(403);
        await change('second@test.fr').expect(200);
    });
});

describe('nombre de comptes limité', () => {
    beforeEach(() => {
        env.MAX_ACCOUNTS = 2;
    });
    afterEach(() => {
        env.MAX_ACCOUNTS = undefined;
    });
    const register = (email: string) => post('/register', { ...account, email });

    it('ferme l’inscription après deux comptes, sans gêner leur connexion', async () => {
        await register('un@test.fr').expect(201);
        await register('deux@test.fr').expect(201);
        await register('trois@test.fr').expect(403);
        await post('/login', { email: 'un@test.fr', password: PASSWORD }).expect(200);
    });

    it('tient quand plusieurs personnes s’inscrivent en même temps', async () => {
        const replies = await Promise.all([1, 2, 3, 4, 5].map((n) => register(`p${n}@test.fr`)));
        expect(replies.filter(({ status }) => status === 201)).toHaveLength(2);
        expect(await prisma.user.count()).toBe(2);
    });

    it('libère une place quand un compte est supprimé', async () => {
        await register('un@test.fr').expect(201);
        await register('deux@test.fr').expect(201);
        await prisma.user.delete({ where: { email: 'un@test.fr' } });
        await register('trois@test.fr').expect(201);
    });
});

describe('session', () => {
    it('stocke seulement l’empreinte du jeton', async () => {
        const token = cookieOf(await post('/register', account)).split('=')[1]!;
        const session = await prisma.session.findFirstOrThrow();
        expect(session.tokenHash).not.toBe(token);
        expect(session.tokenHash).toHaveLength(64);
    });

    it('renouvelle la session et change le jeton', async () => {
        const first = cookieOf(await post('/register', account));
        const res = await post('/refresh', {}, first).expect(200);
        expect(cookieOf(res)).not.toBe(first);
        await request(app)
            .get('/api/v1/users/me')
            .set('Authorization', `Bearer ${res.body.data.accessToken}`)
            .expect(200);
        await post('/refresh', {}, cookieOf(res)).expect(200);
    });

    it('accepte deux onglets qui renouvellent en même temps', async () => {
        const cookie = cookieOf(await post('/register', account));
        const results = await Promise.all([post('/refresh', {}, cookie), post('/refresh', {}, cookie)]);
        expect(results.map((res) => res.status)).toEqual([200, 200]);
        expect(results.filter((res) => cookieOf(res))).toHaveLength(1);
    });

    it('ferme toutes les sessions si un ancien jeton réapparaît', async () => {
        const stolen = cookieOf(await post('/register', account));
        const current = cookieOf(await post('/refresh', {}, stolen));
        await prisma.session.updateMany({ data: { rotatedAt: new Date(Date.now() - 60_000) } });
        await post('/refresh', {}, stolen).expect(401);
        await post('/refresh', {}, current).expect(401);
    });

    it('refuse une session expirée, absente ou inventée', async () => {
        const cookie = cookieOf(await post('/register', account));
        await prisma.session.updateMany({ data: { expiresAt: new Date(0) } });
        await post('/refresh', {}, cookie).expect(401);
        await post('/refresh').expect(401);
        await post('/refresh', {}, 'refresh_token=invente').expect(401);
    });

    it('la déconnexion invalide le jeton côté serveur', async () => {
        const cookie = cookieOf(await post('/register', account));
        await post('/logout', {}, cookie).expect(200);
        await post('/refresh', {}, cookie).expect(401);
    });
});

describe('jeton d’accès', () => {
    const me = (token: string) => request(app).get('/api/v1/users/me').set('Authorization', `Bearer ${token}`);

    it.each(['/users/me', '/tools', '/projects', '/locations', '/categories', '/borrowers', '/loans'])(
        'protège %s',
        async (path) => {
            await request(app).get(`/api/v1${path}`).expect(401);
        }
    );

    it('refuse un jeton sans signature, mal signé ou expiré', async () => {
        const user = await createUser();
        const options = { subject: user.id, issuer: 'bricomanager' };
        const secret = process.env.ACCESS_TOKEN_SECRET!;
        await me(jwt.sign({}, '', { ...options, algorithm: 'none' })).expect(401);
        await me(jwt.sign({}, 'un-autre-secret', options)).expect(401);
        await me(jwt.sign({}, secret, { ...options, expiresIn: -1 })).expect(401);
        await me(user.token).expect(200);
    });
});

describe('compte', () => {
    it('change le mot de passe et ferme les autres appareils', async () => {
        const phone = cookieOf(await post('/register', account));
        const login = await post('/login', { email: account.email, password: PASSWORD });
        const change = (currentPassword: string) =>
            request(app)
                .put('/api/v1/auth/password')
                .set('Authorization', `Bearer ${login.body.data.accessToken}`)
                .send({ currentPassword, newPassword: 'Tournevis2027' });

        await change('mauvais').expect(400);
        const res = await change(PASSWORD).expect(200);
        await post('/refresh', {}, phone).expect(401);
        await post('/refresh', {}, cookieOf(res)).expect(200);
        await post('/login', { email: account.email, password: 'Tournevis2027' }).expect(200);
        const stored = await prisma.user.findFirstOrThrow();
        expect(stored.password).toMatch(/^\$2/);
    });

    it('supprime le compte et toutes ses données', async () => {
        const user = await createUser();
        const other = await createUser();
        await createTool(user.id);
        await createTool(other.id);
        await user.delete('/auth/account').send({ password: 'mauvais' }).expect(400);
        await user.delete('/auth/account').send({ password: PASSWORD }).expect(200);
        expect(await prisma.user.count()).toBe(1);
        expect(await prisma.tool.count()).toBe(1);
        expect(await prisma.location.count()).toBe(1);
    });
});
