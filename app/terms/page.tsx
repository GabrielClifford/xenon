import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';
import { LEGAL, type LegalSection } from '@/lib/legal';

export const metadata: Metadata = { title: 'Terms of Service | Xenon', description: 'The rules for using Xenon to build and run your online store.' };

const sections: LegalSection[] = [
  { title: 'About Xenon', body: [
    'Xenon is an online platform that lets businesses in Nigeria build and run their own online store: a storefront editor, products and variants, inventory, orders, analytics, staff accounts and supplier tools.',
    'In these terms, "we", "us" and "Xenon" mean the Xenon platform at xenonofficial.com, and "you" or "merchant" means the person or business that creates an account. By creating an account or using Xenon you agree to these terms. If you do not agree, please do not use Xenon.',
  ] },
  { title: 'Your account', body: [
    'You must be at least 18 years old, or otherwise legally able to enter a contract, to use Xenon.',
    ['Give us accurate information when you sign up and keep it up to date.', 'Keep your password safe. You are responsible for everything done through your account, including by staff accounts you create.', 'Each account runs one store.', 'Tell us straight away at ' + LEGAL.email + ' if you think someone else has accessed your account.'],
  ] },
  { title: 'Free trial and subscription', body: [
    'Every new account gets a 14-day free trial of Xenon Professional. You do not need to pay or add a card to start the trial. Your 14 days begin when you create your store.',
    'After the trial, Xenon Professional costs ₦15,000 per month. It is billed monthly and renews automatically each month until you cancel. Payments are processed by Paystack.',
    'A subscription becomes active only after Paystack confirms the payment to our servers. Seeing a success page in your browser is not enough on its own.',
    'We may change the price or the features included in the plan. We will tell you at least 30 days before a price change affects you.',
  ] },
  { title: 'Late payment, grace period and suspension', body: [
    'If a subscription or trial ends without a payment, you get a 3-day grace period. During it your online store stays open and we send you reminders.',
    'After the grace period your storefront is paused (visitors see a notice that the store is unavailable) and your dashboard is limited to the Billing page, where you can renew, see your payment history and manage your payment options.',
    'We never delete your products, orders, customers or settings because of late payment. When a payment is confirmed, your store comes back online automatically.',
  ] },
  { title: 'Cancelling', body: [
    'You can cancel at any time from Settings > Billing > Manage payment options. No further payments will be taken, and you keep access until the end of the month you have already paid for.',
    'Refunds are covered in our Refund Policy.',
  ] },
  { title: 'Your store and your content', body: [
    'You own the content you add to your store, such as product details, pictures, text and customer data. You give us permission to store, display and process it only so that we can run Xenon for you.',
    'You are responsible for what you sell: that it is legal, accurately described and priced, delivered on time, and that you handle customer service, returns and any taxes that apply to your business. When your customer buys from you, the sale is between you and your customer, not Xenon.',
  ] },
  { title: 'Payments from your customers', body: [
    'Xenon subscription billing and the ways you choose to collect money from your own customers are completely separate. Xenon is not a party to the sales between you and your customers, and we are not responsible for disputes, refunds or chargebacks between you and them.',
  ] },
  { title: 'What you must not do', body: [
    ['Sell illegal, counterfeit, stolen or dangerous goods, or anything that breaks Nigerian law.', 'Use Xenon for fraud, scams, spam or to mislead customers.', 'Upload malware or try to break into, overload or scrape the platform or other merchants\' stores.', 'Resell or share access to Xenon in a way we have not agreed to.', 'Use Xenon to harass people or to publish unlawful, hateful or abusive content.'],
  ] },
  { title: 'AI features', body: [
    'Some tools, such as creating a store section with AI, are optional. When you use them, the text you type is sent to our AI provider to produce the result. Check anything the AI writes before you publish it. Free AI allowances are limited and may be paused or changed at any time.',
  ] },
  { title: 'Availability and changes', body: [
    'We work hard to keep Xenon running, but we cannot promise it will always be uninterrupted or error-free. We may add, change or remove features, including features that are marked as coming later such as supplier tools.',
  ] },
  { title: 'Suspending or ending accounts', body: [
    'We may suspend or close an account that breaks these terms, puts other people at risk, or where the law requires it. Where we reasonably can, we will tell you why and give you a chance to fix the problem first.',
  ] },
  { title: 'Our responsibility', body: [
    'Xenon is provided on an "as is" and "as available" basis. To the extent the law allows, we are not responsible for indirect or consequential losses, such as lost profits or lost sales. Our total responsibility to you for any claim is limited to the amount you paid us in the 3 months before the claim.',
    'Nothing in these terms removes any right you have under Nigerian law that cannot be removed.',
  ] },
  { title: 'Governing law', body: [
    'These terms are governed by the laws of the Federal Republic of Nigeria. If we have a disagreement, please contact us first so we can try to settle it. If that does not work, the courts of Nigeria will decide it.',
  ] },
  { title: 'Changes to these terms', body: [
    'We may update these terms from time to time. When we make an important change we will tell you by email or in your dashboard. If you keep using Xenon after the change takes effect, you accept the new terms.',
  ] },
];

export default function TermsPage() {
  return (
    <LegalPage
      current="/terms"
      title="Terms of Service"
      intro={<>These terms explain the rules for using Xenon. Please read them together with our <a className="text-blue-600 hover:underline" href="/privacy">Privacy Policy</a> and <a className="text-blue-600 hover:underline" href="/refund">Refund Policy</a>.</>}
      sections={sections}
    />
  );
}
