// Content batches added after the first seed. Each batch runs once per database
// (tracked in settings.seed.batches), so it works on a fresh database and on one already in use.
import { q, one } from './db.js';
import { LEGAL } from './legal-texts.js';
import fs from 'node:fs';

async function media(name, alt) {
  const r = await one(
    `INSERT INTO media (filename, alt_en, alt_el, url, url_sm, tags) VALUES ($1,$2,$2,$3,$4,'seed') RETURNING id`,
    [name + '.webp', alt, `/seed/${name}.webp`, `/seed/${name}-sm.webp`]
  );
  return r.id;
}
const idOf = async (type, slug) => (await one(`SELECT id FROM entries WHERE type=$1 AND slug=$2`, [type, slug]))?.id ?? null;
async function nextSort(type) { return (await one(`SELECT COALESCE(MAX(sort_order),0)+1 AS n FROM entries WHERE type=$1`, [type])).n; }
async function entry(type, slug, data, images, extra = {}) {
  if (await idOf(type, slug)) return idOf(type, slug);
  const r = await one(
    `INSERT INTO entries (type, slug, sort_order, data, images, cover_id, published, featured) VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7) RETURNING id`,
    [type, slug, await nextSort(type), JSON.stringify(data), JSON.stringify(images), images[0] ?? null, !!extra.featured]
  );
  return r.id;
}

// Batch 2: Facebook posts with Real Matt, Stone Lab and Infinito 2.0 materials
async function batch2() {
  const M = {};
  const list = {
    'ebur-vein-1': 'Royal Travertino Ebur Vein kitchen, island and floor',
    'ebur-vein-2': 'Royal Travertino Ebur Vein backsplash and worktop',
    'ebur-vein-swatch': 'Royal Travertino Ebur Vein slab, Real Matt',
    'real-matt': 'Real Matt finish with a velvety touch',
    'fuscus-1': 'Travertino Fuscus bathroom vanity and wall',
    'fuscus-2': 'Travertino Fuscus vanity detail',
    'fuscus-swatch': 'Stone Lab Travertino Fuscus slab, 12 mm, 163 x 324 cm',
    'sikelia-1': 'Sikelia kitchen worktop and backsplash',
    'sikelia-swatch': 'Stone Lab Sikelia slab, Full 3D Texture',
    'labradorite-1': 'Labradorite Royale feature wall in a dining room',
    'labradorite-swatch': 'Infinito 2.0 Labradorite Royale slab',
    'calacatta-paris-1': 'Calacatta Paris kitchen island and book matched wall',
    'calacatta-paris-2': 'Calacatta Paris kitchen island by an arched window',
    'calacatta-paris-swatch': 'Infinito 2.0 Calacatta Paris slab, 3D Texture',
    'tiger-1': 'Tiger backlit reception desk and wall in a lobby',
    'tiger-2': 'Tiger reception desk and feature wall',
    'tiger-swatch': 'Infinito 2.0 Tiger slab',
    'cream-diamonds-1': 'Cream Diamonds book matched wall behind a freestanding bath',
    'cream-diamonds-2': 'Cream Diamonds 3D Texture wall detail',
    'cream-diamonds-swatch': 'Infinito 2.0 Cream Diamonds book matched slabs',
  };
  for (const [k, alt] of Object.entries(list)) M[k] = await media(k, alt);

  const fondovalle = await idOf('brand', 'fondovalle');
  const porcelain = await idOf('category', 'porcelain-slabs');

  // Fondovalle description from the "Η κορυφαία ιταλική αισθητική" post (only if still the seeded text)
  const fb = await one(`SELECT data FROM entries WHERE id=$1`, [fondovalle]);
  if (fb && fb.data.desc_en === 'Maker of MY TOP ceramic surfaces.') {
    await q(`UPDATE entries SET data = json_patch(data, $2) WHERE id=$1`, [fondovalle, JSON.stringify({
      desc_en: 'Italian design by Fondovalle, maker of MY TOP. Large format slabs for kitchens, bathrooms, floors and walls: scratch resistant, resistant to heat and stains, ideal for modern and luxury interiors.',
      desc_el: 'Αυθεντικός ιταλικός σχεδιασμός από τη Fondovalle, δημιουργό των MY TOP. Πλάκες μεγάλων διαστάσεων για κουζίνες, μπάνια, δάπεδα και τοίχους, αντιχαρακτικές, ανθεκτικές στη θερμότητα και τους λεκέδες, ιδανικές για μοντέρνες και πολυτελείς εφαρμογές.',
    })]);
  }

  // New application confirmed by the Fondovalle post: floors
  await entry('application', 'flooring', {
    name_en: 'Flooring', name_el: 'Δάπεδα',
    desc_en: 'Large slabs with few joints, so the floor continues the material of the kitchen or bathroom.',
    desc_el: 'Μεγάλες πλάκες με λίγους αρμούς, ώστε το δάπεδο να συνεχίζει το υλικό της κουζίνας ή του μπάνιου.',
    product_ids: [],
  }, [M['ebur-vein-1']]);
  const A = {};
  for (const s of ['kitchens', 'bathrooms', 'countertops-islands', 'wall-cladding', 'staircases', 'hospitality', 'flooring']) A[s] = await idOf('application', s);


  const P = (o) => ({
    category_id: porcelain, brand_id: fondovalle, specs_extra: [],
    features_en: [], features_el: [],
    ...o,
    specs: { material_en: 'Porcelain', material_el: 'Πορσελάνη', thickness: '12 mm', dimensions: '163 x 324 cm', ...o.specs },
  });
  const realMatt = { finish_en: 'Real Matt', finish_el: 'Real Matt' };
  const tex3d = { finish_en: '3D Texture', finish_el: '3D Texture' };
  const allLight = { finish_en: 'ALL LIGHT polished', finish_el: 'ALL LIGHT γυαλιστερό' };

  await entry('product', 'royal-travertino-ebur-vein', P({
    name_en: 'Royal Travertino Ebur Vein', name_el: 'Royal Travertino Ebur Vein',
    tagline_en: 'A perfectly matt finish with a velvety touch.', tagline_el: 'Απόλυτα ματ φινίρισμα με βελούδινη αφή.',
    desc_en: 'The soft, vein cut look of ivory travertine for kitchens, floors and walls. Its Real Matt surface is perfectly matt with a velvety touch, for remarkable authenticity and realism.',
    desc_el: 'Η απαλή όψη του ιβουάρ travertino για κουζίνες, δάπεδα και τοίχους. Η επιφάνεια Real Matt είναι απόλυτα ματ με βελούδινη αφή, για εντυπωσιακή αυθεντικότητα και ρεαλισμό.',
    features_en: ['Real Matt surface', 'Velvety touch', 'Kitchens, islands, floors and walls'],
    features_el: ['Επιφάνεια Real Matt', 'Βελούδινη αφή', 'Κουζίνες, νησίδες, δάπεδα και τοίχοι'],
    specs: { ...realMatt, thickness: '', dimensions: '', colour_en: 'Ivory', colour_el: 'Ιβουάρ' },
    application_ids: [A.kitchens, A['countertops-islands'], A.flooring, A['wall-cladding']],
    admin_note: 'Confirm slab size and thickness for this colour (the post did not state them).',
  }), [M['ebur-vein-1'], M['ebur-vein-2'], M['ebur-vein-swatch'], M['real-matt']]);

  await entry('product', 'travertino-fuscus', P({
    name_en: 'Travertino Fuscus', name_el: 'Travertino Fuscus',
    tagline_en: 'Dark travertine with the realism of Real Matt.', tagline_el: 'Σκούρο travertino με τον ρεαλισμό του Real Matt.',
    desc_en: 'The remarkable authenticity and realism of the innovative Real Matt surface. Travertino Fuscus brings the depth of dark travertine to bathrooms, vanities, walls and floors.',
    desc_el: 'Η εντυπωσιακή αυθεντικότητα και ο ρεαλισμός της καινοτόμου επιφάνειας Real Matt. Το Travertino Fuscus φέρνει το βάθος του σκούρου travertino σε μπάνια, πάγκους νιπτήρων, τοίχους και δάπεδα.',
    features_en: ['Real Matt surface', 'Slabs of 163 x 324 cm', 'Bathrooms, vanities, walls and floors'],
    features_el: ['Επιφάνεια Real Matt', 'Πλάκες 163 x 324 cm', 'Μπάνια, πάγκοι νιπτήρων, τοίχοι και δάπεδα'],
    specs: { ...realMatt, colour_en: 'Dark Brown', colour_el: 'Σκούρο Καφέ' },
    application_ids: [A.bathrooms, A['wall-cladding'], A.flooring],
    admin_note: 'The Facebook caption says "MyTop Royal Travertino Fuscus Vein", the product graphic says "Stone Lab Travertino Fuscus". Confirm the name.',
  }), [M['fuscus-1'], M['fuscus-2'], M['fuscus-swatch']]);

  await entry('product', 'sikelia', P({
    name_en: 'Sikelia', name_el: 'Sikelia',
    tagline_en: 'Inspired by the stones of Southern Italy.', tagline_el: 'Εμπνευσμένο από τις πέτρες της Νότιας Ιταλίας.',
    desc_en: 'Inspired by the stones of Southern Italy, Sikelia offers a texture full of details and strong realism. Carefully calibrated and balanced, it presents itself as a neutral surface, yet never mundane, thanks to its richness in details.',
    desc_el: 'Εμπνευσμένο από τις πέτρες της Νότιας Ιταλίας, το Sikelia προσφέρει μια υφή γεμάτη λεπτομέρειες και έντονο ρεαλισμό. Προσεκτικά ισορροπημένο, παρουσιάζεται ως μια ουδέτερη επιφάνεια, ποτέ όμως κοινότοπη, χάρη στον πλούτο των λεπτομερειών του.',
    features_en: ['Full 3D Texture', 'Neutral, detailed surface', 'Worktops and backsplashes'],
    features_el: ['Full 3D Texture', 'Ουδέτερη επιφάνεια με πλούσιες λεπτομέρειες', 'Πάγκοι και πλάτες κουζίνας'],
    specs: { finish_en: 'Full 3D Texture', finish_el: 'Full 3D Texture', colour_en: 'Taupe', colour_el: 'Γκρι Μπεζ' },
    application_ids: [A.kitchens, A['countertops-islands']],
  }), [M['sikelia-1'], M['sikelia-swatch']]);

  await entry('product', 'labradorite-royale', P({
    name_en: 'Labradorite Royale', name_el: 'Labradorite Royale',
    tagline_en: 'Iridescent blue, polished to catch the light.', tagline_el: 'Ιριδίζον μπλε, γυαλισμένο για να πιάνει το φως.',
    desc_en: 'Iridescent reflections bring out the depth of blue and grey tones, while dense and subtle veins create the elegant pattern typical of Labradorite.',
    desc_el: 'Ιριδίζουσες ανταύγειες αναδεικνύουν το βάθος των μπλε και γκρι τόνων, ενώ πυκνά και λεπτά νερά δημιουργούν το κομψό σχέδιο που χαρακτηρίζει τον Λαβραδορίτη.',
    features_en: ['ALL LIGHT polished surface', 'Feature walls and statement pieces'],
    features_el: ['Γυαλιστερή επιφάνεια ALL LIGHT', 'Επενδύσεις τοίχων και κομμάτια που ξεχωρίζουν'],
    specs: { ...allLight, colour_en: 'Blue & Grey', colour_el: 'Μπλε & Γκρι' },
    application_ids: [A['wall-cladding'], A.hospitality],
  }), [M['labradorite-1'], M['labradorite-swatch']], { featured: true });

  await entry('product', 'calacatta-paris', P({
    name_en: 'Calacatta Paris', name_el: 'Calacatta Paris',
    tagline_en: 'A pale marble with contrasting dark veins.', tagline_el: 'Ανοιχτόχρωμο μάρμαρο με σκούρες φλέβες.',
    desc_en: 'A pale marble featuring contrasting dark veins, intertwined to form a gently dappled effect.',
    desc_el: 'Ένα ανοιχτόχρωμο μάρμαρο με σκούρες φλέβες σε αντίθεση, που πλέκονται μεταξύ τους δημιουργώντας ένα απαλό, διάστικτο αποτέλεσμα.',
    features_en: ['3D Texture surface', 'Book matched walls and islands'],
    features_el: ['Επιφάνεια 3D Texture', 'Συμμετρικές επενδύσεις τοίχων και νησίδες'],
    specs: { ...tex3d, colour_en: 'Pale Grey', colour_el: 'Ανοιχτό Γκρι' },
    application_ids: [A.kitchens, A['countertops-islands'], A['wall-cladding']],
  }), [M['calacatta-paris-1'], M['calacatta-paris-2'], M['calacatta-paris-swatch']], { featured: true });

  await entry('product', 'tiger', P({
    name_en: 'Tiger', name_el: 'Tiger',
    tagline_en: 'A pattern that radiates light.', tagline_el: 'Ένα σχέδιο που ακτινοβολεί φως.',
    desc_en: 'Bold veining and warm shades create a stunning pattern that radiates light. Pictured with Woodblock Brave Stripy Oak 120 x 278.',
    desc_el: 'Έντονες φλέβες και ζεστές αποχρώσεις δημιουργούν ένα εντυπωσιακό σχέδιο που ακτινοβολεί φως. Στη φωτογραφία μαζί με Woodblock Brave Stripy Oak 120 x 278.',
    features_en: ['ALL LIGHT polished surface', 'Reception desks, lobbies and feature walls'],
    features_el: ['Γυαλιστερή επιφάνεια ALL LIGHT', 'Ρεσεψιόν, lobbies και επενδύσεις τοίχων'],
    specs: { ...allLight, colour_en: 'Amber & Brown', colour_el: 'Κεχριμπαρί & Καφέ' },
    application_ids: [A.hospitality, A['wall-cladding']],
  }), [M['tiger-1'], M['tiger-2'], M['tiger-swatch']], { featured: true });

  await entry('product', 'cream-diamonds', P({
    name_en: 'Cream Diamonds', name_el: 'Cream Diamonds',
    tagline_en: 'Millennia of history in a contemporary space.', tagline_el: 'Χιλιετίες ιστορίας σε έναν σύγχρονο χώρο.',
    desc_en: 'With 3D Texture surface technology, Cream Diamonds delivers unprecedented depth of look and detail. With its soft, enticing beauty, this interpretation evokes millennia of history within contemporary living spaces.',
    desc_el: 'Με την τεχνολογία επιφάνειας 3D Texture, το Cream Diamonds προσφέρει πρωτόγνωρο βάθος όψης και λεπτομέρειας. Με την απαλή, γοητευτική ομορφιά του, ζωντανεύει χιλιετίες ιστορίας μέσα σε σύγχρονους χώρους.',
    features_en: ['3D Texture surface', 'Book matched feature walls'],
    features_el: ['Επιφάνεια 3D Texture', 'Συμμετρικές επενδύσεις τοίχων'],
    specs: { ...tex3d, colour_en: 'Cream', colour_el: 'Κρεμ' },
    application_ids: [A.bathrooms, A['wall-cladding']],
  }), [M['cream-diamonds-1'], M['cream-diamonds-2'], M['cream-diamonds-swatch']]);

  // Refresh each application's material list
  const prods = await q(`SELECT id, data FROM entries WHERE type='product'`);
  for (const appId of Object.values(A).filter(Boolean)) {
    const ids = prods.filter((p) => (p.data.application_ids || []).includes(appId)).map((p) => p.id);
    await q(`UPDATE entries SET data = json_set(data, '$.product_ids', json($1)) WHERE id=$2`, [JSON.stringify(ids), appId]);
  }

  // Homepage featured materials, only if still the original default
  const home = (await one(`SELECT value FROM settings WHERE key='home'`))?.value;
  if (home) {
    const orig = await Promise.all(['fantasy-dark', 'travertino-ebur', 'magnus', 'mytop-ref-06', 'mytop-ref-04', 'mytop-ref-08'].map((s) => idOf('product', s)));
    if (JSON.stringify(home.featured_products) === JSON.stringify(orig)) {
      const next = await Promise.all(['fantasy-dark', 'calacatta-paris', 'tiger', 'labradorite-royale', 'travertino-ebur', 'magnus'].map((s) => idOf('product', s)));
      await q(`UPDATE settings SET value = json_set(value, '$.featured_products', json($1)) WHERE key='home'`, [JSON.stringify(next.filter(Boolean))]);
    }
  }
}

