'use client';

import { Search } from 'lucide-react';
import SocialChannel, { type SocialConfig } from '@/components/channels/SocialChannel';
import type { Biz } from '@/components/channels/WhatsAppChannel';

const cfg: SocialConfig = {
  id: 'google',
  look: {
    name: 'Google',
    tagline: 'Get found when customers search',
    chips: ['Google Business link', 'Free product listings', 'Search visits tracked'],
    primary: 'visits',
    primaryLabel: 'Visits from Google',
    gradient: 'from-blue-600 via-sky-600 to-emerald-600',
    logo: <Search className="h-8 w-8" />,
  },
  handleLabel: 'Business name on Google',
  rawHandle: true,
  handlePlaceholder: 'Your business name',
  profileUrl: (h) => (h ? `https://www.google.com/search?q=${encodeURIComponent(h)}` : ''),
  getList: ['A tracked website link for your Google Business Profile', 'A product feed for Google Merchant Center and free listings', 'Listing text with price and link for each product', 'Visits, orders and revenue from Google counted for you', 'A setup checklist so nothing is missed'],
  linkTitle: 'Google Business link',
  linkText: 'The tracked link for your Business Profile website.',
  captionTitle: 'Listing text',
  captionText: 'Short product text with price and link.',
  defaultTags: '',
  feedTitle: 'Product sync',
  feedText: 'Checklist and product feed for Google Merchant Center.',
  feedFile: 'xenon-google-product-feed.csv',
  feedSteps: ['Download the product feed below.', 'In Merchant Center open Products, then Feeds, and add a feed. Choose Nigeria as the country and Upload as the method.', 'Upload the file and turn on free listings so your products can appear in Google search and Shopping.'],
  feedUrl: 'https://merchants.google.com/',
  feedUrlLabel: 'Open Merchant Center',
  setup: [
    { key: 'profile', label: 'Claim your Google Business Profile and get it verified' },
    { key: 'website', label: 'Put your tracked store link in the Website field of your profile' },
    { key: 'merchant', label: 'Create a Merchant Center account and claim your website' },
    { key: 'feed', label: 'Upload the product feed and turn on free listings' },
  ],
};

export default function GoogleChannel({ biz, onBack }: { biz: Biz; onBack: () => void }) {
  return <SocialChannel biz={biz} cfg={cfg} onBack={onBack} />;
}
