// Helpers for saved layouts (templates) of the info pages. The data itself lives in the theme: settings.templates and section.tpl.
import type { Section, TemplateBase, TemplateDef } from '@/lib/store/theme';
import { SINGLE } from '@/lib/store/theme';

// "Landing page" -> "landing-page", made unique among the existing ids
export function templateId(name: string, taken: string[]): string {
  const base = name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 18) || 'layout';
  let id = base, n = 2;
  while (taken.includes(id)) id = `${base.slice(0, 20)}-${n++}`;
  return id;
}

// the layout a page asks for, or '' (the default layout) when it was deleted or never set
export const resolveTemplate = (templates: TemplateDef[], wanted: unknown, base: TemplateBase = 'page'): string =>
  typeof wanted === 'string' && templates.some((t) => t.id === wanted && t.base === base) ? wanted : '';

// a copy of the sections of one layout (header, footer and one-per-theme sections are not copied)
export function copySections(sections: Section[], fromTpl: string, toTpl: string, makeId: () => string, base: TemplateBase = 'page'): Section[] {
  return sections
    .filter((s) => s.page === base && (s.tpl ?? '') === fromTpl && s.type !== 'main' && !SINGLE.includes(s.type))
    .map((s) => ({ ...JSON.parse(JSON.stringify(s)) as Section, id: makeId(), tpl: toTpl }));
}
