'use client';

import Link from 'next/link';
import { AuthPage } from '@/components/AuthPage';
import { Field, Form } from '@/components/Form';
import { useSession } from '@/lib/session';

export default function RegisterPage() {
    const { register } = useSession();
    return (
        <AuthPage title="Créer mon atelier">
            <Form
                submitLabel="Créer mon atelier"
                onSubmit={(data) =>
                    register({
                        name: String(data.get('name')),
                        email: String(data.get('email')),
                        password: String(data.get('password')),
                    })
                }
            >
                <Field name="name" label="Prénom" autoComplete="given-name" />
                <Field name="email" label="E-mail" type="email" autoComplete="email" />
                <Field
                    name="password"
                    label="Mot de passe"
                    type="password"
                    autoComplete="new-password"
                    hint="10 caractères minimum, avec une majuscule et un chiffre"
                />
            </Form>
            <p>
                Déjà un compte ? <Link href="/connexion">Se connecter</Link>
            </p>
        </AuthPage>
    );
}
