import { Suspense, type ReactNode } from 'react';
import { admin } from '@/lib/notifications/server';
import { billingState, type SubRow } from '@/lib/billing';
import WhatsAppWidget from '@/components/store/WhatsAppWidget';
import ChannelMemory from '@/components/store/ChannelMemory';

// Server side. If the store owner's Xenon subscription has run out (trial or payment, plus the 3 days of grace),
// visitors see a "temporarily unavailable" page instead of the store. Nothing is deleted.
// If anything goes wrong while checking, the store stays online: a billing glitch must never take a shop down.
async function isSuspended(slug: string): Promise<boolean> {
  try {
    const db = admin();
    const { data: b } = await db.from('businesses').select('owner_id').eq('slug', slug).maybeSingle();
    if (!b?.owner_id) return false;
    const { data: sub } = await db.from('xenon_subscriptions').select('owner_id,trial_ends_at,paid_through,provider,cancel_at_period_end').eq('owner_id', b.owner_id).maybeSingle();
    if (!sub) return false; // stores without a subscription record (created before billing) are never suspended
    return !billingState(sub as SubRow).storeOnline;
  } catch {
    return false;
  }
}

export default async function StoreGate({ params, children }: { params: Promise<{ slug: string }>; children: ReactNode }) {
  const { slug } = await params;
  if (!(await isSuspended(slug))) return <>{children}<Suspense fallback={null}><WhatsAppWidget slug={slug} /><ChannelMemory slug={slug} /></Suspense></>;
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-6 text-center">
      <div className="max-w-md">
        <meta name="robots" content="noindex" />
        <h1 className="text-2xl font-bold text-slate-900">This store is temporarily unavailable</h1>
        <p className="mt-3 text-slate-600">The owner is taking care of a few things. Please check back soon.</p>
      </div>
    </main>
  );
}
