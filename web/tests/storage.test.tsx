import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Storage } from '@/components/Storage';

const MB = 1024 ** 2;
const show = (usedMb: number, photos = 12, limitBytes: number | null = 1024 * MB) => {
    const data = { usedBytes: usedMb * MB, limitBytes, photos, maxPhotos: 500 };
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ data })));
    return render(<Storage />);
};
afterEach(() => vi.unstubAllGlobals());

it('montre la place utilisée sans alarmer', async () => {
    show(256);
    expect(await screen.findByText(/256 Mo utilisés sur 1 Go, 12 photos sur 500/)).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25');
    expect(screen.queryByRole('status')).toBeNull();
});

it('prévient quand la place ou les photos manquent', async () => {
    const view = show(850);
    expect((await screen.findByRole('status')).textContent).toContain('commence à manquer');
    view.unmount();
    const full = show(1000);
    expect((await screen.findByRole('status')).textContent).toContain('presque épuisée');
    full.unmount();
    show(100, 420);
    expect((await screen.findByRole('status')).textContent).toContain('limite de 500 photos');
});

it('ne montre rien sans limite connue', async () => {
    const { container } = show(100, 1, null);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(container.innerHTML).toBe('');
});
