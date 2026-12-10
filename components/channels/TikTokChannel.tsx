'use client';

import { Music } from 'lucide-react';
import SocialChannel, { type SocialConfig } from '@/components/channels/SocialChannel';
import type { Biz } from '@/components/channels/WhatsAppChannel';

const cfg: SocialConfig = {
  id: 'tiktok',
  look: {
    name: 'TikTok',
    tagline: 'Turn views into orders',
    chips: ['Tracked bio link', 'Video captions', 'Product catalogue file'],
    primary: 'visits',
    primaryLabel: 'Visits from TikTok',
    gradient: 'from-slate-900 via-slate-800 to-rose-700',
    logo: <Music className="h-8 w-8" />,
  },
  handleLabel: 'TikTok username',
  handlePlaceholder: '@yourshop',
  profileUrl: (h) => (h ? `https://www.tiktok.com/@${h}` : ''),
  getList: ['A tracked link for your TikTok bio', 'Video captions with price and hashtags, ready to paste', 'A product catalogue file for TikTok Shop and ads', 'Visits, orders and revenue from TikTok counted for you', 'A setup checklist so nothing is missed'],
  linkTitle: 'Bio link',
  linkText: 'The tracked link to put in your TikTok bio.',
  captionTitle: 'Content tools',
  captionText: 'Video captions with price and hashtags for each product.',
  defaultTags: '#fyp #shopnigeria #naijatiktok #lagosbusiness',
  feedTitle: 'TikTok Shop setup',
  feedText: 'Checklist and catalogue file for TikTok.',
  feedFile: 'xenon-tiktok-catalogue.csv',
  feedSteps: ['Download the catalogue file below.', 'Open TikTok Ads Manager, go to Catalog and add a catalogue.', 'Upload the file. TikTok may ask you to match the columns, so pick the ones with the same names.'],
  feedUrl: 'https://ads.tiktok.com/',
  feedUrlLabel: 'Open TikTok Ads Manager',
  setup: [
    { key: 'business', label: 'Switch your TikTok to a Business account (Settings, Account)' },
    { key: 'bio', label: 'Paste your tracked store link in your bio' },
    { key: 'catalog', label: 'Upload the catalogue file in TikTok Ads Manager' },
    { key: 'video', label: 'Post a product video with a caption from here' },
  ],
};

export default function TikTokChannel({ biz, onBack }: { biz: Biz; onBack: () => void }) {
  return <SocialChannel biz={biz} cfg={cfg} onBack={onBack} />;
}
