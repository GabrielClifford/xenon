'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, Check, LifeBuoy } from 'lucide-react';
import type { ChannelId } from '@/lib/channels';
import PerformancePanel from '@/components/channels/PerformancePanel';

export type ChannelLook = {
  name: string;
  tagline: string;
  chips: [string, string, string];
  primary: 'chats' | 'visits'; // what the first tile and the chart count
  primaryLabel: string;
  gradient: string; // tailwind gradient classes for the banner
  logo: ReactNode;
};

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm';

/** Shared layout for every sales channel page: banner, Performance Overview, then whatever the channel adds (children), then help. */
export default function ChannelPage({
  businessId, channel, look, connected, onBack, children,
}: {
  businessId: string; channel: ChannelId; look: ChannelLook; connected: boolean; onBack: () => void; children: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />Sales channels</button>

      <div className={`overflow-hidden rounded-2xl bg-gradient-to-br ${look.gradient} p-5 text-white shadow-sm sm:p-7`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">{look.logo}</span>
            <div>
              <h1 className="font-display text-2xl font-bold sm:text-3xl">{look.name}</h1>
              <p className="text-sm text-white/80">{look.tagline}</p>
            </div>
          </div>
          {connected
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-sm font-semibold"><Check className="h-4 w-4" />Connected</span>
            : <a href="#connect" className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-slate-100">Connect {look.name}</a>}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {look.chips.map((c) => <span key={c} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium"><Check className="h-3.5 w-3.5" />{c}</span>)}
        </div>
      </div>

      <PerformancePanel businessId={businessId} channel={channel} name={look.name} hasChats={look.primary === 'chats'} />

      {children}

      <div className={`${card} flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6`}>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><LifeBuoy className="h-5 w-5" /></span>
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">Need help?</h2>
            <p className="text-sm text-slate-500">Questions about setting up {look.name}? Our team replies by email.</p>
          </div>
        </div>
        <a href="mailto:support@xenonofficial.com?subject=Help%20with%20sales%20channels" className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Email support</a>
      </div>
    </div>
  );
}
