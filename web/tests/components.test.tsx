import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Field, Form } from '@/components/Form';
import { Tape } from '@/components/Tape';
import { ToolTile } from '@/components/ToolTile';
import { ApiError } from '@/lib/api';
import { preparePhoto } from '@/lib/photo';
import type { Tool } from '@/lib/types';

afterEach(cleanup);

const tool: Tool = {
    id: '1',
    toolName: 'Perceuse',
    toolDescription: '',
    toolImageUrl: null,
    toolStatus: 'AVAILABLE',
    toolPrice: 0,
    nbLoaning: 0,
    link: null,
    category: { id: 'c', categoryName: 'Perceuses' },
    location: { id: 'l', locationName: 'Garage' },
    currentLoan: null,
};

describe('formulaire', () => {
    const setup = (onSubmit: (data: FormData) => Promise<unknown>) => {
        render(
            <Form submitLabel="Ajouter" onSubmit={onSubmit}>
                <Field name="toolName" label="Nom" />
            </Form>
        );
        return userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    };

    it('affiche l’erreur sous le champ et y place le curseur', async () => {
        const error = new ApiError(400, 'Invalide', [{ path: 'toolName', message: 'Champ obligatoire' }]);
        await setup(() => Promise.reject(error));
        const input = screen.getByLabelText('Nom');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toBe('Champ obligatoire');
        expect(document.activeElement).toBe(input);
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('affiche en haut une erreur qui ne vise aucun champ', async () => {
        await setup(() => Promise.reject(new ApiError(409, 'Ce nom est déjà utilisé')));
        expect(screen.getByRole('alert').textContent).toBe('Ce nom est déjà utilisé');
    });

    it('n’envoie qu’une fois, même après un double clic', async () => {
        const onSubmit = vi.fn(() => new Promise(() => {}));
        await setup(onSubmit);
        await userEvent.click(screen.getByRole('button'));
        expect(onSubmit).toHaveBeenCalledOnce();
    });

    it('retire une photo non choisie et refuse une photo lourde illisible', async () => {
        const withImage = (image: File) => {
            const data = new FormData();
            data.set('image', image);
            return data;
        };
        expect((await preparePhoto(withImage(new File([], '')))).has('image')).toBe(false);
        expect((await preparePhoto(withImage(new File(['x'], 'a.png')))).has('image')).toBe(true);
        const heavy = new File([new Uint8Array(5 * 1024 * 1024)], 'a.png');
        await expect(preparePhoto(withImage(heavy))).rejects.toMatchObject({ fields: [{ path: 'image' }] });
    });
});

describe('affichage', () => {
    it('montre le lieu d’un outil présent', () => {
        const { container } = render(<ToolTile tool={tool} onOpen={() => {}} />);
        expect(screen.getByText('Garage')).toBeTruthy();
        expect(container.querySelector('.art-shadow')).toBeNull();
    });

    it('montre l’ombre et la personne pour un outil prêté', () => {
        const currentLoan = {
            id: 'p',
            loanDate: '2026-01-01',
            dueDate: null,
            borrower: { firstName: 'Karim', lastName: null },
        };
        const { container } = render(
            <ToolTile tool={{ ...tool, toolStatus: 'BORROWED', currentLoan }} onOpen={() => {}} />
        );
        expect(screen.getByText('Chez Karim')).toBeTruthy();
        expect(container.querySelector('.art-shadow')).not.toBeNull();
    });

    it('annonce l’avancement aux lecteurs d’écran', () => {
        render(<Tape value={65} label="Avancement de Terrasse" />);
        expect(screen.getByRole('progressbar', { name: 'Avancement de Terrasse' }).getAttribute('aria-valuenow')).toBe(
            '65'
        );
    });
});
