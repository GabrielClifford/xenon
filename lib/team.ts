import type { SupabaseClient } from '@supabase/supabase-js';

export type Role = 'owner' | 'administrator' | 'staff';
export type PermKey = 'orders' | 'products' | 'inventory' | 'customers' | 'discounts' | 'marketing' | 'analytics' | 'online_store';
export type Me = { business_id: string; role: Role; perms: PermKey[] };

export const PERMS: { key: PermKey; label: string; hint: string }[] = [
  { key: 'orders', label: 'Orders', hint: 'View and manage orders, draft orders, payments, refunds and abandoned checkouts' },
  { key: 'products', label: 'Products', hint: 'Add and edit products, variants, collections, catalogs and product photos' },
  { key: 'inventory', label: 'Inventory', hint: 'Stock levels, locations, purchase orders, transfers and suppliers' },
  { key: 'customers', label: 'Customers', hint: 'View customers, enquiries and privacy requests, and give store credit' },
  { key: 'discounts', label: 'Discounts', hint: 'Create and manage discount codes' },
  { key: 'marketing', label: 'Marketing', hint: 'Sales channels, subscribers and customer tracking' },
  { key: 'analytics', label: 'Analytics', hint: 'Visits, sales reports and channel performance (includes profit figures)' },
  { key: 'online_store', label: 'Online Store', hint: 'Edit the theme, pages and brand, and publish the store' },
];
export const ALL_PERMS: PermKey[] = PERMS.map((p) => p.key);

/** Who am I in my store? null = not on a team (a new owner who has not made a store yet, or a customer). */
export async function fetchMe(sb: SupabaseClient): Promise<Me | null> {
  const { data, error } = await sb.rpc('xenon_me');
  if (error || !data) return null;
  return data as Me;
}

// null means "not a member": the screens behave as they always did for an owner.
export const isStaffOnly = (me: Me | null) => !!me && me.role === 'staff';
export const isOwner = (me: Me | null) => !me || me.role === 'owner';
export const isAdminUp = (me: Me | null) => !me || me.role !== 'staff';
export const allows = (me: Me | null, p: PermKey) => !me || me.role !== 'staff' || me.perms.includes(p);

// which permission opens which dashboard section ('home', 'support' and 'settings' are open to everyone)
const TAB_PERMS: Record<string, PermKey[]> = {
  orders: ['orders'],
  products: ['products', 'inventory'],
  customers: ['customers'],
  discounts: ['discounts'],
  analytics: ['analytics'],
  marketing: ['marketing'],
  website: ['online_store'],
  channels: ['marketing'],
};
export function canTab(me: Me | null, tab: string): boolean {
  const need = TAB_PERMS[tab];
  return !need || need.some((p) => allows(me, p));
}

export function roleLabel(me: Me | null): string {
  if (!me || me.role === 'owner') return 'Business owner';
  return me.role === 'administrator' ? 'Administrator' : 'Staff';
}
