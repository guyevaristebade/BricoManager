import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
    // Version autonome, utilisée par l'image Docker
    output: process.env.STANDALONE ? 'standalone' : undefined,
    outputFileTracingRoot: path.resolve('.'),
    turbopack: { root: path.resolve('.') },
    poweredByHeader: false,
    // Le site et l'API partagent la même adresse : le cookie de session peut rester SameSite=Strict.
    rewrites: async () => [
        { source: '/api/v1/:path*', destination: `${process.env.API_URL ?? 'http://localhost:3001'}/api/v1/:path*` },
    ],
    headers: async () => [
        {
            source: '/(.*)',
            headers: [
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'X-Frame-Options', value: 'DENY' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
                { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
            ],
        },
    ],
};

export default config;
