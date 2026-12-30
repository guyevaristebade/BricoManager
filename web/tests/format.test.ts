import { describe, expect, it } from 'vitest';
import { activeLoans, daysLate, dueLabel, formatDate, formatPrice, fullName, plural, thumbnail } from '@/lib/format';
import type { Loan } from '@/lib/types';

const now = new Date(2026, 11, 30, 23, 30);

describe('dates et montants', () => {
    it.each([
        [null, 'Sans date de retour'],
        ['2026-12-30T00:00:00.000Z', 'À rendre aujourd’hui'],
        ['2026-12-31T00:00:00.000Z', 'À rendre demain'],
        ['2026-12-29T00:00:00.000Z', 'En retard de 1 jour'],
        ['2026-12-20T00:00:00.000Z', 'En retard de 10 jours'],
        ['2027-01-15T00:00:00.000Z', 'À rendre le 15 janvier 2027'],
    ])('retour prévu %s : %s', (date, label) => {
        expect(dueLabel(date, now)).toBe(label);
    });

    it('compte les jours de retard en jours de calendrier', () => {
        expect(daysLate('2026-12-30T00:00:00.000Z', now)).toBe(0);
        expect(daysLate('2026-12-27T00:00:00.000Z', now)).toBe(3);
        expect(daysLate(null, now)).toBe(0);
    });

    it('garde le jour choisi, quel que soit le fuseau', () => {
        expect(formatDate('2026-04-01T00:00:00.000Z')).toBe('1 avril 2026');
    });

    it('écrit les prix et les pluriels à la française', () => {
        expect(formatPrice(49.9).replace(/\s/g, ' ')).toBe('49,90 €');
        expect(formatPrice(850).replace(/\s/g, ' ')).toBe('850 €');
        expect([plural(0, 'outil'), plural(1, 'outil'), plural(2, 'lieu', 'lieux')]).toEqual([
            '0 outil',
            '1 outil',
            '2 lieux',
        ]);
    });

    it('place les retards en premier et les prêts sans date en dernier', () => {
        const loan = (id: string, dueDate: string | null, loanStatus = 'IN_PROGRESS') =>
            ({ id, dueDate, loanStatus }) as Loan;
        const loans = [
            loan('sans', null),
            loan('loin', '2027-02-01'),
            loan('fini', null, 'COMPLETED'),
            loan('retard', '2026-01-01'),
        ];
        expect(activeLoans(loans).map(({ id }) => id)).toEqual(['retard', 'loin', 'sans']);
        expect(activeLoans(null)).toEqual([]);
        expect(activeLoans([loan('partiel', null, 'PARTIALLY_RETURNED')])).toHaveLength(1);
    });

    it('écrit le nom complet et demande la petite photo seulement si elle existe', () => {
        expect(fullName({ firstName: 'Karim', lastName: 'Diallo' })).toBe('Karim Diallo');
        expect(fullName({ firstName: 'Maman', lastName: null })).toBe('Maman');
        expect(thumbnail('/api/v1/images/1')).toBe('/api/v1/images/1?size=small');
        expect(thumbnail('https://res.cloudinary.com/a.webp')).toBe('https://res.cloudinary.com/a.webp');
    });
});
