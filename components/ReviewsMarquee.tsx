'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Review = {
  id: string;
  quote: string;
  rating: number;
  name: string;
  city: string;
  initials: string;
};

function initialsOf(name: string) {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? 'X') + (p[1]?.[0] ?? '')).toUpperCase();
}

function ReviewCard({ review }: { review: Review }) {
  return (
    <article className="w-[285px] shrink-0 rounded-2xl border border-white/10 bg-[#0a1230] p-5 shadow-[0_0_30px_-12px_rgba(59,130,246,0.5)] sm:w-[330px]">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-500/20 font-bold text-blue-300">
          {review.initials}
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-white">{review.name}</h3>
          {review.city && <p className="truncate text-xs text-slate-400">{review.city}</p>}
        </div>
      </div>

      <div className="mt-4 text-sm tracking-wider" aria-label={`${review.rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= review.rating ? 'text-amber-400' : 'text-slate-600'}>
            ★
          </span>
        ))}
      </div>

      <p className="mt-3 min-h-[100px] text-sm leading-6 text-slate-300">&ldquo;{review.quote}&rdquo;</p>
    </article>
  );
}

export default function ReviewsMarquee() {
  const supabase = useMemo(() => createClient(), []);
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    (async () => {
      const { data: rows } = await supabase
        .from('testimonials')
        .select('id,business_id,rating,quote')
        .eq('approved', true)
        .order('created_at', { ascending: false })
        .limit(12);
      if (!rows || rows.length === 0) return;

      const ids = Array.from(new Set(rows.map((r) => r.business_id)));
      const { data: biz } = await supabase.from('businesses').select('id,name,city').in('id', ids);
      const byId = new Map((biz ?? []).map((b) => [b.id, b]));

      setReviews(
        rows.map((r) => {
          const b = byId.get(r.business_id);
          const name = b?.name || 'Xenon store owner';
          return {
            id: r.id,
            quote: r.quote,
            rating: Math.min(5, Math.max(1, r.rating)),
            name,
            city: b?.city || '',
            initials: initialsOf(name),
          };
        })
      );
    })();
  }, [supabase]);

  if (reviews.length === 0) return null;

  const scrolling = reviews.length >= 4;

  return (
    <section id="reviews" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-14">
      <div className="grid items-center gap-8 lg:grid-cols-[300px_1fr]">
        <div>
          <span className="inline-flex items-center rounded-full border border-blue-500/40 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-200">
            Real People. Real Results.
          </span>
          <h2 className="font-display mt-4 text-3xl font-bold sm:text-4xl">What Our Users Say</h2>
          <p className="mt-3 text-sm text-slate-300">Hear from business owners who built their websites with Xenon.</p>
        </div>

        <div className="min-w-0">
          {scrolling ? (
            <div className="w-full min-w-0 overflow-hidden [-webkit-mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)] [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
              <div className="reviews-track flex w-max gap-0">
                {[0, 1].map((group) => (
                  <div key={group} className="flex shrink-0 gap-4 pr-4" aria-hidden={group === 1}>
                    {reviews.map((r) => (
                      <ReviewCard key={`${group}-${r.id}`} review={r} />
                    ))}
                  </div>
                ))}
              </div>
              <style>{`
                .reviews-track {
                  animation: xenon-scroll 42s linear infinite;
                  will-change: transform;
                  touch-action: pan-y;
                }
                @keyframes xenon-scroll {
                  from { transform: translateX(0); }
                  to { transform: translateX(-50%); }
                }
              `}</style>
            </div>
          ) : (
            <div className="flex flex-wrap gap-4">
              {reviews.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}