import {
  pickSet, pendingRating, isoDate, walkFrom, placeStats, passport, STAR_NAMES,
} from './pick.js';
import { bowlFace } from './faces.js';

const $ = (id) => document.getElementById(id);

// Sets the bowl mascot's expression (only redraws, and bounces, when it changes).
function setFace(node, expression) {
  if (node.dataset.face === expression) return;
  node.innerHTML = bowlFace(expression, { steam: 'currentColor' }); // static SVG, no user data
  node.dataset.face = expression;
}

// ---- Styles: Toy is built in; the others are small theme files on top of it ----
// Chosen in the Style picker (saved), or previewed with ?theme=… (not saved).
// ?demo=1 uses separate sample data, so trying styles never touches your real log.
const STYLES = [
  ['toy', 'Toy'], ['candy', 'Candy'], ['arcade', 'Arcade'], ['bento', 'Bento'], ['player', 'Player'],
];
const params = new URLSearchParams(location.search);
function applyStyle(name) {
  const id = STYLES.some(([s]) => s === name) ? name : 'toy';
  document.documentElement.dataset.theme = id;
  let link = $('theme-css');
  if (id === 'toy') { link?.remove(); return id; }
  if (!link) {
    link = Object.assign(document.createElement('link'), { rel: 'stylesheet', id: 'theme-css' });
    document.head.append(link);
  }
  link.href = `themes/${id}.css`;
  return id;
}
const DEMO = params.has('demo');
const KEY = DEMO ? 'lunch-picker:demo' : 'lunch-picker:v1';

// ---- Storage (this browser only; Export makes a backup) ----
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
const demoVisits = () => [
  ['keu-city', '2026-11-03', 'yes'], ['keu-city', '2026-11-10', 'yes'], ['keu-city', '2026-11-12', 'yes'],
  ['keu-city', '2026-11-18', 'yes'], ['salad-project-bank', '2026-11-11', 'yes'],
  ['salad-project-bank', '2026-11-19', 'yes'], ['marugame-liverpool-st', '2026-11-13', 'yes'],
  ['wasabi-fenchurch', '2026-11-14', 'no'], ['sushidog-bishopsgate', '2026-11-20', 'yes'],
].map(([placeId, date, rating]) => ({ placeId, date, rating, office: 'old-broad' }));
const state = {
  version: 1, office: null, visits: DEMO ? demoVisits() : [], events: [], days: {}, ...load(),
};
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked: works for this visit only */ }
}
let currentStyle = applyStyle(params.get('theme') ?? state.style);

function renderStylePicker() {
  $('style-options').replaceChildren(...STYLES.map(([id, label]) => {
    const on = id === currentStyle;
    const b = Object.assign(document.createElement('button'), {
      type: 'button', className: `btn small${on ? ' primary' : ''}`, textContent: label,
    });
    b.setAttribute('aria-pressed', String(on));
    b.addEventListener('click', () => {
      currentStyle = applyStyle(id);
      state.style = id;
      save();
      renderStylePicker();
      $('style-options').querySelector('[aria-pressed="true"]').focus();
    });
    return b;
  }));
}

let data;
let today = isoDate(new Date());

const byId = (id) => data.places.find((p) => p.id === id);
const officeName = (id) => data.offices.find((o) => o.id === id)?.name ?? '';
const log = (t, extra = {}) =>
  state.events.push({ t, date: today, office: state.office, ts: new Date().toISOString(), ...extra });

function day() {
  for (const d of Object.keys(state.days)) if (d !== today) delete state.days[d];
  return (state.days[today] ||= { raining: false, sets: {} });
}
const todaysVisit = () => state.visits.find((v) => v.date === today);

// ---- Picks ----
function currentSet() {
  const d = day();
  const key = `${state.office}|${d.raining ? 'rain' : 'dry'}`;
  if (!d.sets[key]) {
    d.sets[key] = { rounds: [] };
    newRound(d.sets[key]);
  }
  return d.sets[key];
}