// Batch 3: different second image on the About page (only if still the original)
async function batch3() {
  const id = async (url) => (await one(`SELECT id FROM media WHERE url=$1 ORDER BY id LIMIT 1`, [url]))?.id ?? null;
  const oldId = await id('/seed/mytop-06-2.webp');
  const newId = await id('/seed/calacatta-paris-2.webp');
  const about = (await one(`SELECT value FROM settings WHERE key='about'`))?.value;
  if (about && newId && about.image_2 === oldId) {
    await q(`UPDATE settings SET value = json_set(value, '$.image_2', json($1)) WHERE key='about'`, [JSON.stringify(newId)]);
  }
}

// Batch 4: background image for the Contact page
async function batch4() {
  const img = (await one(`SELECT id FROM media WHERE url='/seed/ebur-vein-1.webp' ORDER BY id LIMIT 1`))?.id;
  const site = (await one(`SELECT value FROM settings WHERE key='site'`))?.value;
  if (img && site && !site.contact_image) await q(`UPDATE settings SET value = json_set(value, '$.contact_image', json($1)) WHERE key='site'`, [JSON.stringify(img)]);
}

// Batch 5: a staff account that only sees Enquiries, Live chat and My account
async function batch5() {
  const email = (process.env.STAFF_EMAIL || 'staff@gmmarmi.local').toLowerCase();
  if (await one(`SELECT id FROM users WHERE email=$1`, [email])) return;
  const bcrypt = (await import('bcryptjs')).default;
  const pw = process.env.STAFF_PASSWORD || 'GmStaff2026!';
  await q(`INSERT INTO users (email, name, role, password_hash) VALUES ($1,'Staff','staff',$2)`, [email, await bcrypt.hash(pw, 11)]);
  console.log(`[seed] Staff account created: ${email} (change the password after first login)`);
}

