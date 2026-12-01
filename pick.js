// Pick logic: pure functions, no DOM, no storage. Tested in tests/pick.test.mjs.

export const LIMITS = { maxWalk: 10, maxPrice: 13, rainWalk: 5, noRepeatWorkingDays: 5 };

// v0.1 tastes are hard-coded. A Preferences screen comes later.
export const TASTES = { liked: ['Japanese', 'Vietnamese'], avoided: [] };

export function isoDate(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function parseIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// The n weekdays before `today` (not including today).
export function previousWorkingDays(today, n) {
  const out = [];
  const d = parseIso(today);
  while (out.length < n) {
    d.setDate(d.getDate() - 1);
    const w = d.getDay();
    if (w !== 0 && w !== 6) out.push(isoDate(d));
  }
  return out;
}

export function walkFrom(place, office) {
  const w = place.walk?.[office];
  return typeof w === 'number' ? w : null;
}

// ---- Stars (earned only from your own yes/no ratings) ----
// ★ at 2 "yes" visits, ★★ at 4, ★★★ at 6.
// First "no" on a starred place: Under review (keeps stars, loses its boost).
// "yes" clears the review. A second "no" in a row removes one star, and
// winning it back needs 2 more "yes". At zero stars, one "no" bans the place.
export const STAR_NAMES = ['', 'Worth going back', 'Your regular', 'The best in your area'];
const YES_PER_STAR = 2;
const MAX_STARS = 3;

export function placeStats(placeId, visits) {
  const rated = visits
    .filter((v) => v.placeId === placeId && (v.rating === 'yes' || v.rating === 'no'))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let points = 0;
  let review = false;
  let banned = false;
  for (const v of rated) {
    const stars = Math.floor(points / YES_PER_STAR);
    if (v.rating === 'yes') {
      review = false;
      points = Math.min(points + 1, MAX_STARS * YES_PER_STAR);
    } else if (stars === 0) {
      banned = true;
    } else if (!review) {
      review = true;
    } else {
      review = false;
      points = (stars - 1) * YES_PER_STAR;
    }
  }
  return {
    stars: Math.floor(points / YES_PER_STAR),
    points,
    review,
    banned,
    visits: visits.filter((v) => v.placeId === placeId).length,
  };
}

export function isNeverAgain(place, visits) {
  return placeStats(place.id, visits).banned;
}

// Passport: places and cuisines tried (canteen not counted), starred, never-again.
export function passport(places, visits) {
  const tried = new Set(visits.map((v) => v.placeId));
  const real = places.filter((p) => tried.has(p.id) && !p.canteen);
  const stats = places.map((p) => placeStats(p.id, visits));
  return {
    places: real.length,
    cuisines: new Set(real.map((p) => p.cuisine)).size,
    starred: stats.filter((s) => s.stars > 0).length,
    neverAgain: stats.filter((s) => s.banned).length,
  };
}

// Hard filters: anything that fails here is never suggested.
export function eligible(places, { office, visits = [], today }) {
  const recent = new Set(previousWorkingDays(today, LIMITS.noRepeatWorkingDays));
  return places.filter((p) => {
    const w = walkFrom(p, office);
    if (w === null || w > LIMITS.maxWalk) return false;
    if (p.price > LIMITS.maxPrice && !p.exemptFromPriceCap) return false;
    if (TASTES.avoided.includes(p.cuisine)) return false;
    if (isNeverAgain(p, visits)) return false;
    if (!p.canteen && visits.some((v) => v.placeId === p.id && recent.has(v.date))) return false;
    return true;
  });
}

// Soft preferences: a higher score means more likely to be picked.
export function score(p, { office, visits = [], raining = false }) {
  let s = 1;
  if (TASTES.liked.includes(p.cuisine)) s += p.phoFocused ? 0.5 : 2;
  const st = placeStats(p.id, visits);
  if (!st.review) s += st.points * 0.5; // "yes" visits and stars boost; Under review loses it
  if (st.visits === 0) s += 0.5;
  if (raining) {
    const close = p.canteen || walkFrom(p, office) <= LIMITS.rainWalk;
    s *= close ? 2 : 0.3;
  }
  return s;
}

function hash(str) {
  let h = 2166136261;
  for (const c of str) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Today's pick plus two alternatives. The same seedKey always gives the same result.
// `avoidIds` keeps earlier picks out of the main slot (used by "Another pick").
export function pickSet(places, ctx, seedKey, avoidIds = []) {
  const canteen = places.find((p) => p.canteen) || null;
  const pool = eligible(places, ctx)
    .filter((p) => !p.canteen || ctx.raining)
    .map((p) => ({ p, w: score(p, ctx) }));
  const rand = seededRandom(hash(seedKey));
  const draw = (list) => {
    let x = rand() * list.reduce((a, item) => a + item.w, 0);
    for (let i = 0; i < list.length; i++) {
      x -= list[i].w;
      if (x <= 0) return i;
    }
    return list.length - 1;
  };

  const out = [];
  let rest = [...pool];
  const fresh = rest.filter((item) => !avoidIds.includes(item.p.id));
  if (fresh.length) {
    const first = fresh[draw(fresh)].p;
    out.push(first);
    rest = rest.filter((item) => item.p.id !== first.id);
  }
  while (out.length < 3 && rest.length) {
    out.push(rest.splice(draw(rest), 1)[0].p);
  }
  return { pick: out[0] || null, alts: out.slice(1), canteen };
}

// The visit to ask "Was it good?" about: the latest unrated one,
// from an earlier day, or from today after 2pm.
export function pendingRating(visits, now) {
  const latest = [...visits].reverse().find((v) => v.rating == null);
  if (!latest) return null;
  if (latest.date < isoDate(now) || now.getHours() >= 14) return latest;
  return null;
}
