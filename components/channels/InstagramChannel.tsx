'use client';

import { Camera } from 'lucide-react';
import SocialChannel, { type SocialConfig } from '@/components/channels/SocialChannel';
import type { Biz } from '@/components/channels/WhatsAppChannel';

const cfg: SocialConfig = {
  id: 'instagram',
  look: {
    name: 'Instagram',
    tagline: 'Turn followers into customers',
    chips: ['Tracked bio link', 'Ready captions', 'Shop catalogue file'],
    primary: 'visits',
    primaryLabel: 'Visits from Instagram',
    gradient: 'from-fuchsia-600 via-rose-600 to-orange-500',
    logo: <Camera className="h-8 w-8" />,
  },
  handleLabel: 'Instagram username',
  handlePlaceholder: '@yourshop',
  profileUrl: (h) => (h ? `https://www.instagram.com/${h}/` : ''),
  getList: ['A tracked link for your bio and stories', 'Post captions with price and link, ready to paste', 'A catalogue file for Instagram Shopping', 'Visits, orders and revenue from Instagram counted for you', 'A setup checklist so nothing is missed'],
  linkTitle: 'Bio and story links',
  linkText: 'Tracked links to paste on Instagram.',
  captionTitle: 'Product tagging',
  captionText: 'Captions with price and link for each product.',
  defaultTags: '#shopnigeria #lagosbusiness #naijashops',
  feedTitle: 'Shopping setup',
  feedText: 'Checklist and catalogue file for Instagram Shopping.',
  feedFile: 'xenon-instagram-catalogue.csv',
  feedSteps: ['Download the catalogue file below.', 'Open Meta Commerce Manager and choose Add items, then Data feed.', 'Upload the file. Instagram shows your products once they are approved.'],
  feedUrl: 'https://business.facebook.com/commerce',
  feedUrlLabel: 'Open Commerce Manager',
  setup: [
    { key: 'business', label: 'Switch your Instagram to a Business or Creator account' },
    { key: 'bio', label: 'Paste your tracked store link in your bio' },
    { key: 'catalog', label: 'Upload the catalogue file in Meta Commerce Manager' },
    { key: 'post', label: 'Post a product with a caption from here' },
  ],
};

export default function InstagramChannel({ biz, onBack }: { biz: Biz; onBack: () => void }) {
  return <SocialChannel biz={biz} cfg={cfg} onBack={onBack} />;
}