// Batch 6: corrected company information from the client (November 2026)
// applications (Flooring becomes Pools), material categories with formats, partners,
// application to material mapping, About text, founder, and the owner's other companies.
async function batch6() {
  const setData = (id, patch) => q(`UPDATE entries SET data = json_patch(data, $2) WHERE id=$1`, [id, JSON.stringify(patch)]);

  // ---- material categories, in this order ----
  const F = (t, w, l) => ({ t, w, l });
  const cats = [
    { old: 'porcelain-slabs', slug: 'mytop-fondovalle', name_en: 'MY TOP by Fondovalle', name_el: 'MY TOP by Fondovalle',
      desc_en: 'Italian ceramic surfaces in large slabs, applied as one continuous piece on countertops, islands and walls.',
      desc_el: 'Ιταλικές κεραμικές επιφάνειες σε μεγάλες πλάκες, που εφαρμόζονται ενιαία σε πάγκους, νησίδες και τοίχους.',
      formats: [F('6', 163, 324), F('12', 163, 324), F('20', 163, 324)] },
    { slug: 'rak-ceramics', name_en: 'RAK Ceramics', name_el: 'RAK Ceramics',
      desc_en: 'Maximus large format slabs by RAK Ceramics for countertops, walls, floors and furniture.',
      desc_el: 'Πλάκες μεγάλου μεγέθους Maximus της RAK Ceramics για πάγκους, τοίχους, δάπεδα και έπιπλα.',
      formats: [F('12', 162, 324), F('14', 144, 305), F('6, 9', 120, 280), F('9', 162, 162), F('9, 12', 120, 120), F('9, 14, 20', 60, 120)],
      admin_note: 'Formats taken from the RAK Maximus website (maximussurfaces.com). Confirm which sizes and thicknesses GM Andreou Marmi stocks.' },
    { slug: 'porcelanato', name_en: 'Porcelanato', name_el: 'Porcelanato',
      desc_en: 'Porcelain slabs in large formats and thicknesses from 15 to 20 mm, for floors, stairs and surfaces.',
      desc_el: 'Πλάκες πορσελάνης σε μεγάλες διαστάσεις και πάχη από 15 έως 20 mm, για δάπεδα, σκάλες και επιφάνειες.',
      formats: [F('15', 120, 240), F('18', 120, 240), F('18', 120, 320), F('20', 140, 305), F('20', 126, 180.5)] },
    { old: 'engineered-quartz', slug: 'quartz', name_en: 'Quartz', name_el: 'Χαλαζίας',
      desc_en: 'Engineered quartz with consistent colour and clean lines for kitchens and bathrooms.',
      desc_el: 'Τεχνητός χαλαζίας με ομοιόμορφο χρώμα και καθαρές γραμμές για κουζίνες και μπάνια.',
      formats: [F('20', 160, 320)] },
    { old: 'marble', slug: 'natural-marble', name_en: 'Natural Marble', name_el: 'Φυσικά Μάρμαρα',
      desc_en: 'Natural marble with unique veining, cut to the size of your project.',
      desc_el: 'Φυσικό μάρμαρο με μοναδικά νερά, κομμένο στις διαστάσεις του έργου σας.',
      formats: [], custom: true },
    { old: 'granite', slug: 'natural-granite', name_en: 'Natural Granite', name_el: 'Φυσικοί Γρανίτες',
      desc_en: 'Natural granite, strong and deep in colour, cut to the size of your project.',
      desc_el: 'Φυσικός γρανίτης, ανθεκτικός και με βάθος χρώματος, κομμένος στις διαστάσεις του έργου σας.',
      formats: [], custom: true },
  ];
  const C = {};
  let order = 1;
  for (const c of cats) {
    let id = (c.old && (await idOf('category', c.old))) || (await idOf('category', c.slug));
    const data = { name_en: c.name_en, name_el: c.name_el, desc_en: c.desc_en, desc_el: c.desc_el, formats: c.formats, custom_sizes: !!c.custom, admin_note: c.admin_note || (c.custom || c.slug === 'porcelanato' || c.slug === 'rak-ceramics' || c.slug === 'quartz' ? 'Photos for this category required from client.' : '') };
    if (id) {
      await setData(id, data);
      await q(`UPDATE entries SET slug=$2, sort_order=$3, published=TRUE WHERE id=$1`, [id, c.slug, order]);
    } else {
      id = (await one(`INSERT INTO entries (type, slug, sort_order, data, images, published) VALUES ('category',$1,$2,$3,'[]',TRUE) RETURNING id`, [c.slug, order, JSON.stringify(data)])).id;
    }
    C[c.slug] = id; order++;
  }

  // ---- applications: Flooring becomes Pools; materials per application ----
  const flooring = await idOf('application', 'flooring');
  if (flooring && !(await idOf('application', 'pools'))) {
    await setData(flooring, { name_en: 'Pools', name_el: 'Πισίνες',
      desc_en: 'Surfaces around and inside the pool, chosen for comfort, safety and durability.',
      desc_el: 'Επιφάνειες γύρω και μέσα στην πισίνα, επιλεγμένες για άνεση, ασφάλεια και αντοχή.',
      product_ids: [], admin_note: 'Pool photos and the materials used for pools are required from client.' });
    await q(`UPDATE entries SET slug='pools', images='[]', cover_id=NULL WHERE id=$1`, [flooring]);
    // the flooring products are not pool products
    for (const p of await q(`SELECT id, data FROM entries WHERE type='product'`)) {
      const ids = (p.data.application_ids || []).filter((x) => x !== flooring);
      if (ids.length !== (p.data.application_ids || []).length) await setData(p.id, { application_ids: ids });
    }
  }
  const main = [C['mytop-fondovalle'], C['rak-ceramics'], C.quartz, C['natural-granite']];
  const map = {
    kitchens: main, bathrooms: main, 'countertops-islands': main, hospitality: main,
    'wall-cladding': [C['mytop-fondovalle'], C['rak-ceramics']],
    staircases: [C['mytop-fondovalle'], C['rak-ceramics'], C.porcelanato, C.quartz, C['natural-marble'], C['natural-granite']],
    pools: [C['natural-marble']],
  };
  const appOrder = ['kitchens', 'bathrooms', 'countertops-islands', 'wall-cladding', 'staircases', 'hospitality', 'pools'];
  for (let i = 0; i < appOrder.length; i++) {
    const id = await idOf('application', appOrder[i]);
    if (!id) continue;
    await setData(id, { category_ids: map[appOrder[i]] });
    await q(`UPDATE entries SET sort_order=$2 WHERE id=$1`, [id, i + 1]);
  }

  // ---- partners (brands) ----
  const partners = [
    ['fondovalle', 'Fondovalle', 'https://fondovalle.it/', 'Italian porcelain surfaces, maker of MY TOP.', 'Ιταλικές πορσελάνινες επιφάνειες, δημιουργός των MY TOP.'],
    ['quarella', 'Quarella', 'https://www.quarella.com/', 'Italian quartz and marble surfaces.', 'Ιταλικές επιφάνειες χαλαζία και μαρμάρου.'],
    ['rak-ceramics', 'RAK Ceramics', 'https://www.rakceramics.com/en/', 'Ceramic surfaces and Maximus large slabs.', 'Κεραμικές επιφάνειες και μεγάλες πλάκες Maximus.'],
    ['sachanas-marble', 'Sachanas Marble', 'https://marblesachanas.gr', 'Greek natural marble.', 'Ελληνικά φυσικά μάρμαρα.'],
    ['rekalis-marble', 'Rekalis Marble', 'https://rekalis.gr/en/', 'Greek natural marble.', 'Ελληνικά φυσικά μάρμαρα.'],
    ['solomonidis-marbles', 'Solomonidis Marbles', 'https://instagram.com/solomonidi_marbles', 'Marble, granite and quartz.', 'Μάρμαρα, γρανίτες και χαλαζίας.'],
  ];
  let bo = 1;
  for (const [slug, name, url, den, del] of partners) {
    const data = { name_en: name, name_el: name, website: url, desc_en: den, desc_el: del };
    const id = await idOf('brand', slug);
    if (id) { await setData(id, data); await q(`UPDATE entries SET sort_order=$2 WHERE id=$1`, [id, bo]); }
    else await q(`INSERT INTO entries (type, slug, sort_order, data, published) VALUES ('brand',$1,$2,$3,TRUE)`, [slug, bo, JSON.stringify(data)]);
    bo++;
  }

  // ---- About, founder, group companies, homepage "why" ----
  const patchSetting = async (key, patch) => {
    const cur = (await one(`SELECT value FROM settings WHERE key=$1`, [key]))?.value || {};
    await q(`INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=NOW()`, [key, JSON.stringify({ ...cur, ...patch })]);
  };
  await patchSetting('about', {
    intro_en: 'Since 2002, G. M. Andreou Marmi Ltd has supplied natural marble, natural granite, quartz and large ceramic and porcelain slabs from Larnaca, Cyprus, to homeowners and to professionals alike.',
    intro_el: 'Από το 2002, η G. M. Andreou Marmi Ltd προμηθεύει από τη Λάρνακα φυσικά μάρμαρα, φυσικούς γρανίτες, χαλαζία και μεγάλες κεραμικές και πορσελάνινες πλάκες, τόσο σε ιδιώτες όσο και σε επαγγελματίες.',
    body_en: 'We work with homeowners, architects, designers, contractors and developers, on single kitchens and on complete buildings.\n\nOur materials come from partners we trust in Italy, Greece and beyond, including Fondovalle, Quarella, RAK Ceramics, Sachanas Marble, Rekalis Marble and Solomonidis Marbles.\n\nVisit our showroom in the Livadia Industrial Area, Larnaca, to see the materials in person.',
    body_el: 'Συνεργαζόμαστε με ιδιώτες, αρχιτέκτονες, σχεδιαστές, εργολάβους και αναπτυξιακές εταιρείες, από μία κουζίνα μέχρι ολόκληρα κτήρια.\n\nΤα υλικά μας προέρχονται από συνεργάτες που εμπιστευόμαστε στην Ιταλία, την Ελλάδα και αλλού, όπως οι Fondovalle, Quarella, RAK Ceramics, Sachanas Marble, Rekalis Marble και Solomonidis Marbles.\n\nΕπισκεφθείτε τον εκθεσιακό μας χώρο στη Βιομηχανική Περιοχή Λιβαδιών, στη Λάρνακα, για να δείτε τα υλικά από κοντά.',
    since: '2002',
    founder_name_en: 'Marios Andreou', founder_name_el: 'Μάριος Ανδρέου',
    founder_role_en: 'Visionary, Founder and Director', founder_role_el: 'Οραματιστής, Ιδρυτής και Διευθυντής',
    founder_bio_en: 'With more than 25 years of experience in marble and construction, Marios Andreou never stops dreaming and innovating. As the person behind G.M. Andreou Marmi Ltd, G.M. Marmi Properties, G.M. Respect Developers Ltd, M.D. Dynamic Properties Ltd, Coffee Magek Ltd and Cafe Route 66 Larnaca, he leads with a passion for quality, for creating unique spaces and for serving customers with professionalism.',
    founder_bio_el: 'Με περισσότερα από 25 χρόνια εμπειρίας στον χώρο του μαρμάρου και των κατασκευών, ο Μάριος Ανδρέου δεν σταματά να ονειρεύεται και να καινοτομεί. Ως ο άνθρωπος πίσω από τις εταιρείες G.M. Andreou Marmi LTD, G.M. Marmi Properties, G.M. Respect Developers Ltd, M.D. Dynamic Properties Ltd, Coffee Magek Ltd και Cafe Route 66 Larnaca, καθοδηγεί με πάθος για την ποιότητα, τη δημιουργία μοναδικών χώρων και την εξυπηρέτηση των πελατών με επαγγελματισμό.',
    founder_quote_en: 'For me, every project is personal. I want to see our creations come to life and become part of people’s everyday lives.',
    founder_quote_el: 'Για εμένα, κάθε έργο είναι προσωπικό. Θέλω να βλέπω τις δημιουργίες μας να ζωντανεύουν και να γίνονται μέρος της καθημερινότητας των ανθρώπων.',
    founder_image: null,
  });
  await patchSetting('site', {
    group_companies: [
      { name: 'G.M. Marmi Properties', url: '' },
      { name: 'G.M. Respect Developers Ltd', url: '' },
      { name: 'M.D. Dynamic Properties Ltd', url: '' },
      { name: 'Coffee Magek Ltd', url: '' },
      { name: 'Cafe Route 66 Larnaca', url: '' },
      { name: 'APEX Fitness Centre', url: 'https://www.apexfitnesscentrecy.com' },
    ],
  });
  const home = (await one(`SELECT value FROM settings WHERE key='home'`))?.value || {};
  const why = [...(home.why || [])];
  why.unshift({ t_en: 'Since 2002', t_el: 'Από το 2002', d_en: 'More than two decades supplying marble and surfaces in Cyprus.', d_el: 'Πάνω από δύο δεκαετίες στην προμήθεια μαρμάρων και επιφανειών στην Κύπρο.' });
  const forAll = { t_en: 'For homes and professionals', t_el: 'Για ιδιώτες και επαγγελματίες', d_en: 'We work with homeowners, architects, contractors and developers.', d_el: 'Συνεργαζόμαστε με ιδιώτες, αρχιτέκτονες, εργολάβους και αναπτυξιακές εταιρείες.' };
  // keep four points: Since 2002, Exclusive materials, For homes and professionals, See it in person
  const pick = (t) => why.find((w) => w.t_en === t);
  await patchSetting('home', { why: [why[0], pick('Exclusive materials'), forAll, pick('See it in person')].filter(Boolean) });
}

// Batch 7: founded 2003, clearer About text, Our Group page text
async function batch7() {
  const patchSetting = async (key, patch) => {
    const cur = (await one(`SELECT value FROM settings WHERE key=$1`, [key]))?.value || {};
    await q(`INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=NOW()`, [key, JSON.stringify({ ...cur, ...patch })]);
  };
  await patchSetting('about', {
    since: '2003',
    intro_en: 'Since 2003, G. M. Andreou Marmi Ltd has brought natural marble, natural granite, quartz and large ceramic and porcelain slabs from leading producers abroad to Cyprus and Greece. We work with companies, developers and contractors, and with homeowners who simply want to renew their kitchen or bathroom.',
    intro_el: 'Από το 2003, η G. M. Andreou Marmi Ltd φέρνει φυσικά μάρμαρα, φυσικούς γρανίτες, χαλαζία και μεγάλες κεραμικές και πορσελάνινες πλάκες από κορυφαίους παραγωγούς του εξωτερικού στην Κύπρο και την Ελλάδα. Συνεργαζόμαστε με εταιρείες, developers και κατασκευαστές, αλλά και με ιδιώτες που θέλουν απλώς να ανανεώσουν την κουζίνα ή το μπάνιο τους.',
    body_en: 'Our materials come from partners we trust, including Fondovalle, Quarella, RAK Ceramics, Sachanas Marble, Rekalis Marble and Solomonidis Marbles.\n\nVisit our showroom in the Livadia Industrial Area, Larnaca, to see the materials in person.',
    body_el: 'Τα υλικά μας προέρχονται από συνεργάτες που εμπιστευόμαστε, όπως οι Fondovalle, Quarella, RAK Ceramics, Sachanas Marble, Rekalis Marble και Solomonidis Marbles.\n\nΕπισκεφθείτε τον εκθεσιακό μας χώρο στη Βιομηχανική Περιοχή Λιβαδιών, στη Λάρνακα, για να δείτε τα υλικά από κοντά.',
  });
  await patchSetting('site', {
    group_text_en: 'G. M. Andreou Marmi is part of a group of companies founded and led by Marios Andreou, with activities in property development, hospitality and fitness.',
    group_text_el: 'Η G. M. Andreou Marmi ανήκει σε έναν όμιλο εταιρειών που ίδρυσε και διοικεί ο Μάριος Ανδρέου, με δραστηριότητες στην ανάπτυξη ακινήτων, την εστίαση και την άθληση.',
  });
  const home = (await one(`SELECT value FROM settings WHERE key='home'`))?.value || {};
  const why = (home.why || []).map((w) => (w.t_en === 'Since 2002' ? { ...w, t_en: 'Since 2003', t_el: 'Από το 2003' } : w));
  await patchSetting('home', { why });
}

// Batch 8: partner logos
async function batch8() {
  for (const slug of ['fondovalle', 'quarella', 'rak-ceramics', 'sachanas-marble', 'rekalis-marble', 'solomonidis-marbles']) {
    const id = await idOf('brand', slug);
    if (!id) continue;
    const cur = await one(`SELECT images FROM entries WHERE id=$1`, [id]);
    if ((cur?.images || []).length) continue; // a logo was already uploaded in the admin
    const url = `/seed/logo-${slug}.png`;
    const m = await one(`INSERT INTO media (filename, alt_en, alt_el, url, url_sm, tags) VALUES ($1,$2,$2,$3,$3,'logo') RETURNING id`, [`logo-${slug}.png`, `${slug} logo`, url]);
    await q(`UPDATE entries SET images=$2, cover_id=$3 WHERE id=$1`, [id, JSON.stringify([m.id]), m.id]);
  }
}

