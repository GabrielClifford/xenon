// The columns of store_pages, from newest database to oldest. Each step is tried in turn, so a store keeps working
// before page_layouts.sql / seo_pages.sql have been run.
const BASE = 'title, body, template, seo_title, seo_description';
export const PAGE_COL_SETS = [
  { cols: `${BASE}, layout, social_image, noindex`, layout: true, seo: true },
  { cols: `${BASE}, layout`, layout: true, seo: false },
  { cols: BASE, layout: false, seo: false },
] as const;
