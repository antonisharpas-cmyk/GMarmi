import { useEffect, useRef, useState } from 'react';
import { scrollLock } from '../lib/motion';
import { Link, useParams } from 'react-router-dom';
import { useLang } from '../lib/i18n';
import { useApi, useSite, productPath } from '../lib/site';
import { groupFormats, Slab, SizeLabel } from '../components/SlabFormats';
import { RiseText, FadeUp } from '../components/Reveal';
import { Lightbox, Loading, NotFoundBlock, PageHero, PageTitle, Tile, useTitle } from '../components/ui';
import { useEnquiry } from '../components/EnquiryDrawer';
import type { Entry, Img } from '../lib/types';
import SlabFormats from '../components/SlabFormats';
import { Carousel } from '../components/Carousel';

const COPY = {
  en: ['Applications', 'See how our materials shape kitchens, bathrooms, walls and hospitality spaces.'],
  el: ['Εφαρμογές', 'Δείτε πώς τα υλικά μας διαμορφώνουν κουζίνες, μπάνια, τοίχους και χώρους φιλοξενίας.'],
};

export function ListPage() {
  const { t, tr, lp, lang } = useLang();
  const { data } = useApi<Entry[]>('/api/entries/application');
  const [title, intro] = COPY[lang];
  useTitle(title);
  const layouts = ['lg:col-span-7', 'lg:col-span-5 lg:mt-32', 'lg:col-span-5', 'lg:col-span-7 lg:mt-20'];
  return (
    <>
      <PageTitle eyebrow="G. M. Andreou Marmi" title={title} intro={intro} />
      <section className="wrap pb-32">
        {!data ? <Loading /> : data.length === 0 ? (
          <FadeUp className="max-w-2xl border-t border-charcoal/10 py-16">
            <p className="font-display text-3xl font-light leading-snug">{t('comingSoon')}</p>
            <div className="mt-10 flex gap-4"><Link to={lp('/materials')} className="btn btn-dark"><span>{t('materials')}</span></Link><Link to={lp('/contact')} className="btn btn-line"><span>{t('visitShowroom')}</span></Link></div>
          </FadeUp>
        ) : (
          <div className="grid gap-x-6 gap-y-20 sm:grid-cols-2 lg:grid-cols-12">
            {data.map((e, i) => (
              <div key={e.id} className={layouts[i % layouts.length]}>
                <Tile e={e} i={i} to={lp(`/applications/${e.slug}`)} aspect={i % 4 === 0 || i % 4 === 3 ? 'aspect-[4/3]' : 'aspect-[4/5]'}
                  sub={String(i + 1).padStart(2, '0')} cursor="explore" />
                {tr(e, 'desc') && <p className="mt-3 max-w-md text-sm leading-relaxed text-warm">{tr(e, 'desc')}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

/** Horizontal list that the mouse wheel scrolls sideways (the page does not move while it can still scroll) */
function HScroll({ className, children }: { className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = (ev: WheelEvent) => {
      if (Math.abs(ev.deltaY) <= Math.abs(ev.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      const next = Math.min(max, Math.max(0, el.scrollLeft + ev.deltaY));
      if (next === el.scrollLeft) return;
      el.scrollLeft = next;
      ev.preventDefault();
    };
    el.addEventListener('wheel', on, { passive: false });
    return () => el.removeEventListener('wheel', on);
  }, []);
  return <ul ref={ref} className={className} data-lenis-prevent>{children}</ul>;
}

/** Category tile; on desktop hover a card shows its sizes and the colours available for this application */
function CategoryCard({ c, i, app }: { c: Entry; i: number; app: number }) {
  const { t, tr, lp } = useLang();
  const { open } = useEnquiry();
  const s = useSite();
  const formats: { t: string; w: number; l: number }[] = c.formats || [];
  const colours: Entry[] = c.colours || [];
  const examples: { sm: string; alt?: string }[] = c.examples || [];
  // on phones there is no hover: the same card opens in a sheet from the bottom
  const [sheet, setSheet] = useState(false);
  useEffect(() => { scrollLock(sheet); return () => scrollLock(false); }, [sheet]);
  // the card contents, shown on hover on desktop and in a sheet on phones
  const body = (
    <>
      {tr(c, 'kind') && <div className="eyebrow mb-2">{tr(c, 'kind')}</div>}
      <Link to={lp(`/materials/${c.slug}`)} className="font-display text-2xl">{tr(c, 'name')}</Link>
      <div className="eyebrow mb-2 mt-5">{t('formats')}</div>
      {formats.length ? (groupFormats(formats).length > 3 ? (
        /* many sizes (RAK, Porcelanato): one row that scrolls sideways, the mouse wheel moves it too */
        <div className="relative -mx-6">
          <HScroll className="slim-scroll flex gap-6 overflow-x-auto px-6 pb-3 text-[13px]">
            {groupFormats(formats).map((f, k) => {
              const max = Math.max(...formats.map((x) => Math.max(x.w, x.l)), 1);
              return (
                <li key={k} className="flex shrink-0 flex-col items-start gap-2">
                  <Slab w={f.w} l={f.l} t={Number(f.th[f.th.length - 1]) || 12} max={max} className="h-12 w-20" />
                  <SizeLabel w={f.w} l={f.l} th={f.th} />
                </li>
              );
            })}
          </HScroll>
          <span className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-ivory to-transparent" aria-hidden />
        </div>
      ) : (
        <ul className="space-y-3 text-sm">
          {groupFormats(formats).map((f, k) => {
            const max = Math.max(...formats.map((x) => Math.max(x.w, x.l)), 1);
            return (
              <li key={k} className="flex items-center gap-4">
                <Slab w={f.w} l={f.l} t={Number(f.th[f.th.length - 1]) || 12} max={max} className="h-12 w-20 shrink-0" />
                <SizeLabel w={f.w} l={f.l} th={f.th} />
              </li>
            );
          })}
        </ul>
      )) : <p className="text-sm text-warm">{t('customSizes')}</p>}
      {/* examples: photos of this surface in this application (set per application in the admin) */}
      {examples.length > 0 ? (
        <>
          <div className="eyebrow mb-3 mt-6">{t('examples')}</div>
          <div className="grid grid-cols-3 gap-3">
            {examples.map((m, k) => (
              <div key={k} className="aspect-square overflow-hidden bg-stone"><img src={m.sm} alt={m.alt || ''} className="h-full w-full object-cover" loading="lazy" /></div>
            ))}
          </div>
        </>
      ) : colours.some((p) => p.cover && p.swatch?.sm !== p.cover.sm) && (
        <>
          <div className="eyebrow mb-3 mt-6">{t('examples')}</div>
          <div className="grid grid-cols-3 gap-3">
            {colours.filter((p) => p.cover && p.swatch?.sm !== p.cover.sm).slice(0, 6).map((p) => (
              <Link key={p.id} to={lp(productPath({ ...p, category_id: c.id } as Entry, s?.categories))} className="block">
                <div className="aspect-square overflow-hidden bg-stone"><img src={p.cover!.sm} alt="" className="h-full w-full object-cover" loading="lazy" /></div>
                <div className="mt-1.5 truncate text-[11px]">{tr(p, 'name')}</div>
              </Link>
            ))}
          </div>
        </>
      )}
      {/* colours: the slab of each colour, small, so many can be shown */}
      {colours.length > 0 && (
        <>
          <div className="eyebrow mb-3 mt-6">{t('colours')}</div>
          <div className="grid grid-cols-6 gap-2">
            {colours.map((p) => (
              <Link key={p.id} to={lp(productPath({ ...p, category_id: c.id } as Entry, s?.categories))} title={tr(p, 'name')} className="group/sw block">
                <div className="aspect-square overflow-hidden bg-stone ring-charcoal/40 transition group-hover/sw:ring-1"><img src={(p.swatch || p.cover)?.sm} alt={tr(p, 'name')} className="h-full w-full object-cover" loading="lazy" /></div>
              </Link>
            ))}
          </div>
        </>
      )}
      <button type="button" onClick={() => { setSheet(false); open({ type: 'product', categories: [c.id], applications: [app] }); }} className="ulink mt-6 text-[11px] font-medium uppercase tracking-wide2 text-bronze">{t('requestSample')} →</button>
    </>
  );
  return (
    <div className="group/cat relative">
      <Tile e={c} i={i} to={lp(`/materials/${c.slug}`)} aspect="aspect-[4/3]" label={tr(c, 'kind') || undefined} />
      {/* a small button on the photo: on phones it opens the overview, on desktop it shows there is more and hovering opens it */}
      <button type="button" onClick={() => setSheet(true)} aria-label={`${t('examples')} · ${t('colours')}`}
        className="absolute right-3 top-3 z-10 flex items-center gap-2 rounded-full bg-ivory/90 py-1.5 pl-1.5 pr-3.5 text-[10px] font-medium uppercase tracking-wide2 text-charcoal shadow-[0_6px_20px_rgba(18,17,16,.18)] backdrop-blur">
        <span className="flex -space-x-1.5">{colours.slice(0, 3).map((p) => <img key={p.id} src={(p.swatch || p.cover)?.sm} alt="" className="h-6 w-6 rounded-full border-2 border-ivory object-cover" />)}</span>
        {t('colours')} <span aria-hidden className="text-sm leading-none">+</span>
      </button>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 hidden translate-y-2 opacity-0 transition-all duration-500 ease-lux group-hover/cat:pointer-events-auto group-hover/cat:translate-y-0 group-hover/cat:opacity-100 md:block">
        <div className="max-h-[440px] overflow-y-auto border border-charcoal/10 bg-ivory p-6 shadow-[0_30px_70px_rgba(29,27,25,.18)]" data-lenis-prevent>
          {body}
        </div>
      </div>
      <div className={`fixed inset-0 z-[90] md:hidden ${sheet ? '' : 'pointer-events-none'}`} aria-hidden={!sheet}>
        <div onClick={() => setSheet(false)} className={`absolute inset-0 bg-ink/50 transition-opacity duration-300 ${sheet ? 'opacity-100' : 'opacity-0'}`} />
        <div role="dialog" aria-modal="true" aria-label={tr(c, 'name')}
          className={`absolute inset-x-0 bottom-0 flex max-h-[88svh] flex-col bg-ivory transition-transform duration-500 ease-lux ${sheet ? 'translate-y-0' : 'translate-y-full'}`}>
          <div className="flex justify-end border-b border-charcoal/10 px-3 py-2">
            <button onClick={() => setSheet(false)} aria-label={t('close')} className="grid h-10 w-10 place-items-center text-2xl leading-none">×</button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 pb-8 pt-4" data-lenis-prevent>{body}</div>
        </div>
      </div>
    </div>
  );
}

/** One surface inside an application: name, sizes, photos of this application, then every colour in one row */
function SurfaceBlock({ c, app }: { c: Entry; app: number }) {
  const { t, tr } = useLang();
  const { open } = useEnquiry();
  const examples: Img[] = (c.examples?.length ? c.examples : c.cover ? [c.cover] : []).filter((m: Img, i: number, arr: Img[]) => arr.findIndex((x) => x.lg === m.lg) === i);
  const colours: Entry[] = c.colours || [];
  const swatches: Img[] = colours.map((p) => (p.swatch || p.cover) as Img).filter(Boolean);
  // clicking a photo or a colour opens it large on the same page, with arrows to move through the rest
  const [lb, setLb] = useState<{ set: 'ex' | 'col'; i: number } | null>(null);
  return (
    <div className="border-t border-charcoal/10 pt-12">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          {tr(c, 'kind') && <div className="eyebrow mb-3">{tr(c, 'kind')}</div>}
          <h2 className="font-display text-4xl font-light sm:text-5xl">{tr(c, 'name')}</h2>
        </div>
        <button type="button" onClick={() => open({ type: 'product', categories: [c.id], applications: [app] })} className="ulink text-[11px] font-medium uppercase tracking-wide2 text-bronze">{t('requestSample')} →</button>
      </div>
      <SlabFormats formats={c.formats || []} custom={c.custom_sizes} inline />
      {examples.length > 0 && (
        <div className="mt-12">
          <div className="eyebrow mb-5">{t('examples')}</div>
          <Carousel item="w-[85%] sm:w-[calc((100%-24px)/2)] lg:w-[calc((100%-48px)/3)]" every={3000}>
            {examples.map((m, k) => (
              <button type="button" key={m.lg} onClick={() => setLb({ set: 'ex', i: k })} className="block aspect-[4/3] w-full overflow-hidden bg-stone" data-cursor="view">
                <img src={m.lg || m.sm} alt={tr(c, 'name')} className="h-full w-full object-cover transition-transform duration-700 hover:scale-105" loading="lazy" />
              </button>
            ))}
          </Carousel>
        </div>
      )}
      {colours.length > 0 && (
        <div className="mt-12">
          <div className="eyebrow mb-5">{t('colours')} · {colours.length}</div>
          <Carousel item="w-[calc((100%-24px)/3)] sm:w-[calc((100%-48px)/5)] lg:w-[calc((100%-84px)/8)]" gap={12} every={2500}>
            {colours.map((p, k) => (
              <button type="button" key={p.id} onClick={() => setLb({ set: 'col', i: k })} className="group block w-full text-left" title={tr(p, 'name')} data-cursor="view">
                <div className="aspect-square overflow-hidden bg-stone"><img src={(p.swatch || p.cover)?.sm} alt={tr(p, 'name')} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" /></div>
                <div className="mt-2 truncate text-[12px]">{tr(p, 'name')}</div>
              </button>
            ))}
          </Carousel>
        </div>
      )}
      <Lightbox images={lb?.set === 'col' ? swatches : examples} index={lb ? lb.i : null} onClose={() => setLb(null)}
        captions={lb?.set === 'col' ? colours.map((p) => tr(p, 'name')) : undefined} />
    </div>
  );
}

export function DetailPage() {
  const { slug } = useParams();
  const { t, tr } = useLang();
  const { open } = useEnquiry();
  const s = useSite();
  const { data, error } = useApi<{ item: Entry; related: any }>(`/api/entries/application/${slug}`);
  const e = data?.item;
  useTitle(e ? tr(e, 'name') : undefined);
  if (error) return <NotFoundBlock />;
  if (!e || !s) return <Loading />;
  const r = data!.related;
  const gallery = e.gallery || [];
  return (
    <>
      <PageHero img={e.cover} imgs={[e.cover, ...gallery]} eyebrow={t('applications')} title={tr(e, 'name')} intro={tr(e, 'tagline') || tr(e, 'desc')} />

      {r.categories?.length > 0 && (
        <section className="wrap py-24 sm:py-32">
          <RiseText as="h2" className="h-md mb-14">{t('materialsFor')}</RiseText>
          <div className="space-y-24">
            {r.categories.map((c: Entry) => <SurfaceBlock key={c.id} c={c} app={e.id} />)}
          </div>
          <button onClick={() => open({ type: 'product', applications: [e.id] })} className="btn btn-dark group mt-20" data-cursor="enquire"><span>{t('requestInfo')}</span><span className="arrow">→</span></button>
        </section>
      )}
    </>
  );
}
