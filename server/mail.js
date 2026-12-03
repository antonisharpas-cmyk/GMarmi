// Every email goes out from MAIL_FROM (an address on the company's own domain, verified in Amazon SES),
// replies go to MAIL_REPLY_TO (gmarmi@cytanet.com.cy) and office notices go to NOTIFY_EMAIL.
// Email. Uses SMTP when SMTP_HOST is set (for example the Amazon SES SMTP endpoint); otherwise logs.
// With Amazon SES, SES_TENANT and SES_CONFIGURATION_SET (optional) are sent as headers so the mail is
// counted under this customer's tenant and its reputation stays separate from other customers.
import nodemailer from 'nodemailer';

let transport = null;
function t() {
  if (transport !== null) return transport;
  transport = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      })
    : false;
  return transport;
}

export async function sendMail({ to, subject, html, text, attachments, replyTo, headers, from }) {
  const tr = t();
  if (!tr) { console.log(`[mail] (not sent, SMTP not configured) to=${to} subject="${subject}"`); return false; }
  const h = { ...(headers || {}) };
  if (process.env.SES_TENANT) h['X-SES-TENANT'] = process.env.SES_TENANT;
  if (process.env.SES_CONFIGURATION_SET) h['X-SES-CONFIGURATION-SET'] = process.env.SES_CONFIGURATION_SET;
  try {
    // replies go to the real inbox (MAIL_REPLY_TO), except where the caller sets another, e.g. the customer on office notices
    await tr.sendMail({ from: from || process.env.MAIL_FROM || 'GM Andreou Marmi <no-reply@localhost>', to, subject, html, text, attachments,
      replyTo: replyTo || process.env.MAIL_REPLY_TO || undefined, headers: h });
    return true;
  } catch (e) { console.error('[mail] failed', e.message); return false; }
}

const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const wrap = (inner, lang = 'el') => `<div style="font-family:Georgia,serif;background:#F6F2EC;padding:32px"><div style="max-width:560px;margin:auto;background:#fff;padding:32px;border:1px solid #E7E0D5">
<div style="font-size:12px;letter-spacing:.25em;color:#9A7A55">G. M. ANDREOU MARMI LTD</div>${inner}
<p style="font-size:12px;color:#6F675F;margin-top:32px">${lang === 'en' ? 'Livadia Industrial Area, Kellia, Livadia, Larnaca 7060, Cyprus' : 'Βιομηχανική Περιοχή Λιβαδιών, Κελλιά, Λιβάδια, Λάρνακα 7060, Κύπρος'} · +357 24 667984</p></div></div>`;

export function customerConfirmation(e) {
  const el = e.lang === 'el';
  return {
    subject: el ? 'Ευχαριστούμε που επικοινωνήσατε με την GM Andreou Marmi' : 'Thank you for contacting GM Andreou Marmi',
    html: wrap(`<h1 style="font-weight:400;font-size:26px;color:#1D1B19">${el ? 'Λάβαμε το μήνυμά σας' : 'We have received your enquiry'}</h1>
<p style="color:#3A2D24;line-height:1.6">${el ? `Αγαπητέ/ή ${esc(e.name)}, ευχαριστούμε για το ενδιαφέρον σας. Ένας συνεργάτης μας θα επικοινωνήσει μαζί σας σύντομα. Για κάτι επείγον, καλέστε μας στο +357 24 667984.` : `Dear ${esc(e.name)}, thank you for your interest. A member of our team will be in touch shortly. For anything urgent, call us on +357 24 667984.`}</p>
<p style="color:#6F675F">${el ? 'Αριθμός αναφοράς' : 'Reference'}: <b>${esc(e.ref)}</b>${e.product_name ? `<br>${el ? 'Επιφάνειες' : 'Surfaces'}: ${esc(e.product_name)}` : ''}${e.project_type ? `<br>${el ? 'Έργα' : 'Projects'}: ${esc(e.project_type)}` : ''}</p>`, el ? 'el' : 'en'),
  };
}

const TYPE_EL = { general: 'Γενικό αίτημα', product: 'Πληροφορίες προϊόντος', quote: 'Αίτημα προσφοράς', project: 'Έργο', showroom: 'Επίσκεψη στον εκθεσιακό χώρο', architect: 'Αρχιτέκτονας ή σχεδιαστής', other: 'Άλλο' };

