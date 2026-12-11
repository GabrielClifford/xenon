// Shared by the server route and the Domains screen. No imports.

export const MAX_DOMAINS = 3;
const OWN = ['xenonofficial.com', 'vercel.app', 'vercel.dev', 'localhost'];

/** Turns whatever was typed (https://WWW.Shop.com/path) into shop.com style, or null when it is not a usable address. */
export function cleanDomain(input: string): string | null {
  const d = input.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/:\d+$/, '').replace(/\.$/, '');
  if (!/^(?!-)([a-z0-9-]{1,63}\.)+[a-z]{2,24}$/.test(d)) return null;
  if (OWN.some((o) => d === o || d.endsWith('.' + o))) return null;
  return d;
}

const SECOND_LEVEL = new Set(['com.ng', 'org.ng', 'net.ng', 'edu.ng', 'gov.ng', 'sch.ng', 'co.uk', 'org.uk', 'co.za', 'com.gh', 'com.au', 'co.ke']);

/** True for a bare domain like myshop.com (needs an A record); false for www.myshop.com (needs a CNAME). */
export function isApex(domain: string): boolean {
  const parts = domain.split('.');
  if (parts.length === 2) return true;
  return parts.length === 3 && SECOND_LEVEL.has(parts.slice(1).join('.'));
}

export type DnsRecord = { type: 'A' | 'CNAME' | 'TXT'; host: string; value: string };

export function dnsRecords(domain: string, extra?: { a?: string; cname?: string; txt?: { host: string; value: string } }): DnsRecord[] {
  const out: DnsRecord[] = [];
  if (isApex(domain)) out.push({ type: 'A', host: '@', value: extra?.a || '76.76.21.21' });
  else out.push({ type: 'CNAME', host: domain.split('.')[0], value: (extra?.cname || 'cname.vercel-dns.com').replace(/\.$/, '') });
  if (extra?.txt) out.push({ type: 'TXT', host: extra.txt.host, value: extra.txt.value });
  return out;
}
