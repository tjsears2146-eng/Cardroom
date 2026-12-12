import {
  areas,
  sports,
  tips,
  overall,
  condition,
  inspectPixels,
  guessFields,
  validateRecord,
} from './engine.js';
import { all, getCard, saveCard, deleteCard, backupBlob, restoreUnique } from './storage.js';
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const btn = (action, label, cls = 'btn', glyph = '') =>
  `<button type="button" class="${cls}" data-action="${action}">${glyph ? icon(glyph) : ''}${label}</button>`;
const iconBtn = (action, name, glyph) =>
  `<button type="button" class="iconbtn" aria-label="${name}" title="${name}" data-action="${action}">${icon(glyph)}</button>`;
const sampleURL = './media/reference.webp';
const blank = () => ({
  id: null,
  front: '',
  back: '',
  fields: {
    player: '',
    sport: '',
    year: '',
    set: '',
    team: '',
    number: '',
    location: '',
    notes: '',
  },
  scores: {},
  manual: {},
  measure: {},
  text: {},
  touched: {},
  sample: false,
});
let draft = blank(),
  side = 'front',
  records = [],
  readError = '',
  detailId = null,
  activeCard = null,
  detailSide = 'front',
  saveBusy = false;
let filter = { q: '', sport: '', grade: '', sort: 'new' };
const ocrJobs = new Map(),
  photoJobs = new Map();
const modal = $('#dialog'),
  main = $('#main');
const isArchive = () => location.hash === '#archive';
const notice = (s) => {
  const n = $('#toast');
  n.textContent = s;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => (n.textContent = ''), 4800);
};
const fail = (e) => {
  console.error(e);
  notice('That operation failed. Your existing archive is unchanged.');
};
function dialog(title, html, large = false) {
  $('#dialogTitle').textContent = title;
  $('#dialogBody').innerHTML = html;
  modal.classList.toggle('photo-dialog', large);
  if (!modal.open) modal.showModal();
}
$('#closeDialog').onclick = () => modal.close();
modal.onclick = (e) => {
  if (e.target === modal) modal.close();
};
document.querySelectorAll('[data-icon]').forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
async function refresh() {
  try {
    records = await all();
    readError = '';
  } catch {
    readError =
      'Your browser could not open the archive. Allow site storage or use another browser.';
  }
}
function render() {
  const archive = isArchive();
  for (const [id, active] of [
    ['#scanTab', !archive],
    ['#archiveTab', archive],
  ]) {
    const el = $(id);
    el.classList.toggle('active', active);
    if (active) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  }
  document.title = (archive ? 'Archive' : 'Scan desk') + ' · Cardroom';
  if (archive) renderArchive();
  else renderDesk();
}
const emptyArchive = () =>
  `<div class="empty"><span class="emptyicon">${icon('box')}</span><div><h3>Your archive is empty</h3><p>Save your first card from the scan desk.</p></div></div>`;
function tiles(list) {
  return `<div class="grid">${list.map((r) => `<button class="record" data-record="${esc(r.id)}"><span class="thumb"><img loading="lazy" src="${esc(r.thumbnail)}" alt=""></span><span class="record-body"><h3>${esc(r.player)}</h3><p>${esc([r.year, r.set, r.number ? '#' + r.number : '', r.sport].filter(Boolean).join(' · ') || 'Sports card')}</p><span class="chip">${overall(r.scores) == null ? 'Ungraded' : 'Est. ' + overall(r.scores).toFixed(1)}</span></span></button>`).join('')}</div>`;
}
function stage() {
  const img = draft[side] || (!draft.front && side === 'front' ? sampleURL : '');
  const ghost = img === sampleURL;
  return `<section class="scanner" aria-label="Scan viewer"><div class="viewer-head"><span class="label">${icon('scan')}Scan viewer</span><span class="viewtag">${side} view</span></div><div class="stage"><span aria-hidden="true" class="cross a">+</span><span aria-hidden="true" class="cross b">+</span><span aria-hidden="true" class="cross c">+</span><span aria-hidden="true" class="cross d">+</span><div class="frame"><span class="tl"></span><span class="tr"></span><span class="bl"></span><span class="br"></span>${img ? `<img class="card-img ${ghost ? 'sample' : ''}" src="${esc(img)}" alt="${ghost ? 'Illustrated sample baseball card' : esc(side) + ' scan'}">` : '<div class="no-back">Back scan<br>awaiting image</div>'}</div></div><div class="viewer-foot"><span class="frame-note"><b class="status-dot"></b>${ghost ? 'Sample card' : draft[side] ? (draft.sample ? 'Sample scan' : 'Captured image') : 'No image'}</span><div class="tools">${draft[side] ? iconBtn('rotate', 'Rotate image clockwise', 'rotate') : ''}${img ? iconBtn('zoom', 'Inspect enlarged image', 'zoom') : ''}</div></div></section>`;
}
const sideTabs = () =>
  `<div class="seg" aria-label="Card side">${['front', 'back'].map((s) => `<button data-side="${s}" aria-pressed="${side === s}">${icon(draft[s] ? 'check' : 'card')}${s === 'front' ? 'Front' : 'Back'}</button>`).join('')}</div>`;
