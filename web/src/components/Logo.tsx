import Link from 'next/link';

export const Logo = ({ href = '/' }: { href?: string }) => (
    <Link href={href} className="logo">
        <svg viewBox="0 0 64 64" aria-hidden>
            <path d="M10 10h30q5 0 5 5v12q0 5-5 5H10q-5 0-5-5V15q0-5 5-5zM45 12q14 0 15 17-7-6-15-5z" />
            <rect x="19" y="32" width="12" height="28" rx="5" />
        </svg>
        BricoManager
    </Link>
);