function newRound(set) {
  const d = day();
  const ctx = { office: state.office, today, visits: state.visits, raining: d.raining };
  const avoid = set.rounds.map((r) => r[0]);
  const seed = `${today}|${state.office}|${d.raining}|${set.rounds.length}`;
  const r = pickSet(data.places, ctx, seed, avoid);
  const ids = r.pick ? [r.pick.id, ...r.alts.map((p) => p.id)] : [];
  set.rounds.push(ids);
  set.shown = ids[0] ?? null;
  if (ids[0]) log('pick', { placeId: ids[0], alts: ids.slice(1), round: set.rounds.length });
  save();
}

// ---- Weather ----
// Open-Meteo (free, no key). Rain now or in the next hour favours short walks.
// It's shown as information only; there is nothing to set.
const WEATHER_TTL = 30 * 60 * 1000;

async function fetchRain(officeId) {
  const o = data.offices.find((x) => x.id === officeId);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${o.lat}&longitude=${o.lon}`
    + '&current=precipitation&hourly=precipitation&forecast_days=1&timezone=Europe%2FLondon';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const w = await (await fetch(url, { signal: ctrl.signal })).json();
    const hour = new Date().getHours();
    const soon = (w.hourly?.precipitation ?? []).slice(hour, hour + 2);
    const now = w.current?.precipitation ?? 0;
    return { raining: now > 0 || soon.some((mm) => mm >= 0.2), at: Date.now() };
  } finally {
    clearTimeout(timer);
  }
}

async function updateWeather({ wait = false } = {}) {
  const d = day();
  if (DEMO) { // the demo always shows the rain chip
    d.weather = { raining: true, at: Date.now() };
    d.raining = true;
    return;
  }
  if (d.weather && Date.now() - d.weather.at < WEATHER_TTL) return;
  const job = fetchRain(state.office).then((w) => {
    const dd = day();
    dd.weather = w;
    if (dd.raining !== w.raining) {
      dd.raining = w.raining;
      log('raining', { on: w.raining });
    }
    save();
    if (data) render();
  }).catch(() => { /* offline: keep the toggle as it is */ });
  if (wait) await Promise.race([job, new Promise((r) => setTimeout(r, 1500))]);
}

// The rain chip only appears when the forecast changes the picks.
function renderRain() {
  $('rain-info').hidden = !day().weather?.raining;
}

// ---- Rendering ----
function walkText(p, office = state.office) {
  if (p.canteen) return 'In the office';
  return `${walkFrom(p, office)} min walk`;
}

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const hidden = (text) => el('span', { className: 'visually-hidden', textContent: text });
const priceNode = (p) => [hidden('about '), `£${p.price}`];

// Fills the shared place details on either screen (prefix "pick" or "g").
function fillPlace(prefix, place, office) {
  const sticker = $(`${prefix}-cuisine`);
  sticker.textContent = place.canteen ? 'Canteen' : place.cuisine;
  sticker.dataset.cuisine = place.cuisine;
  $(`${prefix}-name`).textContent = place.name;
  const stars = starNodes(place.id);
  $(`${prefix}-stars`).replaceChildren(...stars);
  $(`${prefix}-stars`).hidden = !stars.length;
  $(`${prefix}-stats`).replaceChildren(
    el('li', {}, ...priceNode(place)),
    el('li', {}, place.canteen ? 'In the office' : `${walkFrom(place, office)} min walk`),
  );
  $(`${prefix}-where`).textContent = place.canteen ? '' : place.address;
  $(`${prefix}-where`).hidden = place.canteen;
  $(`${prefix}-dishes`).textContent = place.dishes?.length ? place.dishes.join(', ') : '';
}

function pop() {
  const body = $('pick-body');
  body.classList.remove('pop');
  void body.offsetWidth; // restart the animation
  body.classList.add('pop');
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Stars as text: the ★ glyphs are hidden from screen readers, which hear "2 stars" instead.
function starNodes(placeId, { long = true } = {}) {
  const st = placeStats(placeId, state.visits);
  if (!st.stars && !st.review) return [];
  const nodes = [];
  if (st.stars) {
    nodes.push(
      Object.assign(document.createElement('span'), { className: 'glyph', textContent: '★'.repeat(st.stars), ariaHidden: 'true' }),
      Object.assign(document.createElement('span'), { className: 'visually-hidden', textContent: plural(st.stars, 'star') }),
    );
    if (long) nodes.push(` ${STAR_NAMES[st.stars]}`);
  }
  if (st.review) nodes.push(`${st.stars ? ' · ' : ''}Under review`);
  return nodes;
}

function renderOffices() {
  const box = $('offices');
  if (box.childElementCount) {
    box.querySelectorAll('input').forEach((i) => { i.checked = i.value === state.office; });
    return;
  }
  for (const o of data.offices) {
    const id = `office-${o.id}`;
    const input = Object.assign(document.createElement('input'), {
      type: 'radio', name: 'office', id, value: o.id, checked: o.id === state.office,
    });
    const label = Object.assign(document.createElement('label'), { htmlFor: id, textContent: o.name });
    input.addEventListener('change', () => {
      state.office = o.id;
      log('office');
      save();
      render();
    });
    box.append(input, label);
  }
}

function renderRating() {
  const pending = pendingRating(state.visits, new Date());
  const place = pending && byId(pending.placeId);
  $('rate').hidden = !place;
  if (!place) return;
  setFace($('rate-mascot'), 'happy');
  $('rate-name').textContent = place.name;
  // A "no" only bans an unstarred place; a starred one goes Under review instead.
  $('rate-no').textContent = placeStats(place.id, state.visits).stars ? 'No, not this time' : 'No, never again';
  $('rate-when').textContent = pending.date === today
    ? 'You went today.'
    : `You went on ${new Date(`${pending.date}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}.`;
}

function renderPick() {
  const set = currentSet();
  const place = byId(set.shown);
  const round = set.rounds.at(-1) ?? [];
  const canteen = data.places.find((p) => p.canteen);

  $('pick-mascot').hidden = Boolean(place);
  if (!place) {
    setFace($('pick-mascot'), 'sad');
    $('pick-eyebrow').textContent = 'Nothing fits today';
    $('pick-name').textContent = 'Try the canteen';
    $('pick-where').hidden = false;
    $('pick-where').textContent = 'Every nearby place is over your limits, rated "no", or visited this week.';
    $('pick-cuisine').textContent = 'Canteen';
    $('pick-cuisine').dataset.cuisine = 'Canteen';
    $('pick-stats').replaceChildren();
    $('pick-dishes').textContent = '';
    $('pick-stars').hidden = true;
    $('going').hidden = true;
    $('directions').hidden = true;
    $('share').hidden = true;
  } else {
    $('pick-eyebrow').textContent = place.id === round[0] ? "Today's pick" : 'Alternative';
    fillPlace('pick', place, state.office);
    $('share').hidden = false;
    $('going').hidden = false;
    $('directions').hidden = !place.mapsUrl;
    if (place.mapsUrl) $('directions').href = place.mapsUrl;
  }

  // Alternatives: the rest of this round, plus the canteen as the fallback.
  const ids = [...new Set([...round, canteen?.id].filter(Boolean))].filter((id) => id !== set.shown);
  $('alts').replaceChildren(...ids.map((id) => {
    const p = byId(id);
    const btn = document.createElement('button');
    btn.type = 'button';
    const name = el('span', { className: 'name', textContent: p.canteen ? 'Canteen' : p.name });
    const stars = starNodes(id, { long: false });
    if (stars.length) name.append(el('span', { className: 'stars-inline' }, ...stars));
    const sub = el('span', { className: 'sub' },
      el('span', { className: 'chip-cuisine', textContent: p.canteen ? 'Canteen' : p.cuisine }),
      el('span', {}, ...priceNode(p)),
      el('span', { textContent: walkText(p) }));
    sub.firstChild.dataset.cuisine = p.cuisine;
    btn.append(name, sub);
    btn.addEventListener('click', () => {
      set.shown = id;
      log('show-alt', { placeId: id });
      save();
      render();
      pop();
      $('pick-name').focus();
    });
    const li = document.createElement('li');
    li.append(btn);
    return li;
  }));
}

function passportCounters() {
  const p = passport(data.places, state.visits);
  const stat = (n, one, many) => el('li', {}, el('b', { textContent: String(n) }), el('span', { textContent: n === 1 ? one : many }));
  return el('ul', { className: 'passport-stats' },
    stat(p.places, 'place', 'places'),
    stat(p.cuisines, 'cuisine', 'cuisines'),
    stat(p.starred, 'starred', 'starred'),
    stat(p.neverAgain, 'never again', 'never again'));
}

// Header stamp counter: places tried, opens the passport page.
function renderPassport() {
  const n = passport(data.places, state.visits).places;
  $('passport-count').textContent = String(n);
  $('passport-chip').setAttribute('aria-label', `Lunch passport, ${n} ${n === 1 ? 'place' : 'places'} tried`);
}

const shortDate = (iso) => new Date(`${iso}T12:00`)
  .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// Passport screen: every place you've been, grouped as Starred / Tried / Never again.
function renderPassportPage() {
  const empty = passport(data.places, state.visits).places === 0;
  $('pp-empty').hidden = !empty;
  $('pp-counters').hidden = empty;
  if (empty) setFace($('pp-empty-face'), 'sleepy');
  $('pp-counters').replaceChildren(passportCounters());
  const groups = { starred: [], tried: [], never: [] };
  for (const p of data.places) {
    const visits = state.visits.filter((v) => v.placeId === p.id);
    if (!visits.length || p.canteen) continue;
    const st = placeStats(p.id, visits);
    const last = visits.map((v) => v.date).sort().at(-1);
    const unrated = visits.some((v) => v.rating == null);
    groups[st.banned ? 'never' : st.stars ? 'starred' : 'tried'].push({ p, st, last, count: visits.length, unrated });
  }
  groups.starred.sort((a, b) => b.st.stars - a.st.stars || (a.last < b.last ? 1 : -1));
  groups.tried.sort((a, b) => (a.last < b.last ? 1 : -1));
  groups.never.sort((a, b) => (a.last < b.last ? 1 : -1));

  for (const [key, rows] of Object.entries(groups)) {
    const section = $(`pp-${key}`);
    section.hidden = !rows.length;
    section.querySelector('ul').replaceChildren(...rows.map(({ p, st, last, count, unrated }) => {
      const name = el('span', { className: 'name', textContent: p.name });
      const chip = el('span', { className: 'chip-cuisine', textContent: p.cuisine });
      chip.dataset.cuisine = p.cuisine;
      const sub = el('span', { className: 'sub' }, chip,
        el('span', { textContent: count === 1 ? '1 visit' : `${count} visits` }),
        el('span', { textContent: `Last ${shortDate(last)}` }));
      const row = el('li', { className: 'place-row' }, name, sub, stampFor(p, st, unrated));
      if (st.banned) {
        const undo = el('button', { type: 'button', className: 'link', textContent: 'Undo never again' });
        undo.addEventListener('click', () => unban(p));
        row.append(undo);
      }
      return row;
    }));
  }
}

// The passport stamp: your verdict on a place, like an ink stamp in a passport.
const STAMPS = {
  star: (n) => ({ cls: 'gold', glyph: '★'.repeat(n), word: ['', 'Again', 'Regular', 'Best'][n], say: `${n} ${n === 1 ? 'star' : 'stars'}, ${STAR_NAMES[n]}` }),
  good: { cls: 'green', glyph: '✓', word: 'Good', say: 'Rated good' },
  review: { cls: 'amber', glyph: '?', word: 'Review', say: 'Under review' },
  never: { cls: 'red', glyph: '✗', word: 'Never', say: 'Never again' },
  rate: { cls: 'ghost', glyph: '…', word: 'Rate me', say: 'Not rated yet' },
  tried: { cls: 'grey', glyph: '•', word: 'Tried', say: 'Tried, not rated' },
};
function stampFor(place, st, unrated) {
  const kind = st.banned ? STAMPS.never
    : st.review ? STAMPS.review
      : st.stars ? STAMPS.star(st.stars)
        : unrated ? STAMPS.rate
          : st.points > 0 ? STAMPS.good : STAMPS.tried;
  const stamp = el('span', { className: `stamp ${kind.cls}` },
    el('span', { className: 'stamp-glyph', ariaHidden: 'true', textContent: kind.glyph }),
    el('span', { className: 'stamp-word', ariaHidden: 'true', textContent: kind.word }),
    el('span', { className: 'visually-hidden', textContent: `Your verdict: ${kind.say}.` }));
  // Each place gets its own small, fixed tilt, like a real stamp.
  let h = 0;
  for (const c of place.id) h = (h * 31 + c.charCodeAt(0)) % 997;
  stamp.style.setProperty('--tilt', `${(h % 17) - 8}deg`);
  return stamp;
}

// Removes the "no" that banned a place (marks it skipped), e.g. after a mis-tap.
function unban(place) {
  const lastNo = state.visits.filter((v) => v.placeId === place.id && v.rating === 'no').at(-1);
  if (!lastNo) return;
  lastNo.rating = 'skipped';
  log('unban', { placeId: place.id });
  save();
  announce(`${place.name} can be suggested again.`);
  render();
}

function renderGoing(visit) {
  const place = byId(visit.placeId);
  fillPlace('g', place, visit.office);
  $('g-directions').hidden = !place.mapsUrl;
  if (place.mapsUrl) $('g-directions').href = place.mapsUrl;
  $('g-share').classList.toggle('primary', !place.mapsUrl);

  const rated = visit.rating === 'yes' || visit.rating === 'no';
  // The mascot reacts: happy while waiting, heart eyes for "yes", sad for "no".
  setFace($('g-mascot'), visit.rating === 'yes' ? 'love' : visit.rating === 'no' ? 'sad' : 'happy');
  $('g-rate-buttons').hidden = rated;
  $('g-rated').hidden = !rated;
  if (rated) {
    const st = placeStats(place.id, state.visits);
    $('g-rated-text').textContent = visit.rating === 'yes' ? 'You said: good.'
      : st.banned ? 'You said: not good. It won\'t be suggested again.' : 'You said: not good this time.';
  } else {
    // A "no" only bans an unstarred place; a starred one goes Under review instead.
    $('g-no').textContent = placeStats(place.id, state.visits).stars ? 'No, not this time' : 'No, never again';
  }
  // "+1 stamp" the first time a place goes in the passport.
  $('g-stamp').hidden = !rated;
  if (rated) {
    const firstVisit = state.visits.filter((v) => v.placeId === place.id).length === 1 && !place.canteen;
    $('g-stamp-text').textContent = firstVisit ? '+1 stamp!' : '';
  }
  // Before rating you can cancel the choice; after rating you just leave, keeping it.
  $('g-undo-box').hidden = rated;
  $('g-back').hidden = !rated;
}

const isRated = (v) => v?.rating === 'yes' || v?.rating === 'no';

// Picks screen after "Back to picks": a banner to reopen today's lunch.
function renderTodayBanner(visit) {
  const show = Boolean(visit && byId(visit.placeId));
  $('today-banner').hidden = !show;
  // Today's lunch is already chosen, so the picks are for browsing only.
  $('going').hidden = show || $('going').hidden;
  if (!show) return;
  $('today-name').textContent = byId(visit.placeId).name;
  $('today-rating').replaceChildren(...(visit.rating === 'yes'
    ? [el('span', { ariaHidden: 'true', textContent: '✓ ' }), 'good']
    : visit.rating === 'no' ? [el('span', { ariaHidden: 'true', textContent: '✗ ' }), 'not good'] : []));
}

let showingPassport = false;
let showingPrefs = false;
let prefsReturn = 'pick-name'; // where Back from Preferences goes

function render() {
  today = isoDate(new Date());
  const visit = todaysVisit();
  const going = Boolean(visit && byId(visit.placeId)) && !(day().browsing && isRated(visit));
  const page = showingPrefs || showingPassport;
  $('prefs-view').hidden = !showingPrefs;
  $('prefs-open').hidden = showingPrefs;
  $('passport-view').hidden = !showingPassport || showingPrefs;
  $('passport-chip').hidden = showingPassport && !showingPrefs;
  $('picks-view').hidden = going || page;
  $('going-view').hidden = !going || page;
  $('office-field').hidden = going || page;
  renderOffices();
  renderRating();
  renderPassport();
  if (showingPrefs) {
    $('rate').hidden = true;
    renderStylePicker();
    return;
  }
  if (showingPassport) {
    $('rate').hidden = true;
    renderPassportPage();
    return;
  }
  if (going) {
    renderGoing(visit);
  } else {
    renderRain();
    renderPick();
    renderTodayBanner(visit);
  }
}

// After switching screens, move focus (and the screen reader) to the new heading.
function showTop(id) {
  window.scrollTo(0, 0);
  $(id).focus();
}

function announce(msg) {
  $('status').textContent = msg;
}

// ---- Actions ----
// Top card: rates the latest unrated earlier day, and quietly skips any older ones.
function rate(rating) {
  const pending = pendingRating(state.visits, new Date());
  if (!pending) return;
  for (const v of state.visits) if (v.rating == null && v.date < pending.date) v.rating = 'skipped';
  rateVisit(pending, rating);
}

function rateVisit(visit, rating) {
  const before = placeStats(visit.placeId, state.visits);
  visit.rating = rating;
  visit.ratedAt = new Date().toISOString();
  const after = placeStats(visit.placeId, state.visits);
  log('rate', { placeId: visit.placeId, rating, visitDate: visit.date, stars: after.stars, review: after.review });
  save();
  announce(ratingMessage(byId(visit.placeId)?.name ?? 'That place', rating, before, after));
  render();
}

function ratingMessage(name, rating, before, after) {
  if (rating === 'skipped') return '';
  if (after.banned) return `Got it. ${name} won't be suggested again.`;
  if (after.stars > before.stars) {
    return `${name} earned ${after.stars === 1 ? 'its first star' : plural(after.stars, 'star')}: ${STAR_NAMES[after.stars]}.`;
  }
  if (after.stars < before.stars) {
    return `${name} lost a star. ${after.stars ? `Now ${plural(after.stars, 'star')}.` : "It's an ordinary place again."}`;
  }
  if (after.review) return `${name} is under review. One more "no" in a row and it loses a star.`;
  if (before.review) return `${name} is off review. Good.`;
  return `Noted: ${name} was good. ${after.points % 2 ? 'One more "yes" for a star.' : ''}`.trim();
}

async function share(place, office = state.office) {
  if (!place) return;
  const where = place.canteen ? 'in the canteen' : `${walkText(place, office)} from ${officeName(office)}`;
  const text = `Lunch? ${place.name} (${place.cuisine}, about £${place.price}), ${where}.`;
  const payload = place.mapsUrl ? { title: 'Lunch', text, url: place.mapsUrl } : { title: 'Lunch', text };
  log('share', { placeId: place.id });
  save();
  if (navigator.share) {
    try { await navigator.share(payload); } catch { /* cancelled */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(place.mapsUrl ? `${text} ${place.mapsUrl}` : text);
    announce('Copied. Paste it into your chat.');
  } catch {
    announce(`Copy this: ${text}`);
  }
}

// A button that only fires after being held for `ms`; letting go early cancels it.
function holdToConfirm(btn, ms, onDone) {
  const fill = btn.querySelector('.hold-fill');
  const label = btn.querySelector('.hold-label');
  const idleText = label.textContent;
  let start = 0;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    fill.style.transform = 'scaleX(0)';
    label.textContent = idleText;
  };
  const tick = (now) => {
    const progress = Math.min(1, (now - start) / ms);
    fill.style.transform = `scaleX(${progress})`;
    label.textContent = `Keep holding… ${Math.max(1, Math.ceil((ms - (now - start)) / 1000))}`;
    if (progress < 1) { frame = requestAnimationFrame(tick); return; }
    stop();
    onDone();
  };
  const begin = () => {
    if (frame) return;
    start = performance.now();
    frame = requestAnimationFrame(tick);
  };
  btn.addEventListener('pointerdown', (e) => { btn.setPointerCapture?.(e.pointerId); begin(); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) btn.addEventListener(type, stop);
  btn.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); begin(); }
  });
  btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') stop(); });
  btn.addEventListener('contextmenu', (e) => e.preventDefault()); // long-press menus on phones
}