// Batch 9: three MY TOP Infinito 2.0 kitchen colours (images from fondovalle.it)
async function batch9() {
  const cat = await idOf('category', 'mytop-fondovalle');
  const brand = await idOf('brand', 'fondovalle');
  const kitchens = await idOf('application', 'kitchens');
  const islands = await idOf('application', 'countertops-islands');
  const list = [
    ['calacatta-gold', 'Calacatta Gold', 'Natural / Honed / Polished (12 mm), Natural / Polished (20 mm)', 'Φυσικό / Honed / Γυαλιστερό (12 mm), Φυσικό / Γυαλιστερό (20 mm)', [{ t: '12', w: 163, l: 324 }, { t: '20', w: 163, l: 324 }],
      'White Calacatta with warm golden and grey veins, a classic for kitchen walls and worktops.', 'Λευκό Calacatta με ζεστά χρυσαφένια και γκρι νερά, κλασική επιλογή για τοίχους και πάγκους κουζίνας.', 'Warm White', 'Ζεστό Λευκό', -3],
    ['calacatta-venice', 'Calacatta Venice', 'Natural / Polished', 'Φυσικό / Γυαλιστερό', [{ t: '12', w: 163, l: 324 }],
      'A soft ivory marble look with gentle golden veining, made for islands and full height backsplashes.', 'Απαλή ιβουάρ όψη μαρμάρου με διακριτικά χρυσαφένια νερά, για νησίδες και πλάτες σε όλο το ύψος.', 'Ivory', 'Ιβουάρ', -2],
    ['statuario-extra', 'Statuario Extra', 'Natural / Honed / Polished (12 mm), Natural / Polished (20 mm)', 'Φυσικό / Honed / Γυαλιστερό (12 mm), Φυσικό / Γυαλιστερό (20 mm)', [{ t: '12', w: 163, l: 324 }, { t: '20', w: 163, l: 324 }],
      'Bright white with bold grey veins, for clean and contemporary kitchens.', 'Φωτεινό λευκό με έντονα γκρι νερά, για καθαρές και σύγχρονες κουζίνες.', 'White & Grey', 'Λευκό & Γκρι', -1],
  ];
  for (const [slug, name, fen, fel, formats, den, del, cen, cel, sort] of list) {
    if (await idOf('product', slug)) continue;
    const amb = await media(`${slug}-kitchen`, `${name} kitchen by MY TOP Fondovalle`);
    const sw = await media(`${slug}-swatch`, `${name} slab`);
    const data = {
      name_en: name, name_el: name, category_id: cat, brand_id: brand,
      tagline_en: den, tagline_el: del, desc_en: `${den} MY TOP Infinito 2.0 by Fondovalle.`, desc_el: `${del} MY TOP Infinito 2.0 της Fondovalle.`,
      features_en: [], features_el: [], specs_extra: [],
      specs: { material_en: 'Porcelain', material_el: 'Πορσελάνη', finish_en: fen, finish_el: fel, thickness: formats.map((f) => `${f.t} mm`).join(', '), dimensions: '163 x 324 cm', colour_en: cen, colour_el: cel },
      application_ids: [kitchens, islands].filter(Boolean),
    };
    await q(`INSERT INTO entries (type, slug, sort_order, data, images, cover_id, published) VALUES ('product',$1,$2,$3,$4,$5,TRUE)`,
      [slug, sort, JSON.stringify(data), JSON.stringify([amb, sw]), amb]);
  }
}

async function batch10() {
  const cat = await idOf('category', 'rak-ceramics');
  const brand = await idOf('brand', 'rak-ceramics');
  const kitchens = await idOf('application', 'kitchens');
  const islands = await idOf('application', 'countertops-islands');
  const list = [
    ['carrara-hyper-white', 'Carrara Hyper White', '144 x 305 cm', 'Polished', 'Γυαλιστερό',
      'Bright white Carrara look with soft grey veins, for clean and luminous kitchens.', 'Φωτεινό λευκό Carrara με απαλά γκρι νερά, για καθαρές και φωτεινές κουζίνες.', 'White & Grey', 'Λευκό & Γκρι', -3],
    ['moon-stone', 'Moon Stone', '120 x 280 cm, 162 x 324 cm', 'Matt', 'Ματ',
      'A light grey stone and cement look with fine flakes, calm and natural on islands and worktops.', 'Ανοιχτό γκρι όψη πέτρας και τσιμέντου με λεπτούς κόκκους, ήρεμη και φυσική σε νησίδες και πάγκους.', 'Light Grey', 'Ανοιχτό Γκρι', -2],
    ['black-beauty', 'Black Beauty', '144 x 305 cm', 'Polished', 'Γυαλιστερό',
      'Deep black marble look with golden and white veins, for bold statement kitchens.', 'Βαθύ μαύρο μάρμαρο με χρυσαφένια και λευκά νερά, για κουζίνες με έντονο χαρακτήρα.', 'Black & Gold', 'Μαύρο & Χρυσό', -1],
  ];
  for (const [base, name, dims, fen, fel, den, del, cen, cel, sort] of list) {
    const slug = `rak-${base}`;
    if (await idOf('product', slug)) continue;
    const amb = await media(`${slug}-kitchen`, `${name} kitchen by RAK Ceramics Maximus`);
    const sw = await media(`${slug}-swatch`, `${name} slab`);
    const data = {
      name_en: name, name_el: name, category_id: cat, brand_id: brand,
      tagline_en: den, tagline_el: del, desc_en: `${den} Maximus slabs by RAK Ceramics.`, desc_el: `${del} Πλάκες Maximus της RAK Ceramics.`,
      features_en: [], features_el: [], specs_extra: [],
      specs: { material_en: 'Porcelain', material_el: 'Πορσελάνη', finish_en: fen, finish_el: fel, dimensions: dims, colour_en: cen, colour_el: cel },
      application_ids: [kitchens, islands].filter(Boolean),
    };
    await q(`INSERT INTO entries (type, slug, sort_order, data, images, cover_id, published) VALUES ('product',$1,$2,$3,$4,$5,TRUE)`,
      [slug, sort, JSON.stringify(data), JSON.stringify([amb, sw]), amb]);
  }
}

// Collections and Projects were removed from the website: delete them and every reference to them
async function batch11() {
  await q(`DELETE FROM entries WHERE type IN ('collection','project')`);
  await q(`UPDATE entries SET data = json_remove(data, '$.collection_id') WHERE type='product'`);
  await q(`UPDATE entries SET data = json_remove(data, '$.collection_ids') WHERE type='application'`);
  await q(`UPDATE entries SET data = json_remove(data, '$.website') WHERE type='brand'`);
  const row = await one(`SELECT value FROM settings WHERE key='home'`);
  if (row) {
    const h = row.value;
    delete h.featured_collection;
    h.sections = (h.sections || []).filter((x) => x.key !== 'collection' && x.key !== 'projects');
    const fix = (arr, from, to) => (Array.isArray(arr) ? arr.map((l) => (l === from ? to : l)) : arr);
    h.story_lines_en = fix(h.story_lines_en, 'Explore the collection', 'Explore materials');
    h.story_lines_el = fix(h.story_lines_el, 'Δείτε τη συλλογή', 'Δείτε τα υλικά');
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='home'`, [JSON.stringify(h)]);
  }
}

// the companies now appear as a list on the Our Group page, so the text no longer names them
async function batch12() {
  const row = await one(`SELECT value FROM settings WHERE key='site'`);
  if (!row) return;
  const v = row.value;
  const cut = (t, end) => (typeof t === 'string' && t.includes(end + ':') ? t.slice(0, t.indexOf(end + ':')) + end + '.' : t);
  v.group_text_en = cut(v.group_text_en, 'hospitality and fitness');
  v.group_text_el = cut(v.group_text_el, 'την εστίαση και την άθληση');
  await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='site'`, [JSON.stringify(v)]);
}

// High quality photos: 2 to 3 per application (first one is the main image, the rest rotate in the page hero)
// and one or two per material category (shown on the homepage and the category page)
async function batch13() {
  const sets = {
    application: {
      kitchens: [['app-kitchens-1', 'Kitchen with marble look island by Fondovalle'], ['app-kitchens-2', 'Kitchen with Calacatta wall and floor'], ['app-kitchens-3', 'Kitchen in travertine look surfaces']],
      bathrooms: [['app-bathrooms-1', 'Shower in green marble look slabs'], ['app-bathrooms-2', 'Bathroom wall in large slabs'], ['app-bathrooms-3', 'Bathroom with stone look wall']],
      'countertops-islands': [['app-countertops-islands-1', 'Kitchen island in stone look slabs'], ['app-countertops-islands-2', 'Island and backsplash in terrazzo look slabs'], ['app-countertops-islands-3', 'Marble look reception counter']],
      'wall-cladding': [['app-wall-cladding-1', 'Green marble look wall'], ['app-wall-cladding-2', 'Living room clad in green slabs'], ['app-wall-cladding-3', 'White marble look walls and floor']],
      staircases: [['app-staircases-1', 'Marble staircase'], ['app-staircases-2', 'Stone steps by a pool']],
      hospitality: [['app-hospitality-1', 'Hotel lobby in stone look slabs'], ['app-hospitality-2', 'Bar with marble look counter'], ['app-hospitality-3', 'Restaurant with tiled walls']],
      pools: [['app-pools-3', 'Pool deck in natural marble'], ['app-pools-1', 'Infinity pool with marble steps'], ['app-pools-2', 'Hotel pool with marble floor']],
    },
    category: {
      'mytop-fondovalle': [['cat-mytop-fondovalle-1', 'MY TOP kitchen island by Fondovalle']],
      'rak-ceramics': [['cat-rak-ceramics-1', 'RAK Maximus Carrara kitchen'], ['cat-rak-ceramics-2', 'RAK Maximus Moon Stone island']],
      porcelanato: [['cat-porcelanato-1', 'Porcelain slabs indoors and outdoors']],
      quartz: [['cat-quartz-1', 'Quartz kitchen island'], ['cat-quartz-2', 'Quartz kitchen worktops']],
      'natural-marble': [['cat-natural-marble-1', 'Natural marble bathroom'], ['cat-natural-marble-2', 'Natural marble slab']],
      'natural-granite': [['cat-natural-granite-1', 'Granite kitchen worktop']],
    },
  };
  for (const [type, list] of Object.entries(sets)) {
    for (const [slug, imgs] of Object.entries(list)) {
      const id = await idOf(type, slug);
      if (!id) continue;
      const ids = [];
      for (const [name, alt] of imgs) ids.push(await media(name, alt));
      await q(`UPDATE entries SET images=$2, cover_id=$3, updated_at=NOW() WHERE id=$1`, [id, JSON.stringify(ids), ids[0]]);
    }
  }
}

