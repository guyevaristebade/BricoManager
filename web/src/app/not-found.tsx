import Link from 'next/link';

export default function NotFound() {
    return (
        <main className="auth pegboard">
            <div className="auth-card">
                <h1>Rien n’est accroché ici</h1>
                <p>Cette page n’existe pas ou a été déplacée.</p>
                <Link className="button" href="/">
                    Revenir à l’accueil
                </Link>
            </div>
        </main>
    );
}