export function adminNotification(e, adminUrl) {
  const row = (k, v) => (v ? `<tr><td style="color:#6F675F;padding:4px 12px 4px 0">${k}</td><td>${esc(v)}</td></tr>` : '');
  return {
    subject: `Νέο αίτημα από την ιστοσελίδα ${e.ref}${e.product_name ? ` · ${e.product_name}` : ''}`,
    html: wrap(`<h1 style="font-weight:400;font-size:24px">Νέο αίτημα από την ιστοσελίδα</h1><table style="font-size:14px">
${row('Αριθμός αναφοράς', e.ref)}${row('Όνομα', e.name)}${row('Εταιρεία', e.company)}${row('Email', e.email)}${row('Τηλέφωνο', e.phone)}
${row('Είδος αιτήματος', TYPE_EL[e.enquiry_type] || e.enquiry_type)}${row('Επιφάνειες', e.product_name)}${row('Έργα', e.project_type)}${row('Συνημμένο', e.attachment_name)}${row('Γλώσσα', e.lang === 'en' ? 'Αγγλικά' : 'Ελληνικά')}</table>
<p style="white-space:pre-wrap;line-height:1.6;border-left:3px solid #9A7A55;padding-left:12px">${esc(e.message)}</p>
<p><a href="${adminUrl}" style="color:#9A7A55">Άνοιγμα στη διαχείριση</a> · Πατήστε Απάντηση για να γράψετε απευθείας στον πελάτη.</p>`),
  };
}

// live chat: tells the company that a visitor wrote, so nobody is left waiting
export function chatNotification(c, body, adminUrl, first) {
  const row = (k, v) => (v ? `<tr><td style="color:#6F675F;padding:4px 12px 4px 0">${k}</td><td>${esc(v)}</td></tr>` : '');
  return {
    subject: `${first ? 'Νέα συνομιλία στο live chat' : 'Νέο μήνυμα στο live chat'} · ${c.name || 'Επισκέπτης'}`,
    html: wrap(`<h1 style="font-weight:400;font-size:24px">${first ? 'Ένας επισκέπτης ξεκίνησε συνομιλία' : 'Νέο μήνυμα σε συνομιλία'}</h1><table style="font-size:14px">
${row('Όνομα', c.name)}${row('Email', c.email)}${row('Τηλέφωνο', c.phone)}${row('Σελίδα', c.page)}${row('Γλώσσα', c.lang === 'en' ? 'Αγγλικά' : 'Ελληνικά')}</table>
<p style="white-space:pre-wrap;line-height:1.6;border-left:3px solid #9A7A55;padding-left:12px">${esc(body)}</p>
<p><a href="${adminUrl}" style="color:#9A7A55">Απάντηση στη διαχείριση</a> · Ο επισκέπτης βλέπει την απάντησή σας στο chat της ιστοσελίδας.</p>`),
  };
}

// ---------- Campaign email ----------
// One email with the English part, a line, then the Greek part (either may be empty), and an unsubscribe link in both languages.
const linkify = (s) => s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#9A7A55">$1</a>');
const paras = (t = '') => t.trim().split(/\n\s*\n/).map((p) => `<p style="margin:0 0 16px;color:#3A2D24;line-height:1.7;font-size:15px">${linkify(esc(p)).replace(/\n/g, '<br>')}</p>`).join('');
export function campaignEmail({ subject, body_en, body_el }, { unsubscribeUrl = '#', site = '' } = {}) {
  const parts = [body_en, body_el].filter((b) => (b || '').trim());
  const inner = parts.map(paras).join('<hr style="border:0;border-top:1px solid #E7E0D5;margin:28px 0">');
  const html = `<div style="font-family:Georgia,serif;background:#F6F2EC;padding:32px 12px"><div style="max-width:600px;margin:auto;background:#fff;padding:36px 32px;border:1px solid #E7E0D5">
<div style="font-size:12px;letter-spacing:.25em;color:#9A7A55;margin-bottom:24px">G. M. ANDREOU MARMI LTD</div>
${inner}
<div style="border-top:1px solid #E7E0D5;margin-top:32px;padding-top:16px;font-size:12px;line-height:1.6;color:#6F675F">
Livadia Industrial Area, Kellia, Livadia, Larnaca 7060, Cyprus · +357 24 667984${site ? ` · <a href="${site}" style="color:#6F675F">${site.replace(/^https?:\/\//, '')}</a>` : ''}<br>
You receive this email because you asked to be informed about new products and prices. <a href="${unsubscribeUrl}" style="color:#6F675F">Unsubscribe</a><br>
Λαμβάνετε αυτό το email επειδή ζητήσατε να ενημερώνεστε για νέα προϊόντα και τιμές. <a href="${unsubscribeUrl}" style="color:#6F675F">Διαγραφή από τη λίστα</a>
</div></div></div>`;
  const text = parts.map((p) => p.trim()).join('\n\n----------------------\n\n') + `\n\nUnsubscribe / Διαγραφή: ${unsubscribeUrl}`;
  return { subject, html, text };
}