// The new high quality photos also on the homepage, About, Contact and the Group of companies page
async function batch14() {
  const m = (name, alt) => media(name, alt);
  const home = await one(`SELECT value FROM settings WHERE key='home'`);
  if (home) {
    const h = home.value;
    h.hero_image = await m('app-kitchens-1', 'Kitchen with marble look island');
    h.intro_images = [await m('cat-natural-marble-2', 'Natural marble slab'), await m('app-countertops-islands-2', 'Island in terrazzo look slabs'), await m('app-hospitality-1', 'Hotel lobby in stone look slabs')];
    h.story_image = await m('app-wall-cladding-1', 'Green marble look wall');
    h.cta_image = await m('app-kitchens-2', 'Kitchen with Calacatta wall and floor');
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='home'`, [JSON.stringify(h)]);
  }
  const about = await one(`SELECT value FROM settings WHERE key='about'`);
  if (about) {
    const a = about.value;
    a.image = await m('app-countertops-islands-3', 'Marble look reception counter');
    a.image_2 = await m('cat-natural-marble-1', 'Natural marble bathroom');
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='about'`, [JSON.stringify(a)]);
  }
  const site = await one(`SELECT value FROM settings WHERE key='site'`);
  if (site) {
    const v = site.value;
    v.contact_image = await m('app-countertops-islands-1', 'Kitchen island in stone look slabs');
    v.group_image = await m('app-wall-cladding-2', 'Living room clad in green slabs');
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='site'`, [JSON.stringify(v)]);
  }
}

// Pools: the materials offered are natural marbles
async function batch15() {
  const pools = await idOf('application', 'pools');
  const marble = await idOf('category', 'natural-marble');
  if (pools && marble) await q(`UPDATE entries SET data = json_set(json_remove(data, '$.admin_note'), '$.category_ids', json($2)), updated_at=NOW() WHERE id=$1`, [pools, JSON.stringify([marble])]);
}

// Material type shown above each category name, so brands and materials read clearly side by side
async function batch16() {
  const kinds = {
    'mytop-fondovalle': ['Porcelain', 'Πορσελάνη'],
    'rak-ceramics': ['Maximus porcelain', 'Πορσελάνη Maximus'],
    porcelanato: ['Porcelain 15 to 20 mm', 'Πορσελάνη 15 έως 20 mm'],
    quartz: ['Engineered quartz', 'Τεχνητός χαλαζίας'],
    'natural-marble': ['Natural stone', 'Φυσική πέτρα'],
    'natural-granite': ['Natural stone', 'Φυσική πέτρα'],
  };
  for (const [slug, [en, el]] of Object.entries(kinds)) {
    const id = await idOf('category', slug);
    if (id) await q(`UPDATE entries SET data = json_set(data, '$.kind_en', $2, '$.kind_el', $3), updated_at=NOW() WHERE id=$1`, [id, en, el]);
  }
}

// Hover cards show a slab swatch per colour (not a kitchen photo), and each application can show
// its own photo of a surface. Swatches below are cropped from the existing MY TOP photos.
async function batch17() {
  const sw = { 'travertino-ebur': 'Travertino Ebur', 'fantasy-dark': 'Fantasy Dark', magnus: 'Magnus', 'mytop-ref-04': 'MY TOP Ref. 04', 'mytop-ref-05': 'MY TOP Ref. 05', 'mytop-ref-06': 'MY TOP Ref. 06', 'mytop-ref-07': 'MY TOP Ref. 07', 'mytop-ref-08': 'MY TOP Ref. 08' };
  for (const [slug, name] of Object.entries(sw)) {
    const row = await one(`SELECT id, images FROM entries WHERE type='product' AND slug=$1`, [slug]);
    if (!row) continue;
    const imgs = Array.isArray(row.images) ? row.images : JSON.parse(row.images || '[]');
    const m = await media(`${slug}-swatch`, `${name} slab`);
    await q(`UPDATE entries SET images=$2, updated_at=NOW() WHERE id=$1`, [row.id, JSON.stringify([...imgs, m])]);
  }
  const per = {
    bathrooms: { 'mytop-fondovalle': ['app-bathrooms-1', 'MY TOP shower wall'] },
    'countertops-islands': { 'mytop-fondovalle': ['app-countertops-islands-1', 'MY TOP kitchen island'], 'rak-ceramics': ['cat-rak-ceramics-2', 'RAK Maximus island'], quartz: ['cat-quartz-2', 'Quartz island'] },
    'wall-cladding': { 'mytop-fondovalle': ['app-wall-cladding-1', 'MY TOP marble look wall'] },
    staircases: { 'natural-marble': ['app-staircases-1', 'Marble staircase'] },
    hospitality: { 'mytop-fondovalle': ['app-hospitality-2', 'MY TOP bar counter'] },
    pools: { 'natural-marble': ['app-pools-1', 'Marble pool steps'] },
  };
  for (const [app, cats] of Object.entries(per)) {
    const row = await one(`SELECT id, data FROM entries WHERE type='application' AND slug=$1`, [app]);
    if (!row) continue;
    const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
    const ci = { ...(data.category_images || {}) };
    for (const [cat, [name, alt]] of Object.entries(cats)) {
      const cid = await idOf('category', cat);
      if (cid && !ci[cid]) ci[cid] = await media(name, alt);
    }
    await q(`UPDATE entries SET data = json_set(data, '$.category_images', json($2)), updated_at=NOW() WHERE id=$1`, [row.id, JSON.stringify(ci)]);
  }
}

// Colours for Quartz, Natural Marble, Natural Granite and Porcelanato (slab photos from the partners),
// and photos of RAK and Quartz in Bathrooms, Hospitality and Wall cladding
async function batch18() {
  const A = {};
  for (const a of ['kitchens', 'bathrooms', 'countertops-islands', 'staircases', 'hospitality', 'pools', 'wall-cladding']) A[a] = await idOf('application', a);
  const groups = [
    ['quartz', 'quarella', ['Engineered quartz', 'Τεχνητός χαλαζίας'], ['kitchens', 'bathrooms', 'countertops-islands', 'staircases', 'hospitality'], [
      ['qz-calacatta-oro', 'Calacatta Oro', 'White with gold veins', 'Λευκό με χρυσά νερά'],
      ['qz-statuario-imperiale', 'Statuario Imperiale', 'White with grey veins', 'Λευκό με γκρι νερά'],
      ['qz-calacatta-lincoln', 'Calacatta Lincoln', 'White with fine grey veins', 'Λευκό με λεπτά γκρι νερά'],
      ['qz-grigio-ophelia', 'Grigio Ophelia', 'Dark grey', 'Σκούρο γκρι'],
      ['qz-nero-stige', 'Nero Stige', 'Black with white veins', 'Μαύρο με λευκά νερά'],
      ['qz-bianco-diana', 'Bianco Diana', 'Bright white', 'Φωτεινό λευκό'],
    ]],
    ['natural-marble', 'sachanas-marble', ['Natural marble', 'Φυσικό μάρμαρο'], ['staircases', 'pools'], [
      ['mb-thassos', 'Thassos', 'Pure white', 'Καθαρό λευκό'],
      ['mb-thassos-venato', 'Thassos Venato', 'White with soft veins', 'Λευκό με απαλά νερά'],
      ['mb-arabescato', 'Arabescato', 'White and grey', 'Λευκό και γκρι'],
      ['mb-penteliko', 'Penteliko', 'White with linear veins', 'Λευκό με γραμμικά νερά'],
      ['mb-fusion', 'Fusion', 'White with grey and beige waves', 'Λευκό με γκρι και μπεζ κύματα'],
      ['mb-selas-pink', 'Selas Pink', 'Pink', 'Ροζ'],
      ['mb-mokka-beige', 'Mokka Beige', 'Beige', 'Μπεζ'],
      ['mb-nero-damas', 'Nero Damas', 'Black', 'Μαύρο'],
    ]],
    ['natural-granite', 'rekalis-marble', ['Natural granite', 'Φυσικός γρανίτης'], ['kitchens', 'bathrooms', 'countertops-islands', 'staircases', 'hospitality'], [
      ['gr-blanco-halayeb', 'Blanco Halayeb', 'White and black', 'Λευκό και μαύρο'],
      ['gr-new-halayeb', 'New Halayeb', 'Grey and black', 'Γκρι και μαύρο'],
      ['gr-karnak-grey', 'Karnak Grey', 'Grey', 'Γκρι'],
      ['gr-rosa-nasr', 'Rosa Nasr', 'Pink', 'Ροζ'],
    ]],
    ['porcelanato', null, ['Porcelain', 'Πορσελάνη'], ['staircases'], [
      ['pc-brazil-lite', 'Brazil Lite', 'Light grey stone', 'Ανοιχτό γκρι πέτρα'],
      ['pc-onyx-grey', 'Onyx Grey', 'Light onyx', 'Ανοιχτό όνυχα'],
      ['pc-calacatta-beige', 'Calacatta Beige', 'Ivory with beige veins', 'Ιβουάρ με μπεζ νερά'],
      ['pc-grey-marble', 'Grey Marble', 'Grey with gold veins', 'Γκρι με χρυσά νερά'],
    ]],
  ];
  for (const [catSlug, brandSlug, [men, mel], apps, list] of groups) {
    const cat = await idOf('category', catSlug);
    if (!cat) continue;
    const brand = brandSlug ? await idOf('brand', brandSlug) : null;
    for (const [slug, name, cen, cel] of list) {
      if (await idOf('product', slug)) continue;
      const img = await media(`${slug}-swatch`, `${name} slab`);
      const data = {
        name_en: name, name_el: name, category_id: cat, brand_id: brand,
        tagline_en: `${cen}.`, tagline_el: `${cel}.`, desc_en: '', desc_el: '',
        features_en: [], features_el: [], specs_extra: [],
        specs: { material_en: men, material_el: mel, colour_en: cen, colour_el: cel },
        application_ids: apps.map((a) => A[a]).filter(Boolean),
      };
      await q(`INSERT INTO entries (type, slug, sort_order, data, images, cover_id, published) VALUES ('product',$1,$2,$3,$4,$5,TRUE)`,
        [slug, await nextSort('product'), JSON.stringify(data), JSON.stringify([img]), img]);
    }
  }
  const per = {
    bathrooms: { quartz: ['appcat-bathrooms-quartz', 'Quartz bathroom'], 'rak-ceramics': ['appcat-bathrooms-rak', 'RAK Maximus bathroom'] },
    hospitality: { quartz: ['appcat-hospitality-quartz', 'Quartz floor in a hotel restaurant'], 'rak-ceramics': ['appcat-hospitality-rak', 'RAK Maximus cafe wall'] },
    'wall-cladding': { 'rak-ceramics': ['appcat-wall-rak', 'RAK Maximus marble look wall'] },
  };
  for (const [app, cats] of Object.entries(per)) {
    const row = await one(`SELECT id, data FROM entries WHERE type='application' AND slug=$1`, [app]);
    if (!row) continue;
    const ci = { ...((typeof row.data === 'string' ? JSON.parse(row.data) : row.data).category_images || {}) };
    for (const [cat, [name, alt]] of Object.entries(cats)) {
      const cid = await idOf('category', cat);
      if (cid && !ci[cid]) ci[cid] = await media(name, alt);
    }
    await q(`UPDATE entries SET data = json_set(data, '$.category_images', json($2)), updated_at=NOW() WHERE id=$1`, [row.id, JSON.stringify(ci)]);
  }
}

// Batch 19: several photos of each surface in each application (shown in the hover card),
// and the first one becomes the tile photo of that surface where none is set yet
async function batch19() {
  const cats = { mytop: 'mytop-fondovalle', rak: 'rak-ceramics', quartz: 'quartz', granite: 'natural-granite', marble: 'natural-marble' };
  const label = { mytop: 'MY TOP', rak: 'RAK Maximus', quartz: 'Quartz', granite: 'Granite', marble: 'Natural marble' };
  const plan = {
    kitchens: { mytop: 3, rak: 3, quartz: 3, granite: 3 },
    bathrooms: { mytop: 3, rak: 3, quartz: 3, granite: 1 },
    'countertops-islands': { mytop: 3, rak: 3, quartz: 3, granite: 3 },
    'wall-cladding': { mytop: 3, rak: 3 },
    staircases: { mytop: 1, rak: 2, quartz: 3, marble: 3 },
    hospitality: { mytop: 3, rak: 3, quartz: 2 },
    pools: { marble: 3 },
  };
  for (const [app, list] of Object.entries(plan)) {
    const row = await one(`SELECT id, data FROM entries WHERE type='application' AND slug=$1`, [app]);
    if (!row) continue;
    const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
    const ci = { ...(data.category_images || {}) };
    const ce = { ...(data.category_examples || {}) };
    for (const [key, n] of Object.entries(list)) {
      const cid = await idOf('category', cats[key]);
      if (!cid || ce[cid]?.length) continue;
      const ids = [];
      for (let i = 1; i <= n; i++) ids.push(await media(`ex-${app}-${key}-${i}`, `${label[key]}, ${app.replace(/-/g, ' ')}`));
      if (ci[cid]) ids.push(ci[cid]); else ci[cid] = ids[0];
      ce[cid] = ids;
    }
    await q(`UPDATE entries SET data = json_set(json_set(data, '$.category_images', json($2)), '$.category_examples', json($3)), updated_at=NOW() WHERE id=$1`, [row.id, JSON.stringify(ci), JSON.stringify(ce)]);
  }
}

// Batch 20: homepage without "Surfaces with character", and Applications before Materials
async function batch20() {
  const row = await one(`SELECT value FROM settings WHERE key='home'`);
  if (!row) return;
  const h = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
  const sec = (h.sections || []).map((x) => (x.key === 'showcase' ? { ...x, visible: false } : x));
  const a = sec.findIndex((x) => x.key === 'materials'), b = sec.findIndex((x) => x.key === 'applications');
  if (a > -1 && b > -1) [sec[a], sec[b]] = [sec[b], sec[a]];
  h.sections = sec;
  await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='home'`, [JSON.stringify(h)]);
}

