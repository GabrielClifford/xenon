import { sendPaymentEmails, sendReminders } from '@/lib/billingMail';

// Runs every day at 07:00 UTC (8:00 AM in Lagos). See vercel.json.
// Sends trial and renewal reminders, payment emails not yet sent, and the "store paused" notice.
// The pause itself does not depend on this job: it is worked out from dates on every visit.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  const payments = await sendPaymentEmails();
  const reminders = await sendReminders();
  return Response.json({ ok: true, payments, reminders });
}
