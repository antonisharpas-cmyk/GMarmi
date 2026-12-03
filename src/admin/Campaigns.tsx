import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Area, Badge, Btn, Card, Field, Input, PageHead, fmtDate, useLoad, useMe, useToast } from './common';

type Camp = { id: number; subject: string; body_en: string; body_el: string; status: 'draft' | 'sending' | 'sent'; total: number; sent: number; failed: number; sent_at?: string; sent_by_name?: string; created_at: string };
type List = { list: Camp[]; audience: number; ready: boolean; from: string };
const EMPTY = { subject: '', body_en: '', body_el: '' };

/** Email campaigns to the subscribed customers: one subject, the English part, a line, then the Greek part. */
export default function Campaigns() {
  const { data, reload } = useLoad<List>('/api/admin/campaigns');
  const [edit, setEdit] = useState<(typeof EMPTY & { id?: number; status?: string }) | null>(null);
  const [html, setHtml] = useState('');
  const [testTo, setTestTo] = useState('');
  const [busy, setBusy] = useState('');
  const toast = useToast();
  const { me } = useMe();
  const readOnly = !!edit?.status && edit.status !== 'draft';

  // progress while a campaign is sending
  const sending = data?.list.some((c) => c.status === 'sending');
  useEffect(() => { if (!sending) return; const t = setInterval(reload, 3000); return () => clearInterval(t); }, [sending, reload]);
  // live preview of the email
  useEffect(() => {
    if (!edit) return;
    const t = setTimeout(() => api<{ html: string }>('/api/admin/campaigns/preview', { json: edit }).then((r) => setHtml(r.html)).catch(() => {}), 350);
    return () => clearTimeout(t);
  }, [edit?.subject, edit?.body_en, edit?.body_el]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: string, v: string) => setEdit((e) => (e ? { ...e, [k]: v } : e));
  const save = async (quiet = false) => {
    if (!edit) return null;
    const r = edit.id ? await api<Camp>(`/api/admin/campaigns/${edit.id}`, { method: 'PUT', json: edit }) : await api<Camp>('/api/admin/campaigns', { json: edit });
    setEdit((e) => (e ? { ...e, id: r.id, status: r.status } : e));
    if (!quiet) toast('Draft saved');
    reload();
    return r.id;
  };
  const run = (label: string, fn: () => Promise<void>) => async () => {
    setBusy(label);
    try { await fn(); } catch (x: any) { toast(x.message, 'err'); }
    setBusy('');
  };
  const test = run('test', async () => {
    const id = await save(true);
    const r = await api<{ ok: boolean; to: string }>(`/api/admin/campaigns/${id}/test`, { json: { to: testTo || me?.email } });
    toast(r.ok ? `Test sent to ${r.to}` : 'Test not sent, email sending is not set up yet', r.ok ? 'ok' : 'err');
  });
  const send = run('send', async () => {
    if (!edit?.subject.trim() || !(edit.body_en.trim() || edit.body_el.trim())) { toast('Add a subject and the text in at least one language', 'err'); return; }
    if (!confirm(`Send "${edit.subject}" to ${data?.audience} customers now? This cannot be undone.`)) return;
    const id = await save(true);
    const r = await api<{ total: number }>(`/api/admin/campaigns/${id}/send`, { method: 'POST' });
    toast(`Sending to ${r.total} customers`);
    setEdit(null); reload();
  });
  const remove = run('del', async () => {
    if (!edit?.id || !confirm('Delete this draft?')) return;
    await api(`/api/admin/campaigns/${edit.id}`, { method: 'DELETE' });
    setEdit(null); reload();
  });

  return (
    <>
      <PageHead title="Email campaigns">
        {!edit && <Btn onClick={() => { setEdit({ ...EMPTY }); setTestTo(''); }}>+ New campaign</Btn>}
      </PageHead>
      <p className="-mt-2 mb-6 max-w-3xl text-sm text-warm">
        Write one email with an English part and a Greek part (leave one empty if you like). Every subscribed customer gets the same email, with an unsubscribe link at the bottom.
        {data && <> It goes to <b className="text-charcoal">{data.audience}</b> customer{data.audience === 1 ? '' : 's'} with an email{data.from ? <>, from <b className="text-charcoal">{data.from}</b></> : ''}.</>}
      </p>
      {data && !data.ready && <div className="mb-6 border border-[#8a3b2a]/30 bg-[#8a3b2a]/5 px-5 py-3 text-sm text-[#8a3b2a]">Email sending is not set up yet. You can write and save drafts; sending starts working once the Amazon SES settings are added on Render.</div>}

      {edit && (
        <div className="mb-10 grid gap-6 xl:grid-cols-2">
          <Card title={readOnly ? 'Sent campaign' : edit.id ? 'Edit draft' : 'New campaign'}>
            <div className="space-y-5">
              <Field label="Subject"><Input value={edit.subject} onChange={(e) => set('subject', e.target.value)} disabled={readOnly} placeholder="e.g. New MY TOP colours · Νέα χρώματα MY TOP" /></Field>
              <Field label="English text" hint="Leave an empty line between paragraphs. Links are clickable."><Area rows={9} value={edit.body_en} onChange={(e) => set('body_en', e.target.value)} disabled={readOnly} placeholder={'Hello,\n\n...'} /></Field>
              <Field label="Greek text"><Area rows={9} value={edit.body_el} onChange={(e) => set('body_el', e.target.value)} disabled={readOnly} placeholder={'Γεια σας,\n\n...'} /></Field>
              {!readOnly && (
                <>
                  <div className="flex flex-wrap items-end gap-3 border-t border-charcoal/10 pt-5">
                    <Field label="Send a test to" className="min-w-[240px] flex-1"><Input type="email" value={testTo} placeholder={me?.email} onChange={(e) => setTestTo(e.target.value)} /></Field>
                    <Btn kind="line" onClick={test} disabled={!!busy}>{busy === 'test' ? 'Sending…' : 'Send test'}</Btn>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Btn onClick={run('save', async () => { await save(); })} kind="line" disabled={!!busy}>Save draft</Btn>
                    <Btn onClick={send} disabled={!!busy || !data?.ready}>{busy === 'send' ? 'Starting…' : `Send to ${data?.audience ?? 0} customers`}</Btn>
                    <Btn kind="ghost" onClick={() => setEdit(null)}>Close</Btn>
                    {edit.id && <Btn kind="danger" onClick={remove} className="ml-auto">Delete</Btn>}
                  </div>
                </>
              )}
              {readOnly && <Btn kind="ghost" onClick={() => setEdit(null)}>Close</Btn>}
            </div>
          </Card>
          <Card title="Preview">
            <iframe title="Email preview" srcDoc={html} className="h-[760px] w-full border-0 bg-[#F6F2EC]" sandbox="" />
          </Card>
        </div>
      )}

      <div className="overflow-x-auto border border-charcoal/10 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr className="border-b border-charcoal/10 text-left text-[10px] uppercase tracking-wide2 text-warm">
            {['Subject', 'Status', 'Sent', 'Date'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {data?.list.map((c) => (
              <tr key={c.id} onClick={() => { setEdit({ id: c.id, status: c.status, subject: c.subject, body_en: c.body_en, body_el: c.body_el }); window.scrollTo({ top: 0 }); }} className="cursor-pointer border-b border-charcoal/5 hover:bg-ivory">
                <td className="px-4 py-3">{c.subject || <span className="text-taupe">No subject</span>}</td>
                <td className="px-4 py-3"><Badge tone={c.status === 'sent' ? 'won' : c.status === 'sending' ? 'in_progress' : 'new'}>{c.status}</Badge></td>
                <td className="px-4 py-3 text-xs">{c.status === 'draft' ? '·' : `${c.sent} of ${c.total}${c.failed ? `, ${c.failed} failed` : ''}`}</td>
                <td className="px-4 py-3 text-xs text-warm">{fmtDate(c.sent_at || c.created_at)}{c.sent_by_name ? ` · ${c.sent_by_name}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.list.length && <div className="p-10 text-center text-sm text-taupe">No campaigns yet.</div>}
      </div>
    </>
  );
}
