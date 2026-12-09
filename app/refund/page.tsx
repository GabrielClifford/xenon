import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';
import { LEGAL, type LegalSection } from '@/lib/legal';

export const metadata: Metadata = { title: 'Refund Policy | Xenon', description: 'How cancelling and refunds work for the Xenon subscription.' };

const sections: LegalSection[] = [
  { title: 'Free trial', body: [
    'Every new account has a 14-day free trial. You do not pay anything and do not need to add a card, so there is nothing to refund during the trial.',
  ] },
  { title: 'Monthly subscription', body: [
    'Xenon Professional costs ₦15,000 per month. Because your access starts as soon as a payment is confirmed, payments for a month that has started are not refunded.',
    'You can cancel at any time. After you cancel, no further payments will be taken, and you keep full access until the end of the month you already paid for.',
  ] },
  { title: 'Billing mistakes we will fix', body: [
    'We will refund a payment that was a mistake. For example:',
    ['You were charged twice for the same month.', 'You were charged after you had cancelled.', 'You were charged the wrong amount.'],
    'Email ' + LEGAL.email + ' within 14 days of the charge with the date, the amount and your account email. We check the payment record with Paystack and, if it was an error, we refund it to the card or account you paid with. How long it takes to appear depends on Paystack and your bank.',
  ] },
  { title: 'How to cancel', body: [
    ['Sign in to Xenon and open Settings > Billing.', 'Choose Manage payment options.', 'Cancel the subscription on the page that opens.'],
    'If you cannot cancel, email us and we will help you.',
  ] },
  { title: 'If a renewal payment fails', body: [
    'If a renewal does not go through, you are not charged and you get a 3-day grace period with your store still online. If you do not pay by the end of it, your store is paused, but nothing is deleted. Pay at any time to switch your store back on.',
  ] },
  { title: 'Chargebacks and disputes', body: [
    'If you have a problem with a charge, please contact us first. We would rather fix it quickly than go through a bank dispute.',
  ] },
  { title: 'Orders from your own customers', body: [
    'This policy only covers Xenon\'s own subscription fee. Refunds for things your customers buy from your store are decided by you, not by Xenon.',
  ] },
];

export default function RefundPage() {
  return (
    <LegalPage
      current="/refund"
      title="Refund Policy"
      intro={<>This page explains how cancelling and refunds work for your Xenon subscription. In short: try it free for 14 days, then cancel any time before the next renewal.</>}
      sections={sections}
    />
  );
}
