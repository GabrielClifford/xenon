import { createClient } from '@supabase/supabase-js';
import { sendEmail } from '@/lib/notifications/server';

type Body = {
  action?: 'invite' | 'resend';
  businessId?: string;
  email?: string;
  name?: string;
  role?: string;
  perms?: string[];
  staffId?: string;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const json = (body: object, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// Invites a person (or sends a fresh link) and emails the link. Everything is checked in the database:
// the call runs AS the signed-in person, so only the owner or an administrator of that store gets through.
export async function POST(req: Request) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return json({ error: 'Sign in again.' }, 401);

  const body = (await req.json().catch(() => ({}))) as Body;
  const sb = createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: u } = await sb.auth.getUser(token);
  if (!u.user) return json({ error: 'Sign in again.' }, 401);

  let res;
  if (body.action === 'resend' && body.staffId) {
    res = await sb.rpc('xenon_staff_resend', { p_staff: body.staffId });
  } else if (body.action === 'invite' && body.businessId) {
    res = await sb.rpc('xenon_staff_invite', {
      p_business: body.businessId,
      p_email: body.email ?? '',
      p_role: body.role ?? 'staff',
      p_perms: Array.isArray(body.perms) ? body.perms : [],
      p_name: body.name ?? null,
    });
  } else {
    return json({ error: 'Nothing to do.' }, 400);
  }
  if (res.error) return json({ error: res.error.message }, 400);

  const inv = res.data as { token: string; email: string; expires_at: string };
  const origin = req.headers.get('origin') || new URL(req.url).origin;
  const link = `${origin.replace(/\/+$/, '')}/invite/${inv.token}`;

  // names for the email (read through the person's own access)
  const { data: biz } = await sb.from('my_businesses').select('name').maybeSingle();
  const store = (biz as { name?: string } | null)?.name || 'a store';
  const meta = (u.user.user_metadata ?? {}) as { full_name?: string };
  const inviter = meta.full_name || u.user.email || 'Someone';
  const days = Math.max(1, Math.round((new Date(inv.expires_at).getTime() - Date.now()) / 86400000));

  const fallback = process.env.NOTIFY_FROM_EMAIL;
  if (!fallback) return json({ ok: true, emailSent: false, link, note: 'NOTIFY_FROM_EMAIL is not set in Vercel, so no email was sent. Copy the link and send it yourself.' });

  const subject = `${inviter} invited you to join ${store} on Xenon`;
  const text = `${inviter} invited you to help run ${store} on Xenon.\n\nAccept the invitation: ${link}\n\nThe link works for ${days} days and only for ${inv.email}. If you were not expecting this, ignore this email.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f172a">
<h2 style="margin:0 0 12px">You are invited to ${esc(store)}</h2>
<p style="line-height:1.5">${esc(inviter)} invited you to help run <b>${esc(store)}</b> on Xenon.</p>
<p style="margin:24px 0"><a href="${esc(link)}" style="background:#2563eb;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold;display:inline-block">Accept invitation</a></p>
<p style="font-size:13px;color:#475569;line-height:1.5">The link works for ${days} days and only for ${esc(inv.email)}. If the button does not work, paste this into your browser:<br>${esc(link)}</p>
<p style="font-size:13px;color:#475569">If you were not expecting this, you can ignore this email.</p></div>`;
  const sent = await sendEmail({ from: `Xenon <${fallback}>`, to: [inv.email], subject, html, text });
  if (!sent.ok) return json({ ok: true, emailSent: false, link, note: `The invitation was saved but the email could not be sent (${sent.error}). Copy the link and send it yourself.` });
  return json({ ok: true, emailSent: true, link });
}
