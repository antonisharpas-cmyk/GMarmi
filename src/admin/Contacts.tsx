import { useState } from 'react';
import { api } from '../lib/api';
import { Area, Badge, Btn, Card, Field, Input, PageHead, Sel, Toggle, fmtDate, useLoad, useToast } from './common';

type C = { id: number; first_name: string; last_name: string; email: string; phone: string; source: string; notes: string; lang: string; subscribed: boolean; created_at: string };
const SOURCES: Record<string, string> = { enquiry: 'Enquiry form', chat: 'Live chat', manual: 'Added in the shop' };
const EMPTY = { first_name: '', last_name: '', email: '', phone: '', notes: '', lang: 'el' };

/** Customers for email campaigns: everyone who agreed to news and prices, plus customers added by hand. */
export default function Contacts() {
  const [f, setF] = useState({ search: '', source: '', subscribed: 'true' });
  const qs = new URLSearchParams(f).toString();
  const { data, reload } = useLoad<C[]>(`/api/admin/contacts?${qs}`, [qs]);
  const [edit, setEdit] = useState<(typeof EMPTY & { id?: number; subscribed?: boolean }) | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      if (edit.id) await api(`/api/admin/contacts/${edit.id}`, { method: 'PUT', json: edit });
      else await api('/api/admin/contacts', { json: edit });
      toast(edit.id ? 'Customer saved' : 'Customer added');
      setEdit(null); reload();
    } catch (x: any) { toast(x.message, 'err'); }
    setBusy(false);
  };
  const remove = async (c: C) => {
    if (!confirm(`Delete ${c.first_name} ${c.last_name}? This cannot be undone.`)) return;
    await api(`/api/admin/contacts/${c.id}`, { method: 'DELETE' });
    setEdit(null); reload();
  };
  const set = (k: string, v: any) => setEdit((e) => (e ? { ...e, [k]: v } : e));

  return (
    <>
      <PageHead title="Customers">
        <Btn kind="line" onClick={() => setEdit({ ...EMPTY })}>+ Add customer</Btn>
        <a href="/api/admin/contacts/export.csv" className="inline-flex items-center border border-charcoal/20 px-4 py-2.5 text-[11px] uppercase tracking-wide2 hover:border-charcoal">Export CSV</a>
      </PageHead>
      <p className="-mt-2 mb-6 max-w-3xl text-sm text-warm">Everyone who ticked "keep me informed about new products and prices" in an enquiry or the live chat is added here automatically. Add customers who visit the shop with "Add customer". Export CSV gives the subscribed list for an email campaign.</p>

      {edit && (
        <Card title={edit.id ? 'Edit customer' : 'New customer'} className="mb-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name"><Input value={edit.first_name} onChange={(e) => set('first_name', e.target.value)} autoFocus /></Field>
            <Field label="Last name"><Input value={edit.last_name} onChange={(e) => set('last_name', e.target.value)} /></Field>
            <Field label="Email"><Input type="email" value={edit.email} onChange={(e) => set('email', e.target.value)} /></Field>
            <Field label="Phone"><Input type="tel" value={edit.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
            <Field label="Language for emails"><Sel value={edit.lang} onChange={(e) => set('lang', e.target.value)} options={[{ value: 'el', label: 'Greek' }, { value: 'en', label: 'English' }]} /></Field>
            {edit.id && <Field label="Receives campaigns"><Toggle checked={edit.subscribed !== false} onChange={(b) => set('subscribed', b)} label={edit.subscribed !== false ? 'Yes' : 'No, unsubscribed'} /></Field>}
            <Field label="Notes" className="sm:col-span-2"><Area rows={3} value={edit.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
          </div>
          {!edit.id && <p className="mt-4 text-xs text-warm">Add only customers who agreed to receive news and prices from us.</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <Btn onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Btn>
            <Btn kind="ghost" onClick={() => setEdit(null)}>Cancel</Btn>
            {edit.id && <Btn kind="danger" onClick={() => remove(edit as unknown as C)} className="ml-auto">Delete</Btn>}
          </div>
        </Card>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input placeholder="Search name, email, phone" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} className="lg:col-span-2" />
        <Sel value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} options={[{ value: '', label: 'All sources' }, ...Object.entries(SOURCES).map(([v, l]) => ({ value: v, label: l }))]} />
        <Sel value={f.subscribed} onChange={(e) => setF({ ...f, subscribed: e.target.value })} options={[{ value: 'true', label: 'Subscribed' }, { value: 'false', label: 'Unsubscribed' }, { value: '', label: 'Everyone' }]} />
      </div>
      <div className="mb-3 text-xs text-warm">{data ? `${data.length} customer${data.length === 1 ? '' : 's'}` : ''}</div>
      <div className="overflow-x-auto border border-charcoal/10 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead><tr className="border-b border-charcoal/10 text-left text-[10px] uppercase tracking-wide2 text-warm">
            {['First name', 'Last name', 'Email', 'Phone', 'Source', 'Added'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {data?.map((c) => (
              <tr key={c.id} onClick={() => setEdit({ id: c.id, first_name: c.first_name, last_name: c.last_name, email: c.email, phone: c.phone, notes: c.notes, lang: c.lang, subscribed: c.subscribed })}
                className={`cursor-pointer border-b border-charcoal/5 hover:bg-ivory ${c.subscribed ? '' : 'text-taupe'}`}>
                <td className="px-4 py-3">{c.first_name}</td>
                <td className="px-4 py-3">{c.last_name}</td>
                <td className="px-4 py-3">{c.email ? <a className="underline" href={`mailto:${c.email}`} onClick={(e) => e.stopPropagation()}>{c.email}</a> : '·'}</td>
                <td className="px-4 py-3">{c.phone ? <a className="underline" href={`tel:${c.phone}`} onClick={(e) => e.stopPropagation()}>{c.phone}</a> : '·'}</td>
                <td className="px-4 py-3 text-xs"><Badge>{SOURCES[c.source] || c.source}</Badge>{!c.subscribed && <span className="ml-1 text-[11px]">unsubscribed</span>}</td>
                <td className="px-4 py-3 text-xs text-warm">{fmtDate(c.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.length && <div className="p-10 text-center text-sm text-taupe">No customers yet.</div>}
      </div>
    </>
  );
}
