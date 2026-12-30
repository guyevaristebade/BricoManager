import type { Loan, PersonName } from './types';

export const fullName = ({ firstName, lastName }: PersonName) => [firstName, lastName].filter(Boolean).join(' ');

// Petite version d'une photo, pour les listes. Les anciennes photos hébergées ailleurs restent telles quelles.
export const thumbnail = (url: string) => (url.startsWith('/api/') ? `${url}?size=small` : url);

const DAY = 86_400_000;

// Les dates choisies dans un calendrier sont stockées à minuit UTC : on les lit en UTC.
export const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const formatPrice = (value: number) =>
    value.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: value % 1 ? 2 : 0 });

export const plural = (count: number, singular: string, many = `${singular}s`) =>
    `${count} ${count > 1 ? many : singular}`;

const calendarDay = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

export const daysLate = (dueDate: string | null, now = new Date()) =>
    dueDate ? Math.max(0, Math.round((calendarDay(now) - new Date(dueDate).getTime()) / DAY)) : 0;

export const dueLabel = (dueDate: string | null, now = new Date()) => {
    if (!dueDate) return 'Sans date de retour';
    const days = Math.round((new Date(dueDate).getTime() - calendarDay(now)) / DAY);
    if (days < 0) return `En retard de ${plural(-days, 'jour')}`;
    if (days === 0) return 'À rendre aujourd’hui';
    if (days === 1) return 'À rendre demain';
    return `À rendre le ${formatDate(dueDate)}`;
};

export const toolStatusLabel = {
    AVAILABLE: 'À sa place',
    BORROWED: 'Prêté',
    RESERVED: 'Réservé',
    DAMAGED: 'Abîmé',
    MAINTENANCE: 'En réparation',
    LOST: 'Perdu',
} as const;
export const projectStatusLabel = { PLANNED: 'Prévu', IN_PROGRESS: 'En cours', COMPLETED: 'Terminé' } as const;

// Les retards d'abord, puis les retours les plus proches, puis les prêts sans date
export const activeLoans = (loans: Loan[] | null) =>
    (loans ?? [])
        .filter((loan) => loan.loanStatus === 'IN_PROGRESS' || loan.loanStatus === 'PARTIALLY_RETURNED')
        .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
