import bcrypt from 'bcryptjs';
import { env } from '@config/env';
import { badRequest, conflict, forbidden, unauthorized } from '@common/errors/httpException';
import { createRefreshToken, hashRefreshToken, signAccessToken } from '@common/utils/tokens';
import { ChangePasswordInput, LoginInput, RegisterInput } from './auth.dto';
import { authRepository } from './auth.repository';

// Repart à zéro à chaque ouverture de l'app.
export const SESSION_DURATION = 30 * 24 * 60 * 60 * 1000;
// Deux onglets peuvent renouveler le même jeton en même temps : ce n'est pas un vol.
const ROTATION_GRACE = 10_000;
const BCRYPT_COST = 12;
// Comparée quand l'e-mail est inconnu, pour que la durée de réponse ne révèle pas qui a un compte.
// Empreinte d'un mot de passe aléatoire que personne ne connaît, au même coût que les vraies.
const DUMMY_HASH = '$2b$12$EI3rpYp691Mfzl6Tk4SJNe9dYa1Eyewy2b8khokakAtN3EPASJ2zy';

// Verrou facultatif : seuls les comptes de ALLOWED_EMAILS peuvent s'inscrire et se connecter.
const isAllowed = (email: string) => env.ALLOWED_EMAILS.length === 0 || env.ALLOWED_EMAILS.includes(email);
const requireAllowed = (email: string) => {
    if (!isAllowed(email)) throw forbidden('Cet atelier est privé : cette adresse n’est pas invitée');
};

const expiry = () => new Date(Date.now() + SESSION_DURATION);

const openSession = async (userId: string) => {
    const refreshToken = createRefreshToken();
    await authRepository.openSession(userId, hashRefreshToken(refreshToken), expiry());
    return { accessToken: signAccessToken(userId), refreshToken };
};

const requirePassword = async (userId: string, password: string) => {
    const user = await authRepository.findById(userId);
    if (!user) throw unauthorized();
    if (!(await bcrypt.compare(password, user.password))) throw badRequest('Mot de passe actuel incorrect');
};

export const authService = {
    register: async (data: RegisterInput) => {
        requireAllowed(data.email);
        if (await authRepository.findByEmail(data.email)) throw conflict('Un compte existe déjà avec cet e-mail');
        const password = await bcrypt.hash(data.password, BCRYPT_COST);
        const user = await authRepository.createUser({ ...data, password }, env.MAX_ACCOUNTS);
        if (!user) throw forbidden('Tous les comptes de cet atelier sont déjà pris');
        return openSession(user.id);
    },

    login: async ({ email, password }: LoginInput) => {
        const user = await authRepository.findByEmail(email);
        const valid = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
        if (!user || !valid) throw unauthorized('E-mail ou mot de passe incorrect');
        requireAllowed(user.email);
        return openSession(user.id);
    },

    refresh: async (token: string | undefined): Promise<{ accessToken: string; refreshToken?: string }> => {
        if (!token) throw unauthorized();
        const hash = hashRefreshToken(token);
        const session = await authRepository.findSession(hash);
        if (!session || session.expiresAt < new Date()) throw unauthorized();
        // Retirer un compte de la liste ferme ses sessions, au plus tard après 15 minutes.
        const user = await authRepository.findById(session.userId);
        if (!user || !isAllowed(user.email)) throw unauthorized();

        if (session.tokenHash !== hash) {
            if (Date.now() - session.rotatedAt.getTime() < ROTATION_GRACE) {
                return { accessToken: signAccessToken(session.userId) };
            }
            // Un ancien jeton réapparaît : il a pu être volé, on ferme toutes les sessions.
            await authRepository.closeAllSessions(session.userId);
            throw unauthorized();
        }

        const refreshToken = createRefreshToken();
        const rotated = await authRepository.rotateSession(session.id, hash, hashRefreshToken(refreshToken), expiry());
        const accessToken = signAccessToken(session.userId);
        return rotated ? { accessToken, refreshToken } : { accessToken };
    },

    logout: async (token: string | undefined) => {
        if (token) await authRepository.closeSession(hashRefreshToken(token));
    },

    // Ferme toutes les sessions ouvertes, puis en rouvre une pour l'appareil courant.
    changePassword: async (userId: string, data: ChangePasswordInput) => {
        await requirePassword(userId, data.currentPassword);
        await authRepository.changePassword(userId, await bcrypt.hash(data.newPassword, BCRYPT_COST));
        return openSession(userId);
    },

    deleteAccount: async (userId: string, password: string) => {
        await requirePassword(userId, password);
        await authRepository.deleteUser(userId);
    },

    requirePassword,
    requireAllowed,
};
