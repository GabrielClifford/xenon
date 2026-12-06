import { Suspense, type ReactNode } from 'react';
import type { Metadata } from 'next';
import { loadStore } from '@/lib/store/load';
import StoreGate from '@/components/store/StoreGate';

// The browser tab icon for every page of the store: the tab icon set in Preferences, else the store logo
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await loadStore(slug, false);
  const icon = d?.prefs.favicon || d?.prefs.logo;
  return icon ? { icons: { icon, apple: icon } } : {};
}

// every page of the store sits behind the subscription check
export default function StoreLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={null}>
      <StoreGate params={params}>{children}</StoreGate>
    </Suspense>
  );
}
