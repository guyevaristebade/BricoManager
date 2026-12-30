'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const steps = [
    { at: 12, title: 'Prévoir', text: 'Un nom, des dates, un budget.' },
    { at: 38, title: 'Préparer', text: 'La liste des outils, avec ceux qu’il faut récupérer.' },
    { at: 64, title: 'Avancer', text: 'Le ruban s’allonge à chaque étape.' },
    { at: 92, title: 'Terminer', text: 'La photo du résultat, gardée avec le projet.' },
];

export function TapeScene() {
    const root = useRef<HTMLElement>(null);

    useEffect(() => {
        gsap.registerPlugin(ScrollTrigger);
        const media = gsap.matchMedia(root);
        media.add('(prefers-reduced-motion: no-preference)', () => {
            const timeline = gsap.timeline({
                scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
            });
            timeline.fromTo('.measure', { '--pulled': 4 }, { '--pulled': 100, duration: 100, ease: 'none' }, 0);
            gsap.utils.toArray<HTMLElement>('.measure-step').forEach((step, i) => {
                timeline.from(step, { autoAlpha: 0, y: 36, duration: 9 }, steps[i]!.at - 6);
            });
            timeline.to({}, { duration: 8 });
        });
        return () => media.revert();
    }, []);

    return (
        <section className="tape-scene" ref={root}>
            <div className="tape-stage">
                <h2>Un projet avance centimètre par centimètre.</h2>
                <div className="measure" aria-hidden>
                    <div className="measure-blade">
                        {Array.from({ length: 9 }, (_, i) => (
                            <span key={i} style={{ left: `${(i + 1) * 10}%` }}>
                                {(i + 1) * 10}
                            </span>
                        ))}
                    </div>
                    <div className="measure-case">
                        <i />
                    </div>
                </div>
                <ol className="measure-steps">
                    {steps.map((step) => (
                        <li key={step.title} className="measure-step">
                            <h3>{step.title}</h3>
                            <p>{step.text}</p>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
