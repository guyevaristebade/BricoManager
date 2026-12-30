// Barre d'avancement en forme de mètre ruban
export function Tape({ value, label }: { value: number; label: string }) {
    return (
        <div
            className="tape"
            role="progressbar"
            aria-valuenow={value}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={label}
        >
            <div className="tape-blade" style={{ width: `${value}%` }} />
            <span className="tape-value">{value} %</span>
        </div>
    );
}