// Batch 21: many more colours for every surface, better granite and porcelain photos,
// and the weak pool and quartz staircase photos removed
async function batch21() {
  const EL = { White: 'Λευκό', Black: 'Μαύρο', Grey: 'Γκρι', Beige: 'Μπεζ', Brown: 'Καφέ', Green: 'Πράσινο', Blue: 'Μπλε', Pink: 'Ροζ', Gold: 'Χρυσό', Cream: 'Κρεμ' };
  const groups = [
    ['rak-ceramics', 'rak-ceramics', ['Porcelain slab', 'Πορσελάνινη πλάκα'], [
      ['rak-alaska-white', 'Alaska White', 'Beige'], ['rak-breccia-adige-grey', 'Breccia Adige Grey', 'Grey'], ['rak-calacatta-gold-white', 'Calacatta Gold White', 'White'],
      ['rak-calacatta-imperiale-hyper-white', 'Calacatta Imperiale', 'White'], ['rak-calacatta-verde-green', 'Calacatta Verde', 'White'], ['rak-ceppo-diseo-light-grey', 'Ceppo di Iseo', 'Grey'],
      ['rak-fantastic-green', 'Fantastic Green', 'Green'], ['rak-fior-di-bosco-anthracite', 'Fior di Bosco', 'Grey'], ['rak-flakestone-beige', 'Flake Stone Beige', 'Beige'],
      ['rak-granito-blu-ande-blue', 'Granito Blu Ande', 'Blue'], ['rak-grey-antique', 'Grey Antique', 'Grey'], ['rak-iceland-white-hyper-white', 'Iceland White', 'White'],
      ['rak-macchia-vacchia-hyper-white', 'Macchia Vecchia', 'Gold'], ['rak-nero-marquina-marble-black', 'Nero Marquina', 'Black'], ['rak-rain-marble-hyper-white', 'Rain Marble', 'White'],
      ['rak-sahara-noir-marble-black', 'Sahara Noir', 'Black'], ['rak-silver-root', 'Silver Root', 'Beige'], ['rak-spider-marble-grey', 'Spider Marble Grey', 'Blue'],
      ['rak-taj-mahal-pearl', 'Taj Mahal Pearl', 'White'], ['rak-pontino-ivory', 'Pontino Ivory', 'Cream'], ['rak-dune-wind', 'Dune Wind', 'Grey'],
    ]],
    ['quartz', 'quarella', ['Engineered quartz', 'Τεχνητός χαλαζίας'], [
      ['qz-bianco-saturno', 'Bianco Saturno', 'White'], ['qz-bianco-volturno', 'Bianco Volturno', 'White'], ['qz-bianco-marte', 'Bianco Marte', 'White'],
      ['qz-cupra', 'Cupra', 'Grey'], ['qz-plutone', 'Plutone', 'Grey'], ['qz-blanco-venere', 'Blanco Venere', 'White'], ['qz-grigio-leda', 'Grigio Leda', 'Grey'],
      ['qz-calacatta-classico', 'Calacatta Classico', 'White'], ['qz-bianchissimo', 'Bianchissimo', 'White'], ['qz-black-chill', 'Black Chill', 'Black'],
      ['qz-crema-chiara', 'Crema Chiara', 'Cream'], ['qz-gris-antracita', 'Gris Antracita', 'Grey'], ['qz-imperial-black', 'Imperial Black', 'Black'],
      ['qz-marron-torba', 'Marron Torba', 'Brown'], ['qz-amalfi-blue', 'Amalfi Blue', 'Blue'], ['qz-capri-rose', 'Capri Rose', 'Pink'],
      ['qz-ischia-green', 'Ischia Green', 'Green'], ['qz-ravello-gold', 'Ravello Gold', 'Gold'],
    ]],
    ['natural-granite', null, ['Natural granite', 'Φυσικός γρανίτης'], [
      ['gr-absolute-black', 'Absolute Black', 'Black'], ['gr-african-rainbow', 'African Rainbow', 'Cream'], ['gr-alpine-valley', 'Alpine Valley', 'White'],
      ['gr-azul-platino', 'Azul Platino', 'Grey'], ['gr-azure-mist', 'Azure Mist', 'Blue'], ['gr-bianco-antico', 'Bianco Antico', 'White'],
      ['gr-black-galaxy', 'Black Galaxy', 'Black'], ['gr-blue-pearl', 'Blue Pearl', 'Black'], ['gr-coffee-brown', 'Coffee Brown', 'Brown'],
      ['gr-colonial-white', 'Colonial White', 'Cream'], ['gr-costa-esmeralda', 'Costa Esmeralda', 'Green'], ['gr-crema-atlantico', 'Crema Atlantico', 'Beige'],
      ['gr-desert-dream', 'Desert Dream', 'Brown'], ['gr-eclipse', 'Eclipse', 'Black'], ['gr-giallo-ornamental', 'Giallo Ornamental', 'Gold'],
      ['gr-luna-pearl', 'Luna Pearl', 'Grey'], ['gr-new-venetian-gold', 'New Venetian Gold', 'Gold'], ['gr-sapphire-blue', 'Sapphire Blue', 'Blue'],
      ['gr-silver-waves', 'Silver Waves', 'Black'], ['gr-steel-grey', 'Steel Grey', 'Grey'], ['gr-typhoon-bordeaux', 'Typhoon Bordeaux', 'Gold'],
      ['gr-ubatuba', 'Ubatuba', 'Green'], ['gr-valle-nevado', 'Valle Nevado', 'White'], ['gr-white-wave', 'White Wave', 'White'],
    ]],
    ['natural-marble', 'sachanas-marble', ['Natural marble', 'Φυσικό μάρμαρο'], [
      ['mb-volakas', 'Volakas', 'White'], ['mb-vratsa', 'Vratsa', 'Beige'], ['mb-venetian-green', 'Venetian Green', 'Green'],
    ]],
    ['natural-marble', 'rekalis-marble', ['Natural marble', 'Φυσικό μάρμαρο'], [
      ['mb-ice-grey', 'Ice Grey', 'Grey'], ['mb-anthas-grey', 'Anthas Grey', 'Grey'], ['mb-aliveri', 'Aliveri', 'Grey'],
      ['mb-pirgon', 'Pirgon', 'White'], ['mb-perla', 'Perla', 'Cream'], ['mb-damasta', 'Damasta', 'Grey'],
    ]],
  ];
  const apps = await q(`SELECT id, data FROM entries WHERE type='application'`);
  const appsOf = (cat) => apps.filter((a) => ((typeof a.data === 'string' ? JSON.parse(a.data) : a.data).category_ids || []).includes(cat)).map((a) => a.id);
  for (const [catSlug, brandSlug, [men, mel], list] of groups) {
    const cat = await idOf('category', catSlug);
    if (!cat) continue;
    const brand = brandSlug ? await idOf('brand', brandSlug) : null;
    for (const [slug, name, col] of list) {
      if (await idOf('product', slug)) continue;
      const img = await media(`${slug}-swatch`, `${name} slab`);
      const data = {
        name_en: name, name_el: name, category_id: cat, brand_id: brand,
        tagline_en: '', tagline_el: '', desc_en: '', desc_el: '', features_en: [], features_el: [], specs_extra: [],
        specs: { material_en: men, material_el: mel, colour_en: col, colour_el: EL[col] || col },
        application_ids: appsOf(cat),
      };
      await q(`INSERT INTO entries (type, slug, sort_order, data, images, cover_id, published) VALUES ('product',$1,$2,$3,$4,$5,TRUE)`,
        [slug, await nextSort('product'), JSON.stringify(data), JSON.stringify([img]), img]);
    }
  }
  // photos of each surface per application
  const remove = { pools: { 'natural-marble': ['ex-pools-marble-1', 'app-pools-1'] }, staircases: { quartz: ['ex-staircases-quartz-1'] } };
  const add = {
    bathrooms: { 'natural-granite': ['ex-bathrooms-granite-2', 'ex-bathrooms-granite-3'] },
    hospitality: { 'natural-granite': ['ex-hospitality-granite-1', 'ex-hospitality-granite-2'] },
    staircases: { 'natural-granite': ['ex-staircases-granite-1', 'ex-staircases-granite-2'], porcelanato: ['ex-staircases-porcelanato-1', 'ex-staircases-porcelanato-2', 'ex-staircases-porcelanato-3'] },
  };
  for (const app of new Set([...Object.keys(remove), ...Object.keys(add)])) {
    const row = await one(`SELECT id, data FROM entries WHERE type='application' AND slug=$1`, [app]);
    if (!row) continue;
    const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
    const ci = { ...(data.category_images || {}) };
    const ce = { ...(data.category_examples || {}) };
    for (const [catSlug, names] of Object.entries(remove[app] || {})) {
      const cid = await idOf('category', catSlug);
      const gone = (await q(`SELECT id FROM media WHERE url IN (SELECT value FROM json_each($1))`, [JSON.stringify(names.map((n) => `/seed/${n}.webp`))])).map((r) => r.id);
      ce[cid] = (ce[cid] || []).filter((m) => !gone.includes(m));
      if (gone.includes(ci[cid]) || !ci[cid]) ci[cid] = ce[cid][0];
    }
    for (const [catSlug, names] of Object.entries(add[app] || {})) {
      const cid = await idOf('category', catSlug);
      const ids = [];
      for (const n of names) ids.push(await media(n, `${catSlug.replace(/-/g, ' ')}, ${app}`));
      ce[cid] = [...(ce[cid] || []), ...ids];
      if (!ci[cid]) ci[cid] = ids[0];
    }
    await q(`UPDATE entries SET data = json_set(json_set(data, '$.category_images', json($2)), '$.category_examples', json($3)), updated_at=NOW() WHERE id=$1`, [row.id, JSON.stringify(ci), JSON.stringify(ce)]);
  }
}

