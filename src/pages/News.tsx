import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLang } from '../lib/i18n';
import { useApi } from '../lib/site';
import { FadeUp, Picture, Reveal } from '../components/Reveal';
import { Lightbox, Loading, NotFoundBlock, PageHero, useTitle } from '../components/ui';
import type { Entry, Img } from '../lib/types';

/** Date of a post in the page language, e.g. "21 Νοεμβρίου 2026" */
function useDate() {
  const { lang } = useLang();
  return (d?: string) => {
    if (!d) return '';
    const x = new Date(`${d}T12:00:00`);
    return isNaN(x.getTime()) ? d : x.toLocaleDateString(lang === 'el' ? 'el-GR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  };
}

function Meta({ e, light = false }: { e: Entry; light?: boolean }) {
  const { tr } = useLang();
  const fmt = useDate();
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium uppercase tracking-wide2 ${light ? 'text-sand' : 'text-bronze'}`}>
      {e.date && <span>{fmt(e.date)}</span>}
      {e.date && tr(e, 'place') && <span className={`h-px w-6 ${light ? 'bg-sand/60' : 'bg-bronze/50'}`} />}
      {tr(e, 'place') && <span>{tr(e, 'place')}</span>}
    </div>
  );
}

/** One post in the list. The first and newest one is shown large. */
function Card({ e, big = false, i = 0 }: { e: Entry; big?: boolean; i?: number }) {
  const { t, tr, lp } = useLang();
  const to = lp(`/news/${e.slug}`);
  if (big) {
    return (
      <Link to={to} className="group grid items-center gap-10 lg:grid-cols-12 lg:gap-16" data-cursor="explore">
        <Reveal variant="mask" className="relative aspect-[4/3] overflow-hidden bg-stone lg:col-span-7">
          <Picture img={e.cover} sizes="(min-width:1024px) 58vw, 100vw" className="transition-transform duration-[1.6s] ease-lux group-hover:scale-[1.04]" />
        </Reveal>
        <FadeUp className="lg:col-span-5">
          <Meta e={e} />
          <h2 className="mt-6 font-display text-[40px] font-light leading-[1.05] sm:text-[56px]">{tr(e, 'name')}</h2>
          {tr(e, 'excerpt') && <p className="mt-6 max-w-md text-[15px] leading-[1.8] text-warm">{tr(e, 'excerpt')}</p>}
          <span className="mt-10 inline-flex items-center gap-3 text-[11px] font-medium uppercase tracking-wide2">
            <span className="ulink">{t('readMore')}</span><span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
          </span>
        </FadeUp>
      </Link>
    );
  }
  return (
    <Link to={to} className="group block" data-cursor="explore">
      <Reveal variant={i % 2 ? 'right' : 'left'} className="relative aspect-[4/3] overflow-hidden bg-stone">
        <Picture img={e.cover} sizes="(min-width:1024px) 45vw, 100vw" className="transition-transform duration-[1.6s] ease-lux group-hover:scale-[1.04]" />
      </Reveal>
      <div className="mt-6"><Meta e={e} /></div>
      <h3 className="mt-4 font-display text-[30px] font-light leading-tight sm:text-[36px]">{tr(e, 'name')}</h3>
      {tr(e, 'excerpt') && <p className="mt-4 line-clamp-3 max-w-xl text-sm leading-[1.8] text-warm">{tr(e, 'excerpt')}</p>}
    </Link>
  );
}

export function NewsList() {
  const { t } = useLang();
  useTitle(t('news'));
  const { data } = useApi<Entry[]>('/api/entries/news');
  if (!data) return <Loading />;
  const [first, ...rest] = data;
  return (
    <>
      <PageHero short img={first?.cover} eyebrow={t('news')} title={t('newsTitle')} intro={t('newsIntro')} />
      <section className="wrap pb-32 pt-20 sm:pt-28">
        {!first && <p className="text-warm">{t('noNews')}</p>}
        {first && <Card e={first} big />}
        {rest.length > 0 && (
          <div className="mt-28 grid gap-x-12 gap-y-20 border-t border-charcoal/10 pt-20 sm:grid-cols-2">
            {rest.map((e, i) => <Card key={e.id} e={e} i={i} />)}
          </div>
        )}
      </section>
    </>
  );
}

/** Text of a post: paragraphs split by an empty line, lines starting with • or - become a list */
function Body({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-6 text-[16px] leading-[1.9] text-charcoal/85">
      {blocks.map((b, i) => {
        const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
        if (lines.every((l) => /^[•\-–]\s*/.test(l))) {
          return (
            <ul key={i} className="space-y-2 border-l border-bronze/40 pl-6">
              {lines.map((l, k) => <li key={k} className="font-display text-[22px] font-light">{l.replace(/^[•\-–]\s*/, '')}</li>)}
            </ul>
          );
        }
        return <p key={i} className={i === 0 ? 'font-display text-[24px] font-light leading-[1.55] text-charcoal sm:text-[28px]' : ''}>{lines.join(' ')}</p>;
      })}
    </div>
  );
}

function Video({ src, poster }: { src: string; poster?: string }) {
  const yt = src.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/);
  if (yt) {
    return (
      <div className="relative aspect-[9/16] w-full overflow-hidden bg-ink">
        <iframe className="absolute inset-0 h-full w-full" src={`https://www.youtube-nocookie.com/embed/${yt[1]}`} title="Video" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
      </div>
    );
  }
  return <video className="aspect-[9/16] w-full bg-ink object-cover" src={src} poster={poster || src.replace(/\.mp4$/i, '-poster.webp')} controls playsInline preload="metadata" />;
}

