import Link from 'next/link';
import type { ReactNode } from 'react';

/** The Xenon "X" mark, drawn in SVG so it stays sharp at any size. */
export function XenonMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="xm-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38bdf8" /><stop offset="1" stopColor="#2563eb" /></linearGradient>
        <linearGradient id="xm-b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b82f6" /><stop offset="1" stopColor="#1d4ed8" /></linearGradient>
      </defs>
      <path d="M8 8 L32 32" stroke="url(#xm-a)" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M32 8 L8 32" stroke="url(#xm-b)" strokeWidth="9" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** A glassy blue cube. */
function Cube({ className, id }: { className: string; id: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`pointer-events-none absolute ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#3b82f6" /></linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2563eb" /><stop offset="1" stopColor="#1e3a8a" /></linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1d4ed8" /><stop offset="1" stopColor="#0b1d5c" /></linearGradient>
      </defs>
      <g style={{ filter: 'drop-shadow(0 0 10px rgba(59,130,246,0.7))' }} stroke="#93c5fd" strokeOpacity="0.7" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M50 8 L90 30 L50 52 L10 30 Z" fill={`url(#${id}t)`} fillOpacity="0.85" />
        <path d="M10 30 L50 52 L50 94 L10 70 Z" fill={`url(#${id}l)`} fillOpacity="0.9" />
        <path d="M90 30 L50 52 L50 94 L90 70 Z" fill={`url(#${id}r)`} fillOpacity="0.9" />
      </g>
    </svg>
  );
}

/** A big glowing 3D "X". */
function BigX({ className, id }: { className: string; id: string }) {
  return (
    <svg viewBox="0 0 200 200" className={`pointer-events-none absolute ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38bdf8" /><stop offset="0.5" stopColor="#2563eb" /><stop offset="1" stopColor="#1e3a8a" /></linearGradient>
        <linearGradient id={`${id}b`} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b82f6" /><stop offset="1" stopColor="#0b1d5c" /></linearGradient>
      </defs>
      <g style={{ filter: 'drop-shadow(0 0 16px rgba(37,99,235,0.8))' }} strokeLinejoin="round" stroke="#7dd3fc" strokeOpacity="0.6" strokeWidth="1.5">
        <path d="M30 30 L62 30 L170 170 L138 170 Z" fill={`url(#${id}b)`} />
        <path d="M170 30 L138 30 L30 170 L62 170 Z" fill={`url(#${id}a)`} />
        <path d="M170 30 L138 30 L132 38 L164 38 Z" fill="#bae6fd" fillOpacity="0.8" />
      </g>
    </svg>
  );
}

function Dots({ className }: { className: string }) {
  return (
    <div
      className={`pointer-events-none absolute opacity-70 ${className}`}
      style={{ backgroundImage: 'radial-gradient(circle, rgba(96,165,250,0.9) 1.6px, transparent 2px)', backgroundSize: '16px 16px' }}
      aria-hidden="true"
    />
  );
}

// The dark blue page used for the plan screen, sign up and log in.
export default function AuthShell({ children, wide = false, variant = 'login' }: { children: ReactNode; wide?: boolean; variant?: 'login' | 'signup' | 'plan' }) {
  return (
    <div
      className="relative min-h-[100dvh] overflow-hidden text-white"
      style={{
        backgroundColor: '#020817',
        backgroundImage:
          'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(37,99,235,0.38), transparent 70%), radial-gradient(ellipse 70% 40% at 50% 110%, rgba(29,78,216,0.55), transparent 70%)',
      }}
    >
      {/* big glowing arc, top right */}
      <div className="pointer-events-none absolute -right-40 -top-48 h-[34rem] w-[34rem] rounded-full border border-blue-500/30 sm:h-[46rem] sm:w-[46rem]" style={{ boxShadow: 'inset 0 0 120px rgba(37,99,235,0.25), 0 0 60px rgba(37,99,235,0.15)' }} aria-hidden="true" />

      {/* glowing wave along the bottom */}
      <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-64 w-full sm:h-80" viewBox="0 0 1440 320" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="wv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1d4ed8" stopOpacity="0.55" /><stop offset="1" stopColor="#020817" stopOpacity="0" /></linearGradient>
        </defs>
        <path d="M0 150 C 260 110, 420 230, 760 250 C 1040 266, 1250 220, 1440 190 L1440 320 L0 320 Z" fill="url(#wv)" />
        <path d="M0 150 C 260 110, 420 230, 760 250 C 1040 266, 1250 220, 1440 190" fill="none" stroke="#3b82f6" strokeWidth="3" style={{ filter: 'drop-shadow(0 0 8px #3b82f6)' }} />
      </svg>

      {variant === 'login' && (
        <>
          <BigX id="lx" className="right-[-2.5rem] top-[5.5rem] h-44 w-44 sm:right-[12%] sm:top-24 sm:h-60 sm:w-60" />
          <Cube id="l1" className="left-[8%] top-[9.5rem] h-14 w-14 sm:left-[18%] sm:h-20 sm:w-20" />
          <Cube id="l2" className="bottom-[12%] right-[6%] h-14 w-14 sm:right-[18%] sm:h-24 sm:w-24" />
        </>
      )}
      {variant === 'signup' && (
        <>
          <Cube id="s1" className="right-[4%] top-[4.5rem] h-20 w-20 sm:right-[16%] sm:top-20 sm:h-32 sm:w-32" />
          <Dots className="left-3 top-40 h-24 w-28 sm:left-[14%]" />
          <BigX id="sx" className="bottom-[-1rem] left-[-3rem] h-44 w-44 sm:bottom-6 sm:left-[10%] sm:h-60 sm:w-60" />
          <Cube id="s2" className="bottom-[9%] right-[5%] h-12 w-12 sm:right-[18%] sm:h-20 sm:w-20" />
          <Dots className="bottom-[7%] right-[10%] h-16 w-24" />
        </>
      )}
      {variant === 'plan' && (
        <>
          <Cube id="p1" className="right-[3%] top-[3.5rem] h-16 w-16 sm:right-[6%] sm:top-10 sm:h-24 sm:w-24" />
          <Dots className="left-2 top-48 h-24 w-24" />
          <BigX id="px" className="bottom-[-1.5rem] left-[-3rem] h-40 w-40 sm:left-[3%] sm:h-56 sm:w-56" />
          <Cube id="p2" className="bottom-[4%] right-[4%] h-14 w-14 sm:h-20 sm:w-20" />
        </>
      )}

      <div className={`relative z-10 px-4 py-3 sm:px-6 ${variant === 'plan' ? 'flex min-h-[100dvh] flex-col' : ''}`}>
        <div className={`mx-auto flex items-center ${wide ? 'max-w-4xl' : 'max-w-md'}`}>
          <Link href="/" className="flex items-center gap-3 text-2xl font-semibold tracking-tight"><XenonMark className="h-10 w-10" /> Xenon</Link>
        </div>
        <div className={`mx-auto ${variant === 'plan' ? 'flex w-full flex-1 items-center pb-8' : 'mt-5 pb-12'} ${wide ? 'max-w-4xl' : 'max-w-md'}`}>{children}</div>
      </div>
    </div>
  );
}
