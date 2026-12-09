import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';
import { LEGAL, type LegalSection } from '@/lib/legal';

export const metadata: Metadata = { title: 'Privacy Policy | Xenon', description: 'What information Xenon collects, why, and the choices you have.' };

const sections: LegalSection[] = [
  { title: 'Who we are', body: [
    'Xenon (xenonofficial.com) is an online store platform for businesses in Nigeria. This policy explains what personal information we collect, why we use it, who we share it with and what rights you have under the Nigeria Data Protection Act 2023 (NDPA).',
  ] },
  { title: 'Information we collect', body: [
    ['Account details: your name, email address, phone number, business type and password (passwords are handled by our sign-in provider and are not readable by us).', 'Store information: the products, prices, pictures, pages, settings, orders, customers and staff accounts you add to Xenon.', 'Billing information: your subscription status, payment references, amounts and dates. Your card or bank details are entered on Paystack and are never stored by Xenon.', 'Messages: emails you send to support and the notices and receipts we send you.', 'Technical information: such as device, browser and IP address, recorded in logs to keep the service secure and working.', 'AI inputs: text you type into optional AI tools.'],
  ] },
  { title: 'Your customers\' information', body: [
    'When your own customers place orders in your store, you decide what that information is used for. For that information you are the controller and Xenon only processes it on your behalf to run your store. You are responsible for telling your customers how you use their information.',
  ] },
  { title: 'How we use your information', body: [
    ['To create and run your account and your store.', 'To take payment for your subscription and send receipts.', 'To send important notices, such as trial and renewal reminders, security alerts and changes to our terms.', 'To give support and answer your questions.', 'To keep Xenon secure, prevent fraud and fix problems.', 'To improve our features.', 'To meet our legal duties.'],
    'We do not sell your personal information.',
  ] },
  { title: 'Why we are allowed to use it', body: [
    'We process information because it is needed to provide the service you signed up for (contract), because we have a genuine interest in running and securing Xenon (legitimate interests), because the law requires it (legal obligation), or because you agreed to it (consent) where we ask for it.',
  ] },
  { title: 'Who we share it with', body: [
    'We use trusted service providers to run Xenon. They only receive what they need:',
    ['Supabase: database and sign-in.', 'Vercel: hosting.', 'Paystack: processing subscription payments.', 'Resend: sending emails such as receipts and reminders.', 'Zoho: our support mailbox.', 'Anthropic: the AI provider, only when you use AI tools.'],
    'We may also share information when the law requires it, or to protect the rights and safety of Xenon, our merchants or others.',
  ] },
  { title: 'Transfers outside Nigeria', body: [
    'Some of these providers store or process data outside Nigeria. When this happens we rely on providers that apply appropriate safeguards, as the NDPA requires.',
  ] },
  { title: 'How long we keep it', body: [
    'We keep your information while your account is open. If your subscription lapses, we keep your store data so you can come back. If you ask us to close your account, we delete or anonymise your information within a reasonable time, except for records we must keep by law, such as billing records.',
  ] },
  { title: 'Security', body: [
    'We use access controls, encrypted connections and other safeguards to protect your information. No system is perfectly secure, so please use a strong, unique password.',
  ] },
  { title: 'Your rights', body: [
    'Under the NDPA you can ask to see the personal information we hold about you, correct it, delete it, restrict or object to how we use it, receive a copy of it, or withdraw consent you gave. To do any of these, email ' + LEGAL.email + '. If you are not happy with our answer, you can complain to the Nigeria Data Protection Commission (NDPC).',
  ] },
  { title: 'Cookies and similar storage', body: [
    'Xenon uses cookies and browser storage that are needed to keep you signed in and to remember your settings. We do not use them to show you ads. Merchants can add their own tracking tools (such as pixels) to their stores. Those are the merchant\'s responsibility.',
  ] },
  { title: 'Children', body: [
    'Xenon is for adults and businesses. It is not meant for anyone under 18, and we do not knowingly collect information from children.',
  ] },
  { title: 'Changes to this policy', body: [
    'We may update this policy. When we make an important change, we will tell you by email or in your dashboard. The date at the top shows when it was last updated.',
  ] },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      current="/privacy"
      title="Privacy Policy"
      intro={<>Your privacy matters to us. This policy explains what we collect and how we handle it, in plain language.</>}
      sections={sections}
    />
  );
}
