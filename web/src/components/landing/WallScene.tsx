'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ToolArt, type ToolName } from '../ToolArt';

const wall: { name: ToolName; x: number; y: number; peg: [number, number]; loan?: { who: string; since: string } }[] = [
    { name: 'saw', x: 40, y: 50, peg: [150, 50], loan: { who: 'Chez Maman', since: 'depuis 3 semaines' } },
    { name: 'drill', x: 590, y: 40, peg: [96, 110], loan: { who: 'Chez Karim', since: 'depuis 12 jours' } },
    { name: 'hammer', x: 50, y: 280, peg: [58, 40] },
    { name: 'wrench', x: 290, y: 280, peg: [47, 80] },
    { name: 'screwdriver', x: 435, y: 280, peg: [27, 12] },
    { name: 'level', x: 540, y: 380, peg: [86, 12], loan: { who: 'Chez Thomas', since: 'depuis hier' } },
    { name: 'pliers', x: 550, y: 510, peg: [70, 92] },
    { name: 'tape', x: 780, y: 550, peg: [62, 54] },
];

export function WallScene() {
    const root = useRef<HTMLElement>(null);

    useEffect(() => {
        gsap.registerPlugin(ScrollTrigger);
        const media = gsap.matchMedia(root);
        // Sans animation demandée par la personne, la page reste fixe et montre tous les textes.
        media.add('(prefers-reduced-motion: no-preference)', () => {
            const timeline = gsap.timeline({
                defaults: { ease: 'power1.inOut' },
                scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
            });
            const exits = [
                { x: -900, y: -260, rotation: -38 },
                { x: 700, y: -520, rotation: 42 },
                { x: 900, y: 160, rotation: 24 },
            ];
            const loaned = gsap.utils.toArray<SVGGElement>('.is-loaned');
            const tags = gsap.utils.toArray<SVGGElement>('.tag');
            const texts = gsap.utils.toArray<HTMLElement>('.wall-text');

            gsap.set(texts.slice(1), { autoAlpha: 0, y: 60 });
            gsap.set(tags, { autoAlpha: 0, rotation: -28, transformOrigin: '20px 20px' });

            timeline.to({}, { duration: 0.25 });
            timeline.addLabel('leave');
            timeline.to(texts[0]!, { autoAlpha: 0, y: -60, duration: 0.5 }, 'leave');
            timeline.to(texts[1]!, { autoAlpha: 1, y: 0, duration: 0.5 }, 'leave+=0.4');
            loaned.forEach((tool, i) => {
                const at = `leave+=${i * 0.25}`;
                timeline.to(tool, { y: -26, rotation: i % 2 ? 5 : -5, transformOrigin: '50% 0%', duration: 0.25 }, at);
                timeline.to(tool, { ...exits[i], duration: 1, ease: 'power2.in' }, `${at}+=0.25`);
                timeline.to(tags[i]!, { autoAlpha: 1, rotation: 0, duration: 0.5, ease: 'back.out(2.4)' }, `${at}+=1`);
            });
            timeline.to({}, { duration: 0.6 });
            timeline.addLabel('back');
            timeline.to(texts[1]!, { autoAlpha: 0, y: -60, duration: 0.5 }, 'back');
            timeline.to(texts[2]!, { autoAlpha: 1, y: 0, duration: 0.5 }, 'back+=0.4');
            loaned.forEach((tool, i) => {
                const at = `back+=${i * 0.25}`;
                timeline.to(tags[i]!, { autoAlpha: 0, y: 40, duration: 0.3 }, at);
                timeline.to(tool, { x: 0, y: 0, rotation: 0, duration: 1, ease: 'power2.out' }, `${at}+=0.1`);
            });
            timeline.to({}, { duration: 0.35 });
        });
        return () => media.revert();
    }, []);

    return (
        <section className="wall-scene pegboard" ref={root}>
            <div className="wall-stage">
                <div className="wall-copy">
                    <div className="wall-text">
                        <h1>Chaque outil a sa place.</h1>
                        <p>Range tes outils, suis tes projets et retrouve ce que tu as prêté.</p>
                        <Link className="button button-ink" href="/inscription">
                            Créer mon atelier
                        </Link>
                    </div>
                    <div className="wall-text">
                        <h2>Même quand il est chez quelqu’un d’autre.</h2>
                        <p>Son ombre reste au mur, avec le nom de la personne qui l’a.</p>
                    </div>
                    <div className="wall-text">
                        <h2>Et il finit par rentrer.</h2>
                        <p>Fixe une date de retour. BricoManager te montre les retards en premier.</p>
                    </div>
                </div>
                <svg
                    className="wall"
                    viewBox="0 0 1000 820"
                    role="img"
                    aria-label="Huit outils accrochés à un panneau orange, chacun devant son ombre"
                >
                    {wall.map(({ name, x, y, peg }) => (
                        <g key={name} transform={`translate(${x} ${y})`}>
                            <ToolArt name={name} shadow />
                            <circle cx={peg[0]} cy={peg[1]} r="7" className="peg" />
                        </g>
                    ))}
                    {wall.map(({ name, x, y, loan }) => (
                        <g key={name} transform={`translate(${x} ${y})`}>
                            <g className={loan ? 'is-loaned' : undefined}>
                                <ToolArt name={name} />
                            </g>
                        </g>
                    ))}
                    {wall.map(
                        ({ name, x, y, peg, loan }) =>
                            loan && (
                                <g
                                    key={name}
                                    transform={`translate(${x + peg[0] - 20} ${y + peg[1] - 20})`}
                                    aria-hidden
                                >
                                    <g className="tag">
                                        <path d="M24 0h278q10 0 10 10v88q0 10-10 10H24L0 84V24z" />
                                        <circle cx="20" cy="20" r="8" className="peg" />
                                        <text x="44" y="48">
                                            {loan.who}
                                        </text>
                                        <text x="44" y="84" className="tag-since">
                                            {loan.since}
                                        </text>
                                    </g>
                                </g>
                            )
                    )}
                </svg>
            </div>
        </section>
    );
}
