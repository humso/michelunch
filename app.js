import {
  pickSet, pendingRating, isoDate, walkFrom, placeStats, passport, STAR_NAMES,
} from './pick.js';

const KEY = 'lunch-picker:v1';
const $ = (id) => document.getElementById(id);

// ---- Storage (this browser only; Export makes a backup) ----
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
const state = { version: 1, office: null, visits: [], events: [], days: {}, ...load() };
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked: works for this visit only */ }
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

// ---- Rendering ----
function walkText(p) {
  if (p.canteen) return 'In the office';
  return `${walkFrom(p, state.office)} min walk`;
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

  if (!place) {
    $('pick-eyebrow').textContent = 'Nothing fits today';
    $('pick-name').textContent = 'Try the canteen';
    $('pick-meta').textContent = 'Every nearby place is over your limits, rated "no", or visited this week.';
    for (const id of ['pick-where', 'pick-dishes']) $(id).textContent = '';
    $('pick-stars').hidden = true;
    $('going').hidden = true;
    $('directions').hidden = true;
    $('share').hidden = true;
  } else {
    const visit = todaysVisit();
    const goingHere = visit?.placeId === place.id;
    $('pick-eyebrow').textContent = goingHere
      ? "You're going here today"
      : place.id === round[0] ? "Today's pick" : 'Alternative';
    $('pick-name').textContent = place.name;
    const stars = starNodes(place.id);
    $('pick-stars').replaceChildren(...stars);
    $('pick-stars').hidden = !stars.length;
    $('share').hidden = false;
    $('pick-meta').textContent = `${place.cuisine} · about £${place.price}`;
    $('pick-where').textContent = place.canteen
      ? 'In the office'
      : `${place.address} · ${walkText(place)} from ${officeName(state.office)}`;
    $('pick-dishes').textContent = place.dishes?.length ? place.dishes.join(', ') : '';
    $('going').hidden = false;
    $('going').textContent = goingHere ? 'Going here ✓' : 'Going here';
    $('going').setAttribute('aria-pressed', String(goingHere));
    $('going-note').hidden = !goingHere;
    $('directions').hidden = !place.mapsUrl;
    if (place.mapsUrl) $('directions').href = place.mapsUrl;
  }

  // Alternatives: the rest of this round, plus the canteen as the fallback.
  const ids = [...new Set([...round, canteen?.id].filter(Boolean))].filter((id) => id !== set.shown);
  $('alts').replaceChildren(...ids.map((id) => {
    const p = byId(id);
    const btn = document.createElement('button');
    btn.type = 'button';
    const name = Object.assign(document.createElement('span'), { className: 'name', textContent: p.canteen ? 'Canteen' : p.name });
    const sub = Object.assign(document.createElement('span'), {
      className: 'sub',
      textContent: p.canteen ? `In the office · about £${p.price}` : `${p.cuisine} · about £${p.price} · ${walkText(p)}`,
    });
    const stars = starNodes(id, { long: false });
    if (stars.length) {
      const badge = Object.assign(document.createElement('span'), { className: 'stars-inline' });
      badge.append(...stars);
      name.append(' ', badge);
    }
    btn.append(name, sub);
    btn.addEventListener('click', () => {
      set.shown = id;
      log('show-alt', { placeId: id });
      save();
      render();
      $('pick-name').focus();
    });
    const li = document.createElement('li');
    li.append(btn);
    return li;
  }));
}

function renderPassport() {
  const p = passport(data.places, state.visits);
  $('passport').textContent = p.places
    ? [plural(p.places, 'place'), plural(p.cuisines, 'cuisine'), `${p.starred} starred`, `${p.neverAgain} never‑again`].join(' · ')
    : 'Starts with your first "Going here".';
}

function render() {
  today = isoDate(new Date());
  renderOffices();
  renderRating();
  $('raining').checked = day().raining;
  renderPick();
  renderPassport();
}

function announce(msg) {
  $('status').textContent = msg;
}

// ---- Actions ----
function rate(rating) {
  const pending = pendingRating(state.visits, new Date());
  if (!pending) return;
  for (const v of state.visits) if (v.rating == null && v !== pending) v.rating = 'skipped';
  const before = placeStats(pending.placeId, state.visits);
  pending.rating = rating;
  pending.ratedAt = new Date().toISOString();
  const after = placeStats(pending.placeId, state.visits);
  log('rate', { placeId: pending.placeId, rating, stars: after.stars, review: after.review });
  save();
  announce(ratingMessage(byId(pending.placeId)?.name ?? 'That place', rating, before, after));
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

async function share() {
  const place = byId(currentSet().shown);
  if (!place) return;
  const where = place.canteen ? 'in the canteen' : `${walkText(place)} from ${officeName(state.office)}`;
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

function wire() {
  $('rate-yes').addEventListener('click', () => rate('yes'));
  $('rate-no').addEventListener('click', () => rate('no'));
  $('rate-skip').addEventListener('click', () => rate('skipped'));

  $('raining').addEventListener('change', (e) => {
    day().raining = e.target.checked;
    log('raining', { on: e.target.checked });
    save();
    render();
  });

  $('going').addEventListener('click', () => {
    const id = currentSet().shown;
    if (todaysVisit()?.placeId === id) return;
    state.visits = state.visits.filter((v) => v.date !== today);
    state.visits.push({ placeId: id, date: today, office: state.office, rating: null });
    log('going', { placeId: id });
    save();
    render();
  });

  $('undo').addEventListener('click', () => {
    const v = todaysVisit();
    state.visits = state.visits.filter((x) => x.date !== today);
    log('undo-going', { placeId: v?.placeId });
    save();
    render();
    $('going').focus();
  });

  $('another').addEventListener('click', () => {
    newRound(currentSet());
    log('another');
    save();
    render();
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

  $('share').addEventListener('click', share);

  // Add to home screen: Android/Chrome offer a prompt; iOS needs Safari's Share menu.
  let installPrompt;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    $('install').hidden = false;
  });
  $('install').addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $('install').hidden = true;
  });
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('ios-tip').hidden = standalone || !/iPhone|iPad|iPod/.test(navigator.userAgent);

  // A phone tab left open overnight should show the new day's pick.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isoDate(new Date()) !== today) render();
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
  render();
  $('loading').hidden = true;
  $('app').hidden = false;
}

start();

// Offline support: the service worker caches the page and the last places list.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* still works online */ });
}
