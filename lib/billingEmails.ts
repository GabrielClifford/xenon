// Plain, clear emails about the merchant's Xenon subscription.
import { GRACE_DAYS, PLAN_NAME, PLAN_PRICE, fmtDate, naira, plural } from './billing';
import type { NoticeKind } from './billingNotices';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

type Mail = { subject: string; html: string; text: string };

function wrap(title: string, lines: string[], button: { label: string; url: string }): Mail {
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0f172a">
<h2 style="margin:0 0 16px">${esc(title)}</h2>
${lines.map((l) => `<p style="margin:0 0 12px;line-height:1.5">${esc(l)}</p>`).join('')}
<p style="margin:20px 0"><a href="${esc(button.url)}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">${esc(button.label)}</a></p>
<p style="color:#64748b;font-size:12px">Xenon · ${esc(PLAN_NAME)} · ${esc(naira(PLAN_PRICE))} per month</p></div>`;
  return { subject: title, html, text: `${title}\n\n${lines.join('\n\n')}\n\n${button.label}: ${button.url}` };
}

export function noticeMail(kind: NoticeKind, o: { store: string; endsAt: Date; graceEndsAt: Date | null; daysLeft: number; url: string }): Mail {
  const btn = { label: 'Open billing', url: o.url };
  switch (kind) {
    case 'trial_3d':
    case 'trial_1d':
      return wrap(`Your Xenon free trial ends in ${plural(o.daysLeft, 'day')}`, [
        `Your free trial for ${o.store} ends on ${fmtDate(o.endsAt)}.`,
        `Subscribe for ${naira(PLAN_PRICE)} a month to keep your store online. If you do not, your store stays online for ${GRACE_DAYS} more days and is then paused. Nothing is deleted.`,
      ], { ...btn, label: 'Subscribe now' });
    case 'expired':
      return wrap('Your Xenon subscription has ended', [
        `${o.store} is still online until ${fmtDate(o.graceEndsAt ?? o.endsAt)}.`,
        'Renew before then to avoid a pause. Your products, orders and customers stay safe either way.',
      ], { ...btn, label: 'Renew now' });
    case 'grace_last':
      return wrap('Last day before your store is paused', [
        `${o.store} will be paused on ${fmtDate(o.graceEndsAt ?? o.endsAt)} unless you renew.`,
        'Your data stays safe and everything returns as soon as payment is confirmed.',
      ], { ...btn, label: 'Renew now' });
    case 'suspended':
      return wrap('Your Xenon store has been paused', [
        `${o.store} is paused because the subscription was not renewed. Visitors see a "temporarily unavailable" page.`,
        'Nothing has been deleted. Renew and your store comes back online automatically.',
      ], { ...btn, label: 'Renew now' });
    case 'ending':
      return wrap('Your Xenon subscription will not renew', [
        `Your subscription ends on ${fmtDate(o.endsAt)}. After that your store is paused.`,
        'If you want to keep it, you can renew from your billing page.',
      ], btn);
  }
}

export function paymentMail(ok: boolean, o: { store: string; amountKobo: number; reference: string; date: Date; paidThrough?: Date | null; url: string }): Mail {
  if (ok) {
    return wrap('Payment received, thank you', [
      `We received ${naira(o.amountKobo / 100)} for ${o.store} on ${fmtDate(o.date)}.`,
      ...(o.paidThrough ? [`Your subscription is active until ${fmtDate(o.paidThrough)}.`] : []),
      `Reference: ${o.reference}. You can view and print your receipt on your billing page.`,
    ], { label: 'View receipt', url: o.url });
  }
  return wrap('Your Xenon payment did not go through', [
    `We could not collect ${naira(o.amountKobo / 100)} for ${o.store}.`,
    `Your store stays online for ${GRACE_DAYS} days after the subscription ends. Please update your card or pay again to avoid a pause.`,
  ], { label: 'Fix payment', url: o.url });
}
