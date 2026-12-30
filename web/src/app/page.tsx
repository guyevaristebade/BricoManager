import Link from 'next/link';
import { HomeLink } from '@/components/HomeLink';
import { TapeScene } from '@/components/landing/TapeScene';
import { WallScene } from '@/components/landing/WallScene';
import { Logo } from '@/components/Logo';

const places = [
    { name: 'Garage', tools: 'Perceuse, scie, niveau' },
    { name: 'Cave', tools: 'Peinture, rouleaux, escabeau' },
    { name: 'Cabanon', tools: 'Sécateur, bêche, tondeuse' },
];

export default function Home() {
    return (
        <>
            <header className="site-header">
                <Logo />
                <HomeLink />
            </header>
            <main>
                <WallScene />
                <TapeScene />
                <section className="places">
                    <h2>« Elle est où, la perceuse ? »</h2>
                    <dl>
                        {places.map((place) => (
                            <div key={place.name}>
                                <dt>{place.name}</dt>
                                <dd>{place.tools}</dd>
                            </div>
                        ))}
                    </dl>
                    <p>Crée tes lieux de rangement, prends-les en photo et range chaque outil au bon endroit.</p>
                </section>
                <section className="closing pegboard">
                    <h2>Accroche ton premier outil.</h2>
                    <Link className="button button-ink" href="/inscription">
                        Créer mon atelier
                    </Link>
                </section>
            </main>
        </>
    );
}