function capture() {
  const existing = draft[side],
    capturing = photoJobs.has(side);
  return `<section class="panel"><h2 class="panel-title">${icon('camera')}Capture card</h2>${sideTabs()}<button type="button" class="drop" data-action="upload" aria-label="Choose ${side} photo"><span class="dropicon">${icon('upload')}</span><strong>${capturing ? 'Processing photo…' : existing ? 'Replace ' + side + ' image' : 'Drop your ' + side + ' image here'}</strong><small>${existing ? 'Choose another photo or drag it here' : 'JPG, PNG or WebP'}</small></button><div class="capture-actions">${btn('upload', 'Upload image', 'btn primary', 'upload')}${btn('camera', 'Use camera', 'btn', 'camera')}</div><div class="sample-row">${draft.front ? (side === 'front' && !draft.back ? btn('back', 'Add back scan', 'textbtn', 'plus') : btn('review', 'Review card', 'textbtn', 'ruler')) : btn('sample', 'Try a sample card', 'textbtn', 'flask')}</div></section>`;
}
function field(key, title, placeholder = '', wide = false) {
  const v = draft.fields[key];
  return `<label class="field ${wide ? 'wide' : ''}">${title}${key === 'sport' ? `<select data-field="sport"><option value="">Choose sport</option>${sports.map((s) => `<option ${v === s ? 'selected' : ''}>${s}</option>`).join('')}</select>` : key === 'notes' ? `<textarea data-field="notes" rows="2" maxlength="2500" placeholder="${placeholder}">${esc(v)}</textarea>` : `<input data-field="${key}" ${key === 'player' ? 'required' : ''} maxlength="${key === 'year' ? 9 : 140}" value="${esc(v)}" placeholder="${placeholder}">`}</label>`;
}
function statusText() {
  if (ocrJobs.size) return 'Reading text on this device…';
  if (draft.ocrError) return 'Text recognition was unavailable. Enter or check the details below.';
  if (Object.keys(draft.text).length)
    return Object.values(draft.text).some((t) => t.trim())
      ? 'Text read. Check suggested details before saving.'
      : 'No readable text found. Enter the card details below.';
  return '';
}
function gradeLine() {
  const g = overall(draft.scores);
  return `<span>Condition estimate</span><strong>${g == null ? 'Ungraded' : g.toFixed(1) + ' / 10'}</strong>`;
}
function criteriaRows() {
  return areas
    .map((a) => {
      const evidence = ['front', 'back']
        .flatMap((s) =>
          draft.measure[s]?.evidence[a]
            ? [s[0].toUpperCase() + s.slice(1) + ': ' + draft.measure[s].evidence[a]]
            : [],
        )
        .join(' ');
      return `<label class="criterion"><span><b>${a}</b><small>${esc(evidence || tips[a])}</small></span><select data-score="${a}" aria-label="${a} score"><option value="">Review</option>${Array.from(
        { length: 10 },
        (_, i) => 10 - i,
      )
        .map(
          (v) =>
            `<option value="${v}" ${draft.scores[a] === v ? 'selected' : ''}>${v} / 10</option>`,
        )
        .join('')}</select></label>`;
    })
    .join('');
}
function reviews() {
  return `<div class="review-layout" id="review"><section class="panel"><h2 class="panel-title">${icon('tag')}Card details</h2><p class="hint">Confirm the player and any details you want to file.</p><div id="readStatus" class="notice" ${statusText() ? '' : 'hidden'}>${esc(statusText())}</div><div class="form-grid">${field('player', 'Player or card name', 'Name on the card', true)}${field('sport', 'Sport')}${field('year', 'Year or season', 'e.g. 1996–97')}${field('set', 'Set / parallel', 'e.g. Topps Chrome')}${field('number', 'Card number', 'e.g. 138')}${field('team', 'Team', 'Team on the card')}${field('location', 'Storage location', 'e.g. Binder A, page 3')}${field('notes', 'Notes', 'Rookie card, variant, or condition notes', true)}</div><div id="ocrText"></div></section><section class="panel"><h2 class="panel-title">${icon('ruler')}Condition review</h2><p class="hint">Check each score from 1 to 10. ${Object.values(draft.measure).some((m) => !m.scores.Edges) ? 'For clearer measurements, photograph the card upright on a contrasting mat with space around all four edges.' : 'Review the suggestions and score any features the scanner could not measure.'}</p><div class="criteria">${criteriaRows()}</div><div class="gradebar" id="gradebar">${gradeLine()}</div><p class="hint sub">All four scores are needed for a grade. You can also archive a card ungraded.</p>${btn('guide', 'Grading guide', 'textbtn', 'book')}</section></div><div class="save-row">${btn('discard', 'Discard draft', 'btn soft')}${btn('save', draft.id ? 'Save changes' : 'Save to archive', 'btn dark', 'box')}</div>`;
}
function renderDesk() {
  main.innerHTML = `<div class="page-head"><div><h1>Scan desk</h1><p>Capture, grade, and archive your sports cards.</p></div>${btn('guide', 'Grading guide', 'btn soft', 'book')}</div><div class="workspace">${stage()}${capture()}</div>${draft.front ? reviews() : ''}<section class="archive-teaser"><div class="section-title"><h2>Recent cards</h2><a class="textbtn" href="#archive">${icon('layers')}View archive</a></div>${readError ? `<p role="alert">${esc(readError)}</p>` : records.length ? tiles(records.slice(0, 4)) : emptyArchive()}</section>`;
  syncOCR();
}
function syncOCR() {
  if (!$('#readStatus')) return;
  $('#readStatus').textContent = statusText();
  $('#readStatus').hidden = !statusText();
  const text = ['front', 'back']
    .filter((s) => draft.text[s]?.trim())
    .map((s) => s.toUpperCase() + '\n' + draft.text[s])
    .join('\n\n');
  $('#ocrText').innerHTML = text
    ? `<details class="ocr"><summary>Recognized text</summary><pre>${esc(text)}</pre></details>`
    : '';
  for (const el of main.querySelectorAll('[data-field]'))
    if (el !== document.activeElement && !draft.touched[el.dataset.field])
      el.value = draft.fields[el.dataset.field] || '';
}
function renderArchive() {
  main.innerHTML = `<div class="page-head archive-head"><div><h1>Archive</h1><p>Your collection, stored in this browser.</p></div><div class="btnrow archive-actions">${btn('backupMenu', 'Backups', 'btn soft', 'download')}<a class="btn dark" href="#scan">${icon('scan')}Scan desk</a></div></div><div class="filterbar"><label class="searchfield">Search cards<input id="search" type="search" value="${esc(filter.q)}" placeholder="Player, team, set, number, or binder"></label><label>Sport<select id="sportFilter"><option value="">All sports</option>${sports.map((s) => `<option ${s === filter.sport ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label>Condition<select id="gradeFilter">${[
    ['', 'All cards'],
    ['graded', 'Graded'],
    ['ungraded', 'Ungraded'],
  ]
    .map(([v, l]) => `<option value="${v}" ${v === filter.grade ? 'selected' : ''}>${l}</option>`)
    .join('')}</select></label><label>Sort by<select id="sort">${[
    ['new', 'Newest first'],
    ['name', 'Player A–Z'],
    ['grade', 'Highest grade'],
  ]
    .map(([v, l]) => `<option value="${v}" ${v === filter.sort ? 'selected' : ''}>${l}</option>`)
    .join('')}</select></label></div><div id="results"></div>`;
  renderResults();
}
function renderResults() {
  const matches = records.filter((r) => {
    const g = overall(r.scores);
    return (
      (!filter.sport || r.sport === filter.sport) &&
      (!filter.grade || (filter.grade === 'graded' ? g !== null : g === null)) &&
      filter.q
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((term) =>
          [r.player, r.team, r.sport, r.set, r.year, r.number, r.location, r.notes, '#' + r.number]
            .join(' ')
            .toLowerCase()
            .includes(term),
        )
    );
  });
  if (filter.sort === 'name') matches.sort((a, b) => a.player.localeCompare(b.player));
  if (filter.sort === 'grade')
    matches.sort((a, b) => (overall(b.scores) || 0) - (overall(a.scores) || 0));
  $('#results').innerHTML = readError
    ? `<p role="alert">${esc(readError)}</p>`
    : `<div class="result-count">${matches.length} of ${records.length} card${records.length === 1 ? '' : 's'}</div>${records.length === 0 ? emptyArchive() : matches.length ? tiles(matches) : '<div class="empty"><div><h3>No matching cards</h3><p>Try another search or clear the filters.</p></div>' + btn('resetFilter', 'Clear filters', 'btn') + '</div>'}`;
}
function detail() {
  const r = activeCard;
  if (!r) return;
  const rows = [
    ['Sport', r.sport],
    ['Team', r.team],
    ['Set', r.set],
    ['Year', r.year],
    ['Card number', r.number],
    ['Storage', r.location],
    ['Notes', r.notes],
    ['Added', new Date(r.created).toLocaleDateString()],
    ...areas.filter((a) => r.scores[a]).map((a) => [a, r.scores[a] + ' / 10']),
  ].filter(([, v]) => v);
  const g = overall(r.scores);
  dialog(
    r.player,
    `${r.back ? `<div class="seg"><button data-detail-side="front" aria-pressed="${detailSide === 'front'}">Front</button><button data-detail-side="back" aria-pressed="${detailSide === 'back'}">Back</button></div>` : ''}<div class="detail-img"><img alt="${detailSide} of ${esc(r.player)}" src="${esc(r[detailSide] || r.front)}"></div><div class="gradebar"><span>${g == null ? 'Condition' : esc(condition(g))}</span><strong>${g == null ? 'Ungraded' : 'Est. ' + g.toFixed(1)}</strong></div><dl class="detail-list">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><div class="btnrow">${btn('edit', 'Edit card', 'btn dark')}${btn('delete', 'Delete card', 'btn danger')}</div>`,
  );
}
function guide() {
  dialog(
    'Grading guide',
    `<p>Photograph both sides straight on, with all four edges visible against a plain contrasting mat. Use even light and remove the sleeve when practical.</p><h3>Photo measurements</h3><p>When the outline is clear, Cardroom checks corners for rounding, edges for interruptions, and matching print borders for centering. Foil, shadows and borderless designs can fool these measurements. Inspect the enlarged scan and adjust the scores.</p><h3>Score each feature</h3><dl class="detail-list"><dt>9–10</dt><dd>Nearly flawless to the eye</dd><dt>7–8</dt><dd>Small, localized imperfections</dd><dt>5–6</dt><dd>Visible wear, light rounding or scuffs</dd><dt>3–4</dt><dd>Obvious wear or creasing</dd><dt>1–2</dt><dd>Heavy damage, major folds or tears</dd></dl><p>Surface needs an in-hand check under angled light. Use the worse side for each feature. The estimate averages the four scores, caps the result at one point above the weakest feature, and rounds to the nearest half point.</p><p>This is Cardroom's own condition scale. Professional authentication and grading require in-person inspection.</p>`,
  );
}
function loadImage(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('Image could not be opened'));
    i.src = src;
  });
}
function canvasOf(img, max, rotate = false) {
  const w = img.naturalWidth || img.width,
    h = img.naturalHeight || img.height,
    scale = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round((rotate ? h : w) * scale));
  c.height = Math.max(1, Math.round((rotate ? w : h) * scale));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  if (rotate) {
    ctx.translate(c.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, 0, 0, c.height, c.width);
  } else ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
