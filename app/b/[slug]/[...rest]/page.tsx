import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Storefront from '@/components/store/Storefront';
import NotFoundView from '@/components/store/NotFoundView';
import PasswordGate from '@/components/store/PasswordGate';
import { Skeleton } from '@/components/Skeleton';
import { loadStore } from '@/lib/store/load';
import { cookieName, tokenOk } from '@/lib/store/access';

// Any address under /b/<store>/ that does not exist shows the store's own "page not found" design
type P = { params: Promise<{ slug: string; rest: string[] }> };

export const metadata: Metadata = { title: 'Page not found', robots: { index: false, follow: false } };

async function View({ params }: P) {
  const { slug } = await params;
  const d = await loadStore(slug, true);
  if (!d) notFound();
  if (d.prefs.private) {
    const token = (await cookies()).get(cookieName(slug))?.value;
    if (!(await tokenOk(slug, token))) return <PasswordGate slug={slug} name={d.info.name} />;
  }
  return (
    <Storefront theme={d.theme} info={d.info} products={d.products} collections={d.collections} shop={d.shop} pages={d.pages} policies={d.policies} storefronts={d.storefronts} trusted={d.prefs.trusted} template="page" wide>
      <NotFoundView cfg={d.theme.settings.notFound} slug={slug} collections={d.collections} />
    </Storefront>
  );
}

export default function Page(props: P) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl space-y-4 px-5 py-20"><Skeleton className="h-10 w-64" /><Skeleton className="h-5 w-full" /></div>}>
      <View params={props.params} />
    </Suspense>
  );
}
