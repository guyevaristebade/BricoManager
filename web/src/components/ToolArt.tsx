// Outils dessinés à plat, suspendus par le haut. La même forme sert pour l'outil et pour son ombre peinte au mur.
const teeth = Array.from(
    { length: 19 },
    (_, i) => `L${425 - i * 16 - 8} ${95 + i * 1.6} L${425 - i * 16 - 16} ${86 + i * 1.6}`
).join(' ');

const art = {
    hammer: (
        <>
            <rect x="49" y="60" width="28" height="170" rx="6" className="wood" />
            <rect x="44" y="180" width="38" height="140" rx="16" className="ink" />
            <path d="M12 12h92q9 0 9 9v40q0 9-9 9H12Q0 70 0 58V24q0-12 12-12z" className="steel" />
            <path d="M112 20q50-8 66 44-30-18-66-8z" className="steel" />
        </>
    ),
    screwdriver: (
        <>
            <rect x="21" y="126" width="12" height="150" className="steel" />
            <path d="M18 272h18l-4 26h-10z" className="steel" />
            <rect x="4" y="0" width="46" height="126" rx="18" className="ink" />
            <rect x="14" y="22" width="6" height="80" rx="3" className="white" />
            <rect x="34" y="22" width="6" height="80" rx="3" className="white" />
        </>
    ),
    wrench: (
        <>
            <rect x="32" y="74" width="30" height="190" className="steel" />
            <path
                d="M47 100C12 100 0 72 4 44L20 4l12 8-4 34 19 14 19-14-4-34 12-8 16 40c4 28-8 56-43 56z"
                className="steel"
            />
            <path
                fillRule="evenodd"
                d="M47 246a38 38 0 1 0 0 76 38 38 0 0 0 0-76zm0 20 16 9v18l-16 9-16-9v-18z"
                className="steel"
            />
            <rect x="42" y="120" width="10" height="110" rx="5" className="steelDark" />
        </>
    ),
    saw: (
        <>
            <path d={`M110 18 425 62 425 86 ${teeth} L110 118z`} className="steel" />
            <path
                fillRule="evenodd"
                d="M40 0 132 12v112l-78 16Q0 146 0 96V42Q0-2 40 0zm8 38q-14-2-14 14v36q0 18 18 15l34-7V44z"
                className="ink"
            />
            <circle cx="112" cy="38" r="6" className="white" />
            <circle cx="112" cy="98" r="6" className="white" />
        </>
    ),
    drill: (
        <>
            <rect x="280" y="46" width="80" height="10" className="steel" />
            <path d="M236 24h30l18 14v26l-18 14h-30z" className="steel" />
            <path d="M58 84h78l-16 118H56z" className="ink" />
            <path d="M136 98q26 4 14 38h-20z" className="steelDark" />
            <path d="M56 4h162q22 0 22 22v52q0 20-22 20H56Q24 98 24 66V36Q24 4 56 4z" className="white" />
            <path d="M56 4h40v94H56Q24 98 24 66V36Q24 4 56 4z" className="ink" />
            <path d="M42 194h104q10 0 10 10v38q0 10-10 10H42q-10 0-10-10v-38q0-10 10-10z" className="ink" />
            <rect x="50" y="216" width="60" height="12" rx="6" className="white" />
        </>
    ),
    level: (
        <>
            <rect x="0" y="0" width="430" height="70" rx="10" className="white" />
            <path d="M10 0h22v70H10Q0 70 0 60V10Q0 0 10 0z" className="ink" />
            <path d="M398 0h22q10 0 10 10v50q0 10-10 10h-22z" className="ink" />
            <rect x="172" y="16" width="86" height="38" rx="19" className="vial" />
            <ellipse cx="215" cy="32" rx="15" ry="9" className="white" />
            <path d="M198 16v38M232 16v38" className="line" />
            <circle cx="86" cy="35" r="19" className="vial" />
            <circle cx="344" cy="35" r="19" className="vial" />
        </>
    ),
    tape: (
        <>
            <rect x="108" y="102" width="44" height="14" className="white" />
            <path d="M30 0h62q34 0 34 34v82H26Q0 116 0 90V30Q0 0 30 0z" className="ink" />
            <circle cx="62" cy="54" r="34" className="white" />
            <circle cx="62" cy="54" r="11" className="ink" />
        </>
    ),
    pliers: (
        <>
            <path d="M52 100C12 140 16 210 30 270" className="handle" />
            <path d="M88 100c40 40 36 110 22 170" className="handle" />
            <path d="M70 0C44 8 34 60 46 112h48C106 60 96 8 70 0z" className="steel" />
            <path d="M70 4v70" className="line" />
            <circle cx="70" cy="92" r="11" className="steelDark" />
        </>
    ),
};

export type ToolName = keyof typeof art;

export const ToolArt = ({ name, shadow = false }: { name: ToolName; shadow?: boolean }) => (
    <g className={shadow ? 'art art-shadow' : 'art'}>{art[name]}</g>
);