function updateSuggested() {
  for (const a of areas) {
    if (draft.manual[a]) continue;
    const vs = Object.values(draft.measure)
      .map((x) => x.scores[a])
      .filter(Number.isInteger);
    draft.scores[a] = vs.length ? Math.min(...vs) : null;
  }
}
async function recognize(d, which, src) {
  const job = {};
  ocrJobs.set(which, job);
  syncOCR();
  // Serialize reads to keep peak WASM memory reasonable on phones.
  const previous = recognize.tail || Promise.resolve();
  let release;
  recognize.tail = new Promise((r) => (release = r));
  await previous;
  let worker;
  try {
    if (d !== draft || ocrJobs.get(which) !== job) return;
    const root = new URL('./vendor/ocr/', import.meta.url);
    worker = await Tesseract.createWorker('eng', 1, {
      workerPath: new URL('worker.min.js', root).href,
      corePath: new URL('tesseract-core-lstm.js', root).href,
      langPath: root.href,
      workerBlobURL: false,
    });
    await worker.setParameters({ tessedit_pageseg_mode: '11' });
    const { data } = await worker.recognize(src);
    if (d !== draft || ocrJobs.get(which) !== job) return;
    d.text[which] = data.text.trim().slice(0, 12000);
    d.ocrError = false;
    const fields = guessFields([d.text.front, d.text.back].filter(Boolean).join('\n'));
    for (const [key, v] of Object.entries(fields)) if (!d.touched[key]) d.fields[key] = v;
  } catch (e) {
    if (d === draft && ocrJobs.get(which) === job) d.ocrError = true;
    console.info('Text reader unavailable', e?.message);
  } finally {
    if (worker) await worker.terminate().catch(() => {});
    if (ocrJobs.get(which) === job) ocrJobs.delete(which);
    release();
    syncOCR();
  }
}
async function processPhoto(src, which, { rotate = false, read = true } = {}) {
  const d = draft,
    ticket = {};
  photoJobs.set(which, ticket);
  try {
    const img = await loadImage(src);
    if (img.naturalWidth < 40 || img.naturalHeight < 40)
      throw new Error('Choose a larger card photo.');
    const c = canvasOf(img, 1800, rotate),
      small = canvasOf(c, 420),
      ctx = small.getContext('2d', { willReadFrequently: true });
    const measure = inspectPixels(
      ctx.getImageData(0, 0, small.width, small.height).data,
      small.width,
      small.height,
    );
    if (d !== draft || photoJobs.get(which) !== ticket) return;
    if (d.sample && read && !rotate && which === 'front') {
      Object.assign(d, blank());
      ocrJobs.clear();
    }
    d[which] = c.toDataURL('image/jpeg', 0.91);
    d.measure[which] = measure;
    delete d.text[which];
    for (const key of Object.keys(d.fields)) if (!d.touched[key] && !d.id) d.fields[key] = '';
    const suggestions = guessFields(Object.values(d.text).join('\n'));
    for (const [key, value] of Object.entries(suggestions))
      if (!d.touched[key]) d.fields[key] = value;
    updateSuggested();
    if (read) void recognize(d, which, d[which]);
  } finally {
    if (photoJobs.get(which) === ticket) photoJobs.delete(which);
    if (d === draft) render();
  }
}
async function selectFile(file) {
  if (!file) return;
  if (file.size > 45 * 1024 * 1024) {
    notice('Choose an image smaller than 45 MB.');
    return;
  }
  const url = URL.createObjectURL(file),
    which = side;
  try {
    await processPhoto(url, which);
    notice(
      which === 'front'
        ? 'Front captured. Add the back or review the card.'
        : 'Back captured. Review card details below.',
    );
  } catch {
    notice('Couldn’t decode that photo. Try a JPEG, PNG or WebP image.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
function resetDraft() {
  draft = blank();
  ocrJobs.clear();
  photoJobs.clear();
  side = 'front';
}
async function sample() {
  if (draft.front) return;
  resetDraft();
  draft.sample = true;
  draft.fields = {
    ...draft.fields,
    player: 'Ray Mercer',
    sport: 'Baseball',
    set: 'Cardroom Sample Series',
    number: '01',
    notes: 'Fictional demonstration card.',
  };
  for (const k of ['player', 'sport', 'set', 'number', 'notes']) draft.touched[k] = true;
  await processPhoto('./media/sample-mat.jpg', 'front', { read: false });
  notice('Sample loaded. Fill in the scores marked Review.');
  $('#review')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function discardPrompt(next) {
  dialog(
    'Discard this draft?',
    `<p>The unsaved scans and edits will be removed from the scan desk.</p><div class="btnrow sub">${btn('cancel', 'Keep draft', 'btn')}${btn(next, 'Discard draft', 'btn danger')}</div>`,
  );
}
function editRecord() {
  const r = activeCard;
  if (!r) return;
  resetDraft();
  draft.id = r.id;
  draft.front = r.front;
  draft.back = r.back || '';
  draft.created = r.created;
  for (const key of Object.keys(draft.fields)) {
    draft.fields[key] = r[key] || '';
    draft.touched[key] = true;
  }
  draft.scores = { ...r.scores };
  for (const a of areas) draft.manual[a] = !!r.scores[a];
  draft.text = { front: r.scanText || '' };
  modal.close();
  location.hash = '#scan';
  render();
  window.scrollTo(0, 0);
}
async function thumbnail(src) {
  return canvasOf(await loadImage(src), 275).toDataURL('image/jpeg', 0.78);
}
async function save() {
  if (saveBusy) return;
  const name = draft.fields.player.trim();
  if (!name) {
    const el = $('[data-field=player]');
    el?.focus();
    el?.reportValidity();
    notice('Enter the player or card name before saving.');
    return;
  }
  if (!draft.front || photoJobs.size) {
    notice('Wait for the photo to finish processing.');
    return;
  }
  const r = {
    ...draft.fields,
    player: name,
    id: draft.id || crypto.randomUUID(),
    created: draft.created || new Date().toISOString(),
    front: draft.front,
    back: draft.back,
    scores: { ...draft.scores },
    scanText: [draft.text.front, draft.text.back].filter(Boolean).join('\n\n'),
  };
  saveBusy = true;
  try {
    await saveCard(r, await thumbnail(r.front));
    resetDraft();
    await refresh();
    filter = { q: '', sport: '', grade: '', sort: 'new' };
    location.hash = '#archive';
    render();
    window.scrollTo(0, 0);
    notice('Card saved to your archive.');
  } catch {
    notice(
      'Couldn’t save the card. Check browser storage space and try again. Your draft is still here.',
    );
  } finally {
    saveBusy = false;
  }
}
async function downloadBackup() {
  await refresh();
  if (readError) {
    notice(readError);
    return;
  }
  const blob = await backupBlob(),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = 'cardroom-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  modal.close();
  notice('Backup download started.');
}
async function importBackup(file) {
  if (!file) return;
  try {
    const o = JSON.parse(await file.text());
    if (
      o.format !== 'cardroom-backup' ||
      o.version !== 1 ||
      !Array.isArray(o.cards) ||
      !o.cards.every(validateRecord) ||
      new Set(o.cards.map((r) => r.id)).size !== o.cards.length
    )
      throw new Error('Invalid backup');
    const thumbs = new Map();
    for (const card of o.cards) {
      thumbs.set(card.id, await thumbnail(card.front));
      if (card.back) await loadImage(card.back);
    }
    const added = await restoreUnique(o.cards, thumbs);
    await refresh();
    modal.close();
    render();
    notice(added + ' card' + (added === 1 ? '' : 's') + ' restored. Existing records were kept.');
  } catch {
    notice('Couldn’t restore that backup. Check the JSON file and available storage.');
  }
}
const act = {
  guide,
  upload: () => $('#upload').click(),
  camera: () => $('#camera').click(),
  sample,
  back: () => {
    side = 'back';
    renderDesk();
  },
  review: () => $('#review')?.scrollIntoView({ behavior: 'smooth' }),
  zoom: () =>
    dialog(
      'Inspect ' + side + ' image',
      `<div class="photo-scroll"><img src="${esc(draft[side] || sampleURL)}" alt="${side} scan"></div><div class="sub">${btn('magnify', 'Toggle magnification', 'btn', 'zoom')}</div>`,
      true,
    ),
  magnify: () => $('.photo-scroll')?.classList.toggle('zoom'),
  rotate: () => processPhoto(draft[side], side, { rotate: true }),
  save,
  discard: () => discardPrompt('confirmDiscard'),
  confirmDiscard: () => {
    resetDraft();
    modal.close();
    render();
  },
  cancel: () => modal.close(),
  edit: () => (draft.front ? discardPrompt('confirmEdit') : editRecord()),
  confirmEdit: editRecord,
  delete: () =>
    dialog(
      'Delete this card?',
      `<p>Remove <b>${esc(records.find((r) => r.id === detailId)?.player)}</b> and its scans from this archive?</p><div class="btnrow sub">${btn('cancel', 'Keep card', 'btn')}${btn('confirmDelete', 'Delete card', 'btn danger')}</div>`,
    ),
  confirmDelete: async () => {
    await deleteCard(detailId);
    if (draft.id === detailId) resetDraft();
    activeCard = null;
    await refresh();
    modal.close();
    render();
    notice('Card removed.');
  },
  backupMenu: () =>
    dialog(
      'Archive backups',
      `<p>Your cards and photos stay in this browser. Download a full backup to keep a copy or move your collection to another device. Restoring adds missing cards and preserves existing entries.</p><div class="btnrow sub wrap">${btn('export', 'Download backup', 'btn dark', 'download')}${btn('import', 'Restore backup', 'btn', 'upload')}</div>`,
    ),
  export: downloadBackup,
  import: () => $('#restore').click(),
  resetFilter: () => {
    filter = { q: '', sport: '', grade: '', sort: 'new' };
    renderArchive();
  },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('button');
  if (!el) return;
  if (el.dataset.side) {
    const target = el.dataset.side;
    if (target === 'back' && !draft.front) {
      notice('Capture the front first, then add the back.');
      return;
    }
    side = target;
    renderDesk();
    return;
  }
  if (el.dataset.detailSide) {
    detailSide = el.dataset.detailSide;
    detail();
    return;
  }
  if (el.dataset.record) {
    const id = el.dataset.record;
    detailId = id;
    getCard(id)
      .then((r) => {
        if (id !== detailId) return;
        if (!r) {
          notice('This card has already been removed.');
          return;
        }
        activeCard = r;
        detailSide = 'front';
        detail();
      })
      .catch(fail);
    return;
  }
  if (el.dataset.action && act[el.dataset.action])
    Promise.resolve()
      .then(() => act[el.dataset.action]())
      .catch(fail);
});
main.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.field) {
    draft.fields[el.dataset.field] = el.value;
    draft.touched[el.dataset.field] = true;
  }
  if (el.id === 'search') {
    filter.q = el.value;
    renderResults();
  }
});
main.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.field) {
    draft.fields[el.dataset.field] = el.value;
    draft.touched[el.dataset.field] = true;
  }
  if (el.dataset.score) {
    draft.scores[el.dataset.score] = el.value ? Number(el.value) : null;
    draft.manual[el.dataset.score] = true;
    $('#gradebar').innerHTML = gradeLine();
  }
  const k = { sportFilter: 'sport', gradeFilter: 'grade', sort: 'sort' }[el.id];
  if (k) {
    filter[k] = el.value;
    renderResults();
  }
});
main.addEventListener('dragover', (e) => {
  const target = e.target.closest('.drop');
  if (target) {
    e.preventDefault();
    target.classList.add('over');
  }
});
main.addEventListener('dragleave', (e) => e.target.closest('.drop')?.classList.remove('over'));
main.addEventListener('drop', (e) => {
  const target = e.target.closest('.drop');
  if (target) {
    e.preventDefault();
    target.classList.remove('over');
    void selectFile(e.dataTransfer.files[0]);
  }
});
for (const id of ['upload', 'camera', 'restore'])
  $('#' + id).onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (id === 'restore') void importBackup(f);
    else void selectFile(f);
  };
window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});
window.addEventListener('pageshow', async () => {
  await refresh();
  if (isArchive()) renderArchive();
});
await refresh();
render();
