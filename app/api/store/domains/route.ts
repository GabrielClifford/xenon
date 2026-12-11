import { admin } from '@/lib/notifications/server';
import { json, signedInUser } from '@/lib/billingServer';
import { MAX_DOMAINS, cleanDomain, isApex } from '@/lib/domains';

// Custom domains. The store owner adds an address; we add it to the Vercel project, then check until the DNS records are right.
// Needs these Vercel environment variables: XENON_VERCEL_TOKEN, XENON_VERCEL_PROJECT (project name or id), and XENON_VERCEL_TEAM (only if the project belongs to a team).
const API = 'https://api.vercel.com';

type VercelDomain = { verified?: boolean; verification?: { type: string; domain: string; value: string; reason?: string }[]; error?: { code?: string; message?: string } };

function env() {
  const token = process.env.XENON_VERCEL_TOKEN;
  const project = process.env.XENON_VERCEL_PROJECT;
  if (!token || !project) return null;
  const team = process.env.XENON_VERCEL_TEAM;
  return { token, project, q: team ? `?teamId=${encodeURIComponent(team)}` : '' };
}

async function vercel(e: NonNullable<ReturnType<typeof env>>, method: string, path: string, body?: unknown, noTeamQuery = false) {
  const res = await fetch(`${API}${path}${noTeamQuery ? '' : e.q}`, {
    method,
    signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${e.token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  const data = res ? ((await res.json().catch(() => ({}))) as Record<string, unknown>) : {};
  return { ok: !!res && res.ok, status: res?.status ?? 0, data };
}

export async function POST(req: Request) {
  const e = env();
  if (!e) return json({ error: 'Custom domains are not switched on yet.' }, 503);
  const user = await signedInUser(req);
  if (!user) return json({ error: 'Please sign in again.' }, 401);

  const body = (await req.json().catch(() => ({}))) as { action?: string; domain?: string };
  const domain = cleanDomain(String(body.domain ?? ''));
  if (!domain) return json({ error: 'That does not look like a valid address. Use something like www.myshop.com (not a xenonofficial.com address).' }, 400);

  const db = admin();
  const { data: biz } = await db.from('businesses').select('id').eq('owner_id', user.id).maybeSingle();
  if (!biz) return json({ error: 'Create your store first.' }, 400);
  const { data: row } = await db.from('custom_domains').select('id,business_id,status').ilike('domain', domain).maybeSingle();
  const proj = encodeURIComponent(e.project);
  const dom = encodeURIComponent(domain);

  if (body.action === 'remove') {
    if (!row || row.business_id !== biz.id) return json({ error: 'Domain not found.' }, 404);
    await vercel(e, 'DELETE', `/v9/projects/${proj}/domains/${dom}`);
    await db.from('custom_domains').delete().eq('id', row.id);
    return json({ ok: true });
  }

  if (body.action === 'add') {
    if (row && row.business_id !== biz.id) return json({ error: 'This address is already connected to another store.' }, 409);
    if (!row) {
      const { count } = await db.from('custom_domains').select('id', { count: 'exact', head: true }).eq('business_id', biz.id);
      if ((count ?? 0) >= MAX_DOMAINS) return json({ error: `You can connect up to ${MAX_DOMAINS} addresses. Remove one first.` }, 400);
      const added = await vercel(e, 'POST', `/v10/projects/${proj}/domains`, { name: domain });
      if (!added.ok && added.status !== 409) {
        const msg = (added.data as VercelDomain).error?.message;
        return json({ error: msg ? `Vercel said: ${msg}` : 'Could not add this address. Please try again.' }, 502);
      }
      if (added.status === 409) {
        // already on our project (an earlier try) is fine; anywhere else is not ours to use
        const there = await vercel(e, 'GET', `/v9/projects/${proj}/domains/${dom}`);
        if (!there.ok) return json({ error: 'This address is already in use on another Vercel project. Remove it there first, or use a different address.' }, 409);
      }
      const ins = await db.from('custom_domains').insert({ business_id: biz.id, domain, status: 'pending' });
      if (ins.error) return json({ error: 'Could not save this address. Please try again.' }, 500);
    }
  } else if (body.action !== 'check') {
    return json({ error: 'Unknown action.' }, 400);
  } else if (!row || row.business_id !== biz.id) {
    return json({ error: 'Domain not found.' }, 404);
  }

  // check: is it verified on Vercel, and do the DNS records point at Vercel?
  let info = await vercel(e, 'GET', `/v9/projects/${proj}/domains/${dom}`);
  let d = info.data as VercelDomain;
  if (info.ok && d.verified === false) {
    await vercel(e, 'POST', `/v9/projects/${proj}/domains/${dom}/verify`);
    info = await vercel(e, 'GET', `/v9/projects/${proj}/domains/${dom}`);
    d = info.data as VercelDomain;
  }
  const cfg = await vercel(e, 'GET', `/v6/domains/${dom}/config`);
  const c = cfg.data as { misconfigured?: boolean; recommendedCNAME?: { value?: string }[]; recommendedIPv4?: { value?: string[] }[] };
  const verified = info.ok && d.verified !== false;
  const connected = verified && cfg.ok && c.misconfigured === false;
  await db.from('custom_domains').update({ status: connected ? 'active' : 'pending', checked_at: new Date().toISOString() }).eq('business_id', biz.id).ilike('domain', domain);

  const txt = d.verification?.find((v) => v.type === 'TXT');
  return json({
    domain,
    status: connected ? 'active' : 'pending',
    verified,
    apex: isApex(domain),
    cname: c.recommendedCNAME?.[0]?.value ?? null,
    a: c.recommendedIPv4?.[0]?.value?.[0] ?? null,
    txt: txt ? { host: txt.domain, value: txt.value } : null,
  });
}
