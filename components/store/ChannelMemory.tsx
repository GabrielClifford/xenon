'use client';

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { rememberChannel } from '@/lib/channelTrack';

const HOSTS: [RegExp, string][] = [[/(^|\.)(wa\.me|whatsapp\.com)$/, 'whatsapp'], [/instagram\.com$/, 'instagram'], [/(facebook\.com|fb\.com|fb\.me)$/, 'facebook'], [/tiktok\.com$/, 'tiktok'], [/(^|\.)google\./, 'google']];

/** Invisible. When a visitor arrives from a connected channel, remember it so their order is counted for that channel. */
export default function ChannelMemory({ slug }: { slug: string }) {
  useEffect(() => {
    let src: string | null = null;
    try {
      const ref = new URLSearchParams(window.location.search).get('ref')?.toLowerCase();
      if (ref && HOSTS.some(([, s]) => s === ref)) src = ref;
      else if (document.referrer) {
        const host = new URL(document.referrer).hostname;
        if (host !== window.location.hostname) src = HOSTS.find(([re]) => re.test(host))?.[1] ?? null;
      }
    } catch { /* ignore */ }
    if (!src) return;
    const channel = src;
    createClient().rpc('public_channel', { p_slug: slug, p_channel: channel }).then(({ data }) => {
      const id = (data as { business_id?: string } | null)?.business_id;
      if (id) rememberChannel(id, channel);
    });
  }, [slug]);
  return null;
}