// Batch 22: homepage buttons say "surfaces" like the menu
async function batch22() {
  const row = await one(`SELECT value FROM settings WHERE key='home'`);
  if (!row) return;
  const h = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
  const fix = (v, map) => (Array.isArray(v) ? v.map((x) => map[x] || x) : map[v] || v);
  const map = { 'Ανακαλύψτε τα υλικά': 'Ανακαλύψτε τις επιφάνειες', 'Explore materials': 'Explore surfaces', 'Δείτε τα υλικά': 'Δείτε τις επιφάνειες' };
  for (const k of ['cta_primary_el', 'cta_primary_en', 'story_lines_el', 'story_lines_en']) h[k] = fix(h[k], map);
  await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='home'`, [JSON.stringify(h)]);
}

// Batch 23: dimensions confirmed by the client
async function batch23() {
  const F = (t, w, l) => ({ t, w, l });
  const sizes = {
    'mytop-fondovalle': [F('6', 163, 324), F('12', 163, 324), F('20', 163, 324), F('6', 120, 278)],
    'rak-ceramics': [F('12', 162, 324), F('14.5', 144, 305), F('6', 120, 278)],
    porcelanato: [F('15', 120, 240), F('18', 120, 240), F('18', 120, 320), F('15', 80, 300), F('20', 126, 180.5)],
    quartz: [F('20', 160, 320), F('20', 140, 305)],
  };
  for (const [slug, formats] of Object.entries(sizes)) {
    await q(`UPDATE entries SET data = json_set(json_set(data, '$.formats', json($2)), '$.custom_sizes', json('false')), updated_at=NOW() WHERE type='category' AND slug=$1`, [slug, JSON.stringify(formats)]);
  }
  // natural stone: every block is different, so slabs are cut to any size
  for (const slug of ['natural-marble', 'natural-granite']) {
    await q(`UPDATE entries SET data = json_set(json_set(data, '$.formats', json('[]')), '$.custom_sizes', json('true')), updated_at=NOW() WHERE type='category' AND slug=$1`, [slug]);
  }
}

// Batch 24: RAK Moon Stone size follows the confirmed 120 x 278 cm
async function batch24() {
  await q(`UPDATE entries SET data = json_set(data, '$.specs.dimensions', '120 x 278 cm, 162 x 324 cm'), updated_at=NOW() WHERE type='product' AND slug='rak-moon-stone'`);
}

// Batch 25: full texts for Privacy Policy, Cookie Policy and Terms of Use
async function batch25() {
  const row = await one(`SELECT value FROM settings WHERE key='legal'`);
  const cur = row ? (typeof row.value === 'string' ? JSON.parse(row.value) : row.value) : {};
  const value = JSON.stringify({ ...cur, ...LEGAL });
  if (row) await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='legal'`, [value]);
  else await q(`INSERT INTO settings (key, value) VALUES ('legal', $1)`, [value]);
}

// Batch 26: new second photo on the About page (green marble wall)
async function batch26() {
  const row = await one(`SELECT value FROM settings WHERE key='about'`);
  if (!row) return;
  const a = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
  const m = await one(`SELECT id FROM media WHERE url='/seed/app-wall-cladding-1.webp' ORDER BY id LIMIT 1`);
  a.image_2 = m ? m.id : await media('app-wall-cladding-1', 'Green marble wall in a living space');
  await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='about'`, [JSON.stringify(a)]);
}

// Batch 27: Surfaces leave the homepage (applications lead the way), and two companies leave the group lists
async function batch27() {
  const drop = ['M.D. Dynamic Properties Ltd', 'Coffee Magek Ltd'];
  const site = await one(`SELECT value FROM settings WHERE key='site'`);
  if (site) {
    const v = typeof site.value === 'string' ? JSON.parse(site.value) : site.value;
    v.group_companies = (v.group_companies || []).filter((c) => !drop.includes(c.name));
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='site'`, [JSON.stringify(v)]);
  }
  const about = await one(`SELECT value FROM settings WHERE key='about'`);
  if (about) {
    const a = typeof about.value === 'string' ? JSON.parse(about.value) : about.value;
    for (const k of ['founder_bio_en', 'founder_bio_el']) if (a[k]) a[k] = a[k].replace(', M.D. Dynamic Properties Ltd, Coffee Magek Ltd', '');
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='about'`, [JSON.stringify(a)]);
  }
  const home = await one(`SELECT value FROM settings WHERE key='home'`);
  if (home) {
    const h = typeof home.value === 'string' ? JSON.parse(home.value) : home.value;
    h.sections = (h.sections || []).map((x) => (x.key === 'materials' ? { ...x, visible: false } : x));
    const map = { 'Ανακαλύψτε τις επιφάνειες': 'Δείτε τις εφαρμογές', 'Explore surfaces': 'Explore applications', 'Δείτε τις επιφάνειες': 'Δείτε τις εφαρμογές' };
    for (const k of ['cta_primary_el', 'cta_primary_en']) h[k] = map[h[k]] || h[k];
    for (const k of ['story_lines_el', 'story_lines_en']) if (Array.isArray(h[k])) h[k] = h[k].map((x) => map[x] || x);
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='home'`, [JSON.stringify(h)]);
  }
}

// Batch 28: APEX Fitness Centre named in the founder text
async function batch28() {
  const about = await one(`SELECT value FROM settings WHERE key='about'`);
  if (!about) return;
  const a = typeof about.value === 'string' ? JSON.parse(about.value) : about.value;
  if (a.founder_bio_en && !a.founder_bio_en.includes('APEX')) a.founder_bio_en = a.founder_bio_en.replace(' and Cafe Route 66 Larnaca', ', Cafe Route 66 Larnaca and APEX Fitness Centre');
  if (a.founder_bio_el && !a.founder_bio_el.includes('APEX')) a.founder_bio_el = a.founder_bio_el.replace(' και Cafe Route 66 Larnaca', ', Cafe Route 66 Larnaca και APEX Fitness Centre');
  await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='about'`, [JSON.stringify(a)]);
}

// Batch 29: sharper photos and more examples per surface in every application, no duplicates,
// and on the homepage the material story makes way for a moving row of partner logos
// photos left out: weak ones, and copies of a photo already shown (same image under two names)
const SKIP29 = ['ex-pools-marble-1', 'ex-staircases-quartz-1', 'ex-bathrooms-granite-4', 'ex-bathrooms-rak-4', 'ex-bathrooms-rak-5',
  'ex-hospitality-granite-3', 'ex-hospitality-rak-4', 'ex-hospitality-rak-6', 'ex-kitchens-rak-5', 'ex-wall-cladding-rak-4', 'ex-wall-cladding-rak-6',
  'ex-kitchens-quartz-6', 'ex-countertops-islands-rak-5'];
// fb-30: photos marked X by the client on the staircases page, plus one more copy found
const SKIP30 = [...SKIP29, 'ex-staircases-granite-2', 'ex-staircases-porcelanato-1', 'ex-staircases-quartz-2', 'ex-staircases-quartz-3',
  'ex-staircases-marble-1', 'ex-staircases-marble-2', 'ex-bathrooms-granite-5'];

async function rebuildExamples(skipList) {
  const dir = new URL('../public/seed/', import.meta.url);
  const has = (n) => fs.existsSync(new URL(`${n}.webp`, dir));
  const skip = new Set(skipList);
  const keys = { mytop: 'mytop-fondovalle', rak: 'rak-ceramics', quartz: 'quartz', granite: 'natural-granite', marble: 'natural-marble', porcelanato: 'porcelanato' };
  const mediaFor = async (n, alt) => (await one(`SELECT id FROM media WHERE url=$1 ORDER BY id LIMIT 1`, [`/seed/${n}.webp`]))?.id ?? media(n, alt);
  const apps = await q(`SELECT id, slug, data FROM entries WHERE type='application'`);
  for (const a of apps) {
    const data = typeof a.data === 'string' ? JSON.parse(a.data) : a.data;
    const ci = { ...(data.category_images || {}) };
    const ce = { ...(data.category_examples || {}) };
    for (const [key, slug] of Object.entries(keys)) {
      const cid = await idOf('category', slug);
      if (!cid || !(data.category_ids || []).includes(cid)) continue;
      const names = [];
      for (let i = 1; i <= 9; i++) { const n = `ex-${a.slug}-${key}-${i}`; if (has(n) && !skip.has(n)) names.push(n); }
      if (!names.length) continue;
      const ids = [];
      for (const n of names) { const id = await mediaFor(n, `${slug.replace(/-/g, ' ')}, ${a.slug.replace(/-/g, ' ')}`); if (!ids.includes(id)) ids.push(id); }
      ce[cid] = ids;
      ci[cid] = ids[0];
    }
    await q(`UPDATE entries SET data = json_set(json_set(data, '$.category_images', json($2)), '$.category_examples', json($3)), updated_at=NOW() WHERE id=$1`, [a.id, JSON.stringify(ci), JSON.stringify(ce)]);
  }
}

async function batch29() {
  await rebuildExamples(SKIP29);
  const home = await one(`SELECT value FROM settings WHERE key='home'`);
  if (home) {
    const h = typeof home.value === 'string' ? JSON.parse(home.value) : home.value;
    const sec = (h.sections || []).filter((x) => x.key !== 'partners');
    const at = sec.findIndex((x) => x.key === 'story');
    const story = sec[at];
    if (story) story.visible = false;
    sec.splice(at >= 0 ? at + 1 : sec.length, 0, { key: 'partners', visible: true });
    h.sections = sec;
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='home'`, [JSON.stringify(h)]);
  }
}

async function batch30() {
  await rebuildExamples(SKIP30);
}

