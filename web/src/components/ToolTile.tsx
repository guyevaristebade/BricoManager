import { dueLabel, fullName, thumbnail, toolStatusLabel } from '@/lib/format';
import type { Tool } from '@/lib/types';
import { ToolArt, type ToolName } from './ToolArt';

const shapes: [RegExp, ToolName, string][] = [
    [/scie|sciage|tronçonn/i, 'saw', '-10 -20 450 190'],
    [/perce|viss|perfor|électri|batterie|ponceu|meuleu/i, 'drill', '0 -20 380 290'],
    [/tournevis/i, 'screwdriver', '-120 -10 295 320'],
    [/pince|tenaille/i, 'pliers', '-80 -10 300 300'],
    [/clé|douille|plomb|mécan/i, 'wrench', '-110 -10 315 345'],
    [/niveau|équerre|règle/i, 'level', '-10 -110 450 290'],
    [/mètre|mesure/i, 'tape', '-50 -30 260 180'],
];

// Sans photo, on dessine l'outil le plus proche d'après son nom, puis sa catégorie.
const shapeFor = (tool: Tool) =>
    shapes.find(([pattern]) => pattern.test(tool.toolName)) ??
    shapes.find(([pattern]) => pattern.test(tool.category.categoryName)) ??
    ([/./, 'hammer', '-80 -10 340 350'] as const);

export function ToolTile({ tool, onOpen }: { tool: Tool; onOpen: () => void }) {
    const away = tool.toolStatus === 'BORROWED' || tool.toolStatus === 'LOST';
    const [, shape, viewBox] = shapeFor(tool);
    return (
        <li className={`tool-tile status-${tool.toolStatus.toLowerCase()}`}>
            <button onClick={onOpen}>
                <span className="tool-picture">
                    {tool.toolImageUrl ? (
                        <img src={thumbnail(tool.toolImageUrl)} alt="" loading="lazy" />
                    ) : (
                        <svg viewBox={viewBox} aria-hidden>
                            <ToolArt name={shape} shadow={away} />
                        </svg>
                    )}
                    {tool.currentLoan && <span className="tile-tag">Chez {fullName(tool.currentLoan.borrower)}</span>}
                </span>
                <strong>{tool.toolName}</strong>
                <span className="tool-meta">
                    {tool.currentLoan
                        ? dueLabel(tool.currentLoan.dueDate)
                        : tool.toolStatus === 'AVAILABLE'
                          ? tool.location.locationName
                          : toolStatusLabel[tool.toolStatus]}
                </span>
            </button>
        </li>
    );
}
