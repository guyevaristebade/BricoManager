import { z } from 'zod';

// Un formulaire envoie toujours du texte : un champ vidé arrive sous la forme ''.
const emptyToNull = (value: unknown) => (value === '' ? null : value);

export const requiredText = (label: string, max: number) =>
    z
        .string({ error: `${label} : champ obligatoire` })
        .trim()
        .min(1, `${label} : champ obligatoire`)
        .max(max, `${label} : ${max} caractères maximum`);

export const optionalText = (max: number) =>
    z.preprocess(emptyToNull, z.string().trim().max(max, `${max} caractères maximum`).nullish());

// Seuls http et https sont acceptés, pour bloquer les liens javascript:
export const optionalUrl = z.preprocess(
    emptyToNull,
    z
        .url({ protocol: /^https?$/, error: 'Le lien doit commencer par http:// ou https://' })
        .max(2000)
        .nullish()
);

export const dateField = z.iso.date('Date invalide').transform((value) => new Date(value));
export const optionalDate = z.preprocess(emptyToNull, dateField.nullish());

// Accepte la virgule française : « 49,90 »
export const amount = z.preprocess(
    (value) => (typeof value === 'string' ? (value.trim() ? Number(value.replace(',', '.')) : undefined) : value),
    z.number('Montant invalide').min(0, 'Le montant ne peut pas être négatif').max(10_000_000, 'Montant trop élevé')
);

export const idField = z.string({ error: 'Choix obligatoire' }).min(1, 'Choix obligatoire').max(64);
export const idList = z
    .array(idField)
    .max(200)
    .transform((ids) => [...new Set(ids)]);

export const email = z
    .string({ error: 'Adresse e-mail obligatoire' })
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email('Adresse e-mail invalide'));

// bcrypt ignore tout ce qui dépasse 72 octets
export const newPassword = z
    .string({ error: 'Mot de passe obligatoire' })
    .min(10, 'Le mot de passe doit faire au moins 10 caractères')
    .refine((value) => Buffer.byteLength(value) <= 72, 'Le mot de passe est trop long')
    .regex(/\p{Lu}/u, 'Ajoute au moins une majuscule')
    .regex(/\d/, 'Ajoute au moins un chiffre');
