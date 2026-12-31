import { NextRequest, NextResponse } from 'next/server';

// Seuls les scripts portant le jeton de cette réponse s'exécutent : un script injecté est bloqué.
export function proxy(request: NextRequest) {
    const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
    const dev = process.env.NODE_ENV === 'development';
    const csp = [
        `default-src 'self'`,
        `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
        `style-src 'self' 'unsafe-inline'`,
        // Cloudinary : seulement pour les photos ajoutées avant leur stockage en base
        `img-src 'self' blob: data: https://res.cloudinary.com`,
        `font-src 'self'`,
        `connect-src 'self'${dev ? ' ws:' : ''}`,
        `object-src 'none'`,
        `base-uri 'self'`,
        `form-action 'self'`,
        `frame-ancestors 'none'`,
    ].join('; ');

    const headers = new Headers(request.headers);
    headers.set('Content-Security-Policy', csp);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set('Content-Security-Policy', csp);
    return response;
}

export const config = { matcher: '/((?!api/|_next/static|_next/image|icon|apple-icon|manifest.webmanifest).*)' };