// Batch 31 (December 2026): Coffee Magek back in the group with Instagram links, Applications renamed to Projects,
// "Natural marble" on the homepage, granite and porcelanato added to pools, the News section with XENIA 2026,
// and the privacy text mentions the optional "keep me informed" box.
const ROUTE66 = 'https://www.instagram.com/caferoute66larnaca/';
const GMPROP = 'https://www.instagram.com/gm.marmiproperties/';
async function batch31() {
  const site = await one(`SELECT value FROM settings WHERE key='site'`);
  if (site) {
    const v = typeof site.value === 'string' ? JSON.parse(site.value) : site.value;
    let list = (v.group_companies || []).filter((c) => c.name !== 'Coffee Magek Ltd');
    const at = list.findIndex((c) => /route 66/i.test(c.name));
    list.splice(at >= 0 ? at : list.length, 0, { name: 'Coffee Magek Ltd', url: ROUTE66 });
    list = list.map((c) => (/route 66|magek/i.test(c.name) ? { ...c, url: ROUTE66 } : /properties|developers/i.test(c.name) ? { ...c, url: GMPROP } : c));
    v.group_companies = list;
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='site'`, [JSON.stringify(v)]);
  }
  const about = await one(`SELECT value FROM settings WHERE key='about'`);
  if (about) {
    const a = typeof about.value === 'string' ? JSON.parse(about.value) : about.value;
    if (a.founder_bio_en && !a.founder_bio_en.includes('Coffee Magek')) a.founder_bio_en = a.founder_bio_en.replace(', Cafe Route 66 Larnaca', ', Coffee Magek Ltd, Cafe Route 66 Larnaca');
    if (a.founder_bio_el && !a.founder_bio_el.includes('Coffee Magek')) a.founder_bio_el = a.founder_bio_el.replace(', Cafe Route 66 Larnaca', ', Coffee Magek Ltd, Cafe Route 66 Larnaca');
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='about'`, [JSON.stringify(a)]);
  }
  const home = await one(`SELECT value FROM settings WHERE key='home'`);
  if (home) {
    const h = typeof home.value === 'string' ? JSON.parse(home.value) : home.value;
    const map = { 'Δείτε τις εφαρμογές': 'Δείτε τα έργα', 'Explore applications': 'Explore projects', 'Πέτρα.': 'Φυσικό μάρμαρο.', 'Stone.': 'Natural marble.' };
    for (const k of ['cta_primary_el', 'cta_primary_en', 'cta_secondary_el', 'cta_secondary_en']) h[k] = map[h[k]] || h[k];
    for (const k of ['story_lines_el', 'story_lines_en', 'intro_words_el', 'intro_words_en']) if (Array.isArray(h[k])) h[k] = h[k].map((x) => map[x] || x);
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='home'`, [JSON.stringify(h)]);
  }
  const legal = await one(`SELECT value FROM settings WHERE key='legal'`);
  if (legal) {
    const l = typeof legal.value === 'string' ? JSON.parse(legal.value) : legal.value;
    const en = ' If you tick "Keep me informed about new products, prices and offers", we keep your name, email and phone to send you this news. You can ask us to stop at any time by replying to one of our emails or by contacting us.';
    const el = ' Αν επιλέξετε «Θέλω να ενημερώνομαι για νέα προϊόντα, τιμές και προσφορές», κρατάμε το όνομα, το email και το τηλέφωνό σας για να σας στέλνουμε αυτά τα νέα. Μπορείτε να μας ζητήσετε να σταματήσουμε οποιαδήποτε στιγμή, απαντώντας σε ένα email μας ή επικοινωνώντας μαζί μας.';
    if (l.privacy_en && !l.privacy_en.includes('Keep me informed')) l.privacy_en = l.privacy_en.replace('without your consent and we never sell it.', 'without your consent and we never sell it.' + en);
    if (l.privacy_el && !l.privacy_el.includes('Θέλω να ενημερώνομαι')) l.privacy_el = l.privacy_el.replace('και δεν τα πωλούμε σε τρίτους.', 'και δεν τα πωλούμε σε τρίτους.' + el);
    for (const k of ['privacy_en', 'terms_en']) if (l[k]) l[k] = l[k].replace('the application and surfaces', 'the project and surfaces').replace('colours and applications we offer', 'colours and projects we offer');
    for (const k of ['privacy_el', 'terms_el']) if (l[k]) l[k] = l[k].replace('εφαρμογή και επιφάνειες', 'έργο και επιφάνειες').replace('τα χρώματα και τις εφαρμογές', 'τα χρώματα και τα έργα');
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='legal'`, [JSON.stringify(l)]);
  }
  // pools: granite and porcelanato as well, with their installation photos
  const pools = await one(`SELECT id, data FROM entries WHERE type='application' AND slug='pools'`);
  if (pools) {
    const d = typeof pools.data === 'string' ? JSON.parse(pools.data) : pools.data;
    const ids = [...(d.category_ids || [])];
    for (const slug of ['natural-granite', 'porcelanato']) { const id = await idOf('category', slug); if (id && !ids.includes(id)) ids.push(id); }
    await q(`UPDATE entries SET data = json_set(data, '$.category_ids', json($2)), updated_at=NOW() WHERE id=$1`, [pools.id, JSON.stringify(ids)]);
  }
  await rebuildExamples(SKIP30);
  // News: XENIA 2026 in Athens
  if (!(await idOf('news', 'xenia-2026-athens'))) {
    const imgs = [];
    for (let i = 1; i <= 14; i++) imgs.push(await media(`news-xenia-2026-${i}`, 'XENIA 2026, Athens'));
    await entry('news', 'xenia-2026-athens', {
      name_el: 'XENIA 2026 | Αθήνα', name_en: 'XENIA 2026 | Athens',
      date: '2026-11-21', place_el: 'Αθήνα, Ελλάδα', place_en: 'Athens, Greece',
      excerpt_el: 'Συμμετείχαμε στην έκθεση XENIA 2026 στην Αθήνα, 21 με 23 Νοεμβρίου, παρουσιάζοντας τη συλλογή MY TOP by Fondovalle.',
      excerpt_en: 'We took part in XENIA 2026 in Athens, 21 to 23 November, presenting the MY TOP by Fondovalle collection.',
      body_el: `Με ιδιαίτερη χαρά συμμετείχαμε στην έκθεση XENIA 2026, που πραγματοποιήθηκε στην Αθήνα στις 21 με 23 Νοεμβρίου, παρουσιάζοντας τη συλλογή MY TOP by Fondovalle.

Μέσα από μια ξεχωριστή παρουσία, αναδείξαμε τις σύγχρονες επιφάνειες και τις μοναδικές δυνατότητες εφαρμογής τους σε αρχιτεκτονικά έργα, interior design και κατασκευές.

Μια εξαιρετική ευκαιρία να παρουσιάσουμε τις συλλογές μας, να ανταλλάξουμε ιδέες και να συναντήσουμε επαγγελματίες του χώρου, αρχιτέκτονες, σχεδιαστές και συνεργάτες.

Η παρουσία μας πραγματοποιήθηκε μαζί με τους πολύτιμους συνεργάτες μας:

• Marble Sachanas
• Marble Kavasilas
• Alfa Casa

Ένα μεγάλο ευχαριστώ σε όλους όσοι επισκέφθηκαν το περίπτερό μας και μοιράστηκαν μαζί μας αυτή την όμορφη εμπειρία.`,
      body_en: `We were delighted to take part in XENIA 2026, held in Athens from 21 to 23 November, where we presented the MY TOP by Fondovalle collection.

With a distinctive stand, we showed these contemporary surfaces and the many ways they can be used in architecture, interior design and construction.

It was a wonderful opportunity to present our collections, exchange ideas and meet professionals, architects, designers and partners.

We were there together with our valued partners:

• Marble Sachanas
• Marble Kavasilas
• Alfa Casa

A big thank you to everyone who visited our stand and shared this experience with us.`,
      partners: ['Marble Sachanas', 'Marble Kavasilas', 'Alfa Casa'],
      video: '/news/xenia-2026.mp4',
    }, imgs);
    // the wide photo of the stand makes the best banner; the gallery keeps its order
    await q(`UPDATE entries SET cover_id=$1 WHERE type='news' AND slug='xenia-2026-athens'`, [imgs[11]]);
  }
}

// Batch 32: one pool photo out, pools show Porcelanato, Natural Marble, then Natural Granite; "Alfa Casa" spelled with capitals
const SKIP32 = [...SKIP30, 'ex-pools-granite-2'];
async function batch32() {
  const pools = await one(`SELECT id, data FROM entries WHERE type='application' AND slug='pools'`);
  if (pools) {
    const d = typeof pools.data === 'string' ? JSON.parse(pools.data) : pools.data;
    const want = [];
    for (const slug of ['porcelanato', 'natural-marble', 'natural-granite']) { const id = await idOf('category', slug); if (id) want.push(id); }
    const ids = [...want.filter((id) => (d.category_ids || []).includes(id)), ...(d.category_ids || []).filter((id) => !want.includes(id))];
    await q(`UPDATE entries SET data = json_set(data, '$.category_ids', json($2)), updated_at=NOW() WHERE id=$1`, [pools.id, JSON.stringify(ids)]);
  }
  await rebuildExamples(SKIP32);
  const n = await one(`SELECT id, data FROM entries WHERE type='news' AND slug='xenia-2026-athens'`);
  if (n) {
    const d = typeof n.data === 'string' ? JSON.parse(n.data) : n.data;
    for (const k of ['body_el', 'body_en']) if (d[k]) d[k] = d[k].replace(/alfa casa/g, 'Alfa Casa');
    d.partners = (d.partners || []).map((p) => (p === 'alfa casa' ? 'Alfa Casa' : p));
    await q(`UPDATE entries SET data=$2, updated_at=NOW() WHERE id=$1`, [n.id, JSON.stringify(d)]);
  }
}

// Batch 33: the group companies and their Instagram links again (the live site lost the fb-31 change,
// most likely an older copy of the settings was saved from an admin page that was open before the update)
async function batch33() {
  const site = await one(`SELECT value FROM settings WHERE key='site'`);
  if (site) {
    const v = typeof site.value === 'string' ? JSON.parse(site.value) : site.value;
    let list = v.group_companies || [];
    if (!list.some((c) => /magek/i.test(c.name))) {
      const at = list.findIndex((c) => /route 66/i.test(c.name));
      list.splice(at >= 0 ? at : list.length, 0, { name: 'Coffee Magek Ltd', url: ROUTE66 });
    }
    v.group_companies = list.map((c) => (/route 66|magek/i.test(c.name) ? { ...c, url: ROUTE66 } : /properties|developers/i.test(c.name) ? { ...c, url: GMPROP } : c));
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='site'`, [JSON.stringify(v)]);
  }
  const about = await one(`SELECT value FROM settings WHERE key='about'`);
  if (about) {
    const a = typeof about.value === 'string' ? JSON.parse(about.value) : about.value;
    for (const k of ['founder_bio_en', 'founder_bio_el']) if (a[k] && !a[k].includes('Coffee Magek')) a[k] = a[k].replace(/,?\s*Cafe Route 66 Larnaca/, ', Coffee Magek Ltd, Cafe Route 66 Larnaca');
    await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='about'`, [JSON.stringify(a)]);
  }
}

// Batch 34: automatic reply in the live chat, Monday to Friday 08:00 to 16:00 (Cyprus time)
async function batch34() {
  const site = await one(`SELECT value FROM settings WHERE key='site'`);
  if (!site) return;
  const v = typeof site.value === 'string' ? JSON.parse(site.value) : site.value;
  Object.assign(v, {
    chat_days: v.chat_days || '1,2,3,4,5', chat_from: v.chat_from || '08:00', chat_to: v.chat_to || '16:00',
    chat_auto_in_el: v.chat_auto_in_el ?? 'Ευχαριστούμε για το μήνυμά σας! Ένας συνεργάτης μας θα σας απαντήσει σε λίγα λεπτά.',
    chat_auto_in_en: v.chat_auto_in_en ?? 'Thank you for your message! A member of our team will reply in a few minutes.',
    chat_auto_out_el: v.chat_auto_out_el ?? 'Ευχαριστούμε για το μήνυμά σας! Αυτή τη στιγμή είμαστε εκτός ωραρίου. Θα σας απαντήσουμε την επόμενη εργάσιμη ημέρα. Αφήστε μας το τηλέφωνο ή το email σας για να επικοινωνήσουμε μαζί σας.',
    chat_auto_out_en: v.chat_auto_out_en ?? 'Thank you for your message! We are currently closed and will reply on the next working day. Leave us your phone or email so we can get back to you.',
  });
  await q(`UPDATE settings SET value=$1, updated_at=NOW() WHERE key='site'`, [JSON.stringify(v)]);
}

const BATCHES = { 'fb-2': batch2, 'fb-3': batch3, 'fb-4': batch4, 'fb-5': batch5, 'fb-6': batch6, 'fb-7': batch7, 'fb-8': batch8, 'fb-9': batch9, 'fb-10': batch10, 'fb-11': batch11, 'fb-12': batch12, 'fb-13': batch13, 'fb-14': batch14, 'fb-15': batch15, 'fb-16': batch16, 'fb-17': batch17, 'fb-18': batch18, 'fb-19': batch19, 'fb-20': batch20, 'fb-21': batch21, 'fb-22': batch22, 'fb-23': batch23, 'fb-24': batch24, 'fb-25': batch25, 'fb-26': batch26, 'fb-27': batch27, 'fb-28': batch28, 'fb-29': batch29, 'fb-30': batch30, 'fb-31': batch31, 'fb-32': batch32, 'fb-33': batch33, 'fb-34': batch34 };

export async function applySeedBatches() {
  const row = await one(`SELECT value FROM settings WHERE key='seed'`);
  const done = row?.value?.batches || [];
  for (const [name, fn] of Object.entries(BATCHES)) {
    if (done.includes(name)) continue;
    console.log(`[seed] Applying content batch ${name}`);
    await fn();
    done.push(name);
    await q(`INSERT INTO settings (key, value) VALUES ('seed', $1) ON CONFLICT (key) DO UPDATE SET value=$1, updated_at=NOW()`, [JSON.stringify({ batches: done })]);
  }
}
