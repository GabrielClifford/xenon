import Link from 'next/link';
import type { ReactNode } from 'react';

/** The Xenon "X" mark, drawn in SVG so it stays sharp at any size. */
export function XenonMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="xm-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38bdf8" /><stop offset="1" stopColor="#2563eb" /></linearGradient>
        <linearGradient id="xm-b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#60a5fa" /><stop offset="1" stopColor="#1d4ed8" /></linearGradient>
      </defs>
      <path d="M7 7 L33 33" stroke="url(#xm-a)" strokeWidth="8" strokeLinecap="round" fill="none" />
      <path d="M33 7 L7 33" stroke="url(#xm-b)" strokeWidth="8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

// The dark blue page used for the plan screen, sign up and log in.
export default function AuthShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div
      className="relative min-h-screen overflow-hidden text-white"
      style={{ backgroundColor: '#030a1e', backgroundImage: 'radial-gradient(ellipse at 0% 0%, rgba(37,99,235,0.35), transparent 55%), radial-gradient(ellipse at 100% 100%, rgba(29,78,216,0.4), transparent 55%)' }}
    >
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="sw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3b82f6" stopOpacity="0.35" /><stop offset="1" stopColor="#1d4ed8" stopOpacity="0.05" /></linearGradient>
        </defs>
        <path d="M-80 220 C 120 120, 260 20, 420 -60 L 520 -60 C 330 40, 160 160, -80 330 Z" fill="url(#sw)" />
        <path d="M1520 560 C 1300 560, 1180 700, 1080 960 L 1520 960 Z" fill="url(#sw)" />
        <path d="M1520 300 C 1380 330, 1280 420, 1210 560" stroke="#3b82f6" strokeOpacity="0.35" strokeWidth="2" fill="none" />
        <path d="M-40 640 C 120 620, 220 700, 280 820" stroke="#3b82f6" strokeOpacity="0.3" strokeWidth="2" fill="none" />
      </svg>

      <div className="relative z-10 px-4 py-6">
        <div className={`mx-auto flex items-center ${wide ? 'max-w-5xl' : 'max-w-md'}`}>
          <Link href="/" className="flex items-center gap-2.5 text-xl font-semibold"><XenonMark /> Xenon</Link>
        </div>
        <div className={`mx-auto mt-8 pb-10 ${wide ? 'max-w-5xl' : 'max-w-md'}`}>{children}</div>
      </div>
    </div>
  );
}
