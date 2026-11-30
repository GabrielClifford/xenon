import Storefront from '@/components/store/Storefront';
import NotFoundView from '@/components/store/NotFoundView';
import type { loadStore } from '@/lib/store/load';

// a product, collection or page that is gone: the store's "page not found" design inside the store
export default function MissingPage({ d, slug }: { d: NonNullable<Awaited<ReturnType<typeof loadStore>>>; slug: string }) {
  return (
    <Storefront theme={d.theme} info={d.info} products={d.products} collections={d.collections} shop={d.shop} pages={d.pages} policies={d.policies} storefronts={d.storefronts} trusted={d.prefs.trusted} template="page" wide>
      <NotFoundView cfg={d.theme.settings.notFound} slug={slug} collections={d.collections} />
    </Storefront>
  );
}
