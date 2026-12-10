'use client';

import { Users } from 'lucide-react';
import SocialChannel, { type SocialConfig } from '@/components/channels/SocialChannel';
import type { Biz } from '@/components/channels/WhatsAppChannel';

const cfg: SocialConfig = {
  id: 'facebook',
  look: {
    name: 'Facebook',
    tagline: 'Sell to your page followers and groups',
    chips: ['Tracked page and ad links', 'Post and ad copy', 'Facebook Shop catalogue'],
    primary: 'visits',
    primaryLabel: 'Visits from Facebook',
    gradient: 'from-blue-600 to-indigo-800',
    logo: <Users className="h-8 w-8" />,
  },
  handleLabel: 'Facebook page name',
  handlePlaceholder: 'yourshop or facebook.com/yourshop',
  profileUrl: (h) => (h ? `https://www.facebook.com/${h}` : ''),
  getList: ['Tracked links for your page, posts, groups and ads', 'Post and ad copy with price and link, ready to paste', 'A catalogue file for your Facebook Shop', 'Visits, orders and revenue from Facebook counted for you', 'A setup checklist so nothing is missed'],
  linkTitle: 'Page and ad links',
  linkText: 'Tracked links for your page, posts and ads.',
  captionTitle: 'Posts and ads',
  captionText: 'Post and ad copy with price and link for each product.',
  defaultTags: '#shopnigeria #lagosbusiness',
  feedTitle: 'Shop setup',
  feedText: 'Checklist and catalogue file for your Facebook Shop.',
  feedFile: 'xenon-facebook-catalogue.csv',
  feedSteps: ['Download the catalogue file below.', 'Open Meta Commerce Manager and choose Add items, then Data feed.', 'Upload the file and connect the catalogue to your Facebook page.'],
  feedUrl: 'https://business.facebook.com/commerce',
  feedUrlLabel: 'Open Commerce Manager',
  setup: [
    { key: 'page', label: 'Have a Facebook Page for your business (not a personal profile)' },
    { key: 'button', label: 'Add a Shop Now button on your page that points to your tracked store link' },
    { key: 'catalog', label: 'Upload the catalogue file in Meta Commerce Manager' },
    { key: 'post', label: 'Post a product, or run an ad, with copy from here' },
  ],
};

export default function FacebookChannel({ biz, onBack }: { biz: Biz; onBack: () => void }) {
  return <SocialChannel biz={biz} cfg={cfg} onBack={onBack} />;
}