export function NewsPost() {
  const { slug = '' } = useParams();
  const { t, tr, lp } = useLang();
  const { data, error } = useApi<{ item: Entry }>(`/api/entries/news/${slug}`);
  const { data: all } = useApi<Entry[]>('/api/entries/news');
  const [lb, setLb] = useState<number | null>(null);
  const e = data?.item;
  useTitle(e ? tr(e, 'name') : undefined);
  if (error) return <NotFoundBlock />;
  if (!e) return <Loading />;
  const photos: Img[] = (e.gallery?.length ? e.gallery : e.cover ? [e.cover] : []);
  const partners: string[] = (e.partners || []).filter(Boolean);
  const others = (all || []).filter((x) => x.id !== e.id).slice(0, 2);
  return (
    <>
      <PageHero img={e.cover} eyebrow={t('news')} title={tr(e, 'name')}>
        <Meta e={e} light />
      </PageHero>

      <section className="wrap pb-24 pt-20 sm:pt-28">
        <div className="grid gap-16 lg:grid-cols-12">
          <div className={e.video ? 'lg:col-span-7' : 'lg:col-span-8 lg:col-start-3'}>
            <FadeUp><Body text={tr(e, 'body') || tr(e, 'excerpt') || ''} /></FadeUp>
            {/* partners as tags, unless the text already lists them */}
            {partners.length > 0 && !partners.every((p) => (tr(e, 'body') || '').includes(p)) && (
              <FadeUp className="mt-14">
                <div className="eyebrow mb-5">{t('togetherWith')}</div>
                <div className="flex flex-wrap gap-3">
                  {partners.map((p) => <span key={p} className="border border-charcoal/15 px-5 py-3 font-display text-xl font-light">{p}</span>)}
                </div>
              </FadeUp>
            )}
          </div>
          {e.video && (
            <div className="lg:col-span-4 lg:col-start-9">
              <div className="lg:sticky lg:top-28">
                <div className="eyebrow mb-5">{t('watchVideo')}</div>
                <FadeUp><Video src={e.video} /></FadeUp>
              </div>
            </div>
          )}
        </div>
      </section>

      {photos.length > 1 && (
        <section className="wrap pb-32">
          <div className="eyebrow mb-8 flex items-center justify-between border-t border-charcoal/10 pt-10">
            <span>{t('photos')}</span><span className="text-taupe">{String(photos.length).padStart(2, '0')}</span>
          </div>
          <div className="columns-2 gap-4 sm:gap-6 lg:columns-3">
            {photos.map((m, i) => (
              <button key={m.lg} type="button" onClick={() => setLb(i)} className="group mb-4 block w-full overflow-hidden bg-stone sm:mb-6" data-cursor="view" aria-label={`${t('photos')} ${i + 1}`}>
                <img src={m.md || m.lg} alt="" loading="lazy" className="w-full transition-transform duration-[1.4s] ease-lux group-hover:scale-[1.04]" />
              </button>
            ))}
          </div>
          <Lightbox images={photos} index={lb} onClose={() => setLb(null)} />
        </section>
      )}

      {others.length > 0 && (
        <section className="wrap border-t border-charcoal/10 pb-32 pt-20">
          <div className="mb-12 flex items-end justify-between">
            <h2 className="font-display text-[40px] font-light">{t('moreNews')}</h2>
            <Link to={lp('/news')} className="ulink text-[11px] font-medium uppercase tracking-wide2">{t('backToNews')} →</Link>
          </div>
          <div className="grid gap-x-12 gap-y-16 sm:grid-cols-2">{others.map((x, i) => <Card key={x.id} e={x} i={i} />)}</div>
        </section>
      )}
    </>
  );
}
