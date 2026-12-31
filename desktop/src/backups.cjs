const fs = require('node:fs');
const path = require('node:path');

const KEEP = 14;
const EXTENSION = '.bricomanager';

// Le prénom vient de la page : on n'en garde que ce qui peut servir de nom de fichier.
const prefix = (name) =>
    `BricoManager ${String(name)
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
        .slice(0, 50)} `;
const today = (folder, name) => path.join(folder, `${prefix(name)}${new Date().toLocaleDateString('sv')}${EXTENSION}`);

exports.needsBackup = (folder, name) => !fs.existsSync(today(folder, name));

// Une copie par jour et par personne. Seules les plus récentes sont gardées.
exports.saveBackup = (folder, name, content) => {
    const bytes = Buffer.from(content);
    if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) throw new Error('Copie illisible');
    const file = today(folder, name);
    fs.mkdirSync(folder, { recursive: true });
    // Écrit à côté puis renomme : une coupure de courant ne laisse pas de copie incomplète.
    fs.writeFileSync(`${file}.tmp`, bytes);
    fs.renameSync(`${file}.tmp`, file);

    const dated = /^\d{4}-\d{2}-\d{2}\.bricomanager$/;
    const start = prefix(name);
    const copies = fs.readdirSync(folder).filter((f) => f.startsWith(start) && dated.test(f.slice(start.length)));
    for (const old of copies.sort().slice(0, -KEEP)) fs.rmSync(path.join(folder, old));
};