function wire() {
  $('rate-yes').addEventListener('click', () => rate('yes'));
  $('rate-no').addEventListener('click', () => rate('no'));
  $('rate-skip').addEventListener('click', () => rate('skipped'));

  $('going').addEventListener('click', () => {
    const id = currentSet().shown;
    state.visits = state.visits.filter((v) => v.date !== today);
    state.visits.push({ placeId: id, date: today, office: state.office, rating: null });
    day().browsing = false;
    log('going', { placeId: id });
    save();
    announce('');
    render();
    showTop('g-name');
  });

  $('g-undo').addEventListener('click', () => {
    const v = todaysVisit();
    state.visits = state.visits.filter((x) => x.date !== today);
    day().browsing = false;
    log('undo-going', { placeId: v?.placeId });
    save();
    announce('');
    render();
    showTop('pick-name');
  });

  const openPassport = () => {
    showingPrefs = false;
    showingPassport = true;
    log('passport-open');
    save();
    announce('');
    render();
    showTop('pp-title');
  };
  $('passport-chip').addEventListener('click', openPassport);
  $('g-passport-link').addEventListener('click', openPassport);

  $('prefs-open').addEventListener('click', () => {
    prefsReturn = showingPassport ? 'pp-title' : !$('going-view').hidden ? 'g-name' : 'pick-name';
    showingPrefs = true;
    announce('');
    render();
    showTop('prefs-title');
  });
  $('prefs-back').addEventListener('click', () => {
    showingPrefs = false;
    announce('');
    render();
    showTop(prefsReturn);
  });

  $('passport-back').addEventListener('click', () => {
    showingPassport = false;
    announce('');
    render();
    showTop(todaysVisit() && !$('going-view').hidden ? 'g-name' : 'pick-name');
  });

  $('g-back').addEventListener('click', () => {
    day().browsing = true;
    log('back-to-picks');
    save();
    announce('');
    render();
    showTop('pick-name');
  });

  $('today-open').addEventListener('click', () => {
    day().browsing = false;
    save();
    announce('');
    render();
    showTop('g-name');
  });

  $('g-yes').addEventListener('click', () => rateVisit(todaysVisit(), 'yes'));
  $('g-no').addEventListener('click', () => rateVisit(todaysVisit(), 'no'));
  $('g-change').addEventListener('click', () => {
    const v = todaysVisit();
    v.rating = null;
    delete v.ratedAt;
    log('rate-change', { placeId: v.placeId });
    save();
    announce('');
    render();
    $('g-yes').focus();
  });
  $('g-share').addEventListener('click', () => {
    const v = todaysVisit();
    share(byId(v.placeId), v.office);
  });

  $('another').addEventListener('click', () => {
    newRound(currentSet());
    log('another');
    save();
    render();
    pop();
  });

  $('export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...state }, null, 2)],
      { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob), download: `lunch-picker-backup-${today}.json`,
    });
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $('share').addEventListener('click', () => share(byId(currentSet().shown)));

  // Reset my data: press and hold for 5 seconds (mouse, touch, or Space/Enter).
  holdToConfirm($('reset'), 5000, () => {
    state.visits = [];
    state.events = [];
    state.days = {};
    showingPassport = false; // nothing left to show there
    prefsReturn = 'pick-name';
    save();
    announce('Your lunch data was reset.');
    render();
  });

  // Add to home screen: Android/Chrome offer a prompt; iOS needs Safari's Share menu.
  let installPrompt;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  // Preferences > App always says something: an install button, the iOS tip, or a note.
  const updateAppNote = () => {
    $('installed-note').hidden = !$('install').hidden || !$('ios-tip').hidden;
    $('installed-note').textContent = standalone
      ? "You're using Lunch picker from your home screen."
      : "Your browser can add this to your home screen from its menu.";
  };
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    $('install').hidden = false;
    updateAppNote();
  });
  $('install').addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $('install').hidden = true;
    updateAppNote();
  });
  $('ios-tip').hidden = standalone || !/iPhone|iPad|iPod/.test(navigator.userAgent);
  updateAppNote();

  // A phone tab left open overnight should show the new day's pick.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (isoDate(new Date()) !== today) render();
    updateWeather();
  });
}

async function start() {
  try {
    const res = await fetch('places.json', { cache: 'no-cache' });
    data = await res.json();
  } catch {
    $('loading').textContent = "Couldn't load the places list. Check your connection and reload.";
    return;
  }
  if (!data.offices.some((o) => o.id === state.office)) {
    state.office = (data.offices.find((o) => o.default) ?? data.offices[0]).id;
  }
  $('checked').textContent = new Date(`${data.places.map((p) => p.lastChecked).sort()[0]}T12:00`)
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  wire();
  renderStylePicker();
  // Wait briefly for the forecast so today's pick doesn't change a second after opening.
  await updateWeather({ wait: true });
  render();
  $('loading').hidden = true;
  $('app').hidden = false;
}

start();

// Offline support: the service worker caches the page and the last places list.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* still works online */ });
}
