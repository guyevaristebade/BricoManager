'use client';

import Link from 'next/link';
import { AuthPage } from '@/components/AuthPage';
import { Field, Form } from '@/components/Form';
import { useSession } from '@/lib/session';

export default function LoginPage() {
    const { login } = useSession();
    return (
        <AuthPage title="Se connecter">
            <Form
                submitLabel="Se connecter"
                onSubmit={(data) => login({ email: String(data.get('email')), password: String(data.get('password')) })}
            >
                <Field name="email" label="E-mail" type="email" autoComplete="email" />
                <Field name="password" label="Mot de passe" type="password" autoComplete="current-password" />
            </Form>
            <p>
                Pas encore de compte ? <Link href="/inscription">Créer mon atelier</Link>
            </p>
        </AuthPage>
    );
}
