import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  eligible, score, pickSet, previousWorkingDays, pendingRating, LIMITS, placeStats, passport,
} from '../pick.js';

const data = JSON.parse(readFileSync(new URL('../places.json', import.meta.url)));
const OB = 'old-broad';
const mk = (id, over = {}) => ({
  id, name: id, cuisine: 'Salad', price: 10, walk: { [OB]: 5 }, ...over,
});
const today = '2026-12-01'; // a Tuesday

test('previous working days skip the weekend', () => {
  assert.deepEqual(previousWorkingDays(today, 5),
    ['2026-11-30', '2026-11-27', '2026-11-26', '2026-11-25', '2026-11-24']);
});

test('filters out walks over 10 min and places with no walk time for the office', () => {
  const places = [mk('ok'), mk('far', { walk: { [OB]: 11 } }), mk('none', { walk: { [OB]: null } })];
  assert.deepEqual(eligible(places, { office: OB, today }).map((p) => p.id), ['ok']);
});

test('filters out places over the price cap, except the canteen', () => {
  const places = [
    mk('cheap'), mk('pricey', { price: 14 }),
    mk('canteen', { price: 14, canteen: true, exemptFromPriceCap: true, walk: { [OB]: 0 } }),
  ];
  assert.deepEqual(eligible(places, { office: OB, today }).map((p) => p.id), ['cheap', 'canteen']);
});

test('a "no" place is never suggested again', () => {
  const visits = [{ placeId: 'bad', date: '2026-10-01', rating: 'no' }];
  const out = eligible([mk('good'), mk('bad')], { office: OB, today, visits });
  assert.deepEqual(out.map((p) => p.id), ['good']);
});

test('skips places visited in the last 5 working days, but not the canteen', () => {
  const visits = [
    { placeId: 'recent', date: '2026-11-24', rating: 'yes' },
    { placeId: 'older', date: '2026-11-21', rating: 'yes' },
    { placeId: 'canteen', date: '2026-11-30', rating: 'yes' },
  ];
  const places = [mk('recent'), mk('older'), mk('canteen', { canteen: true, walk: { [OB]: 0 } })];
  const out = eligible(places, { office: OB, today, visits }).map((p) => p.id);
  assert.deepEqual(out, ['older', 'canteen']);
});

test('liked cuisines score higher, phở-focused places lower', () => {
  const ctx = { office: OB };
  const salad = score(mk('s'), ctx);
  const viet = score(mk('v', { cuisine: 'Vietnamese' }), ctx);
  const pho = score(mk('p', { cuisine: 'Vietnamese', phoFocused: true }), ctx);
  assert.ok(viet > pho && pho > salad);
});

test('rain favours short walks', () => {
  const ctx = { office: OB, raining: true };
  assert.ok(score(mk('near', { walk: { [OB]: 3 } }), ctx) > score(mk('far', { walk: { [OB]: 9 } }), ctx));
});

test('same seed gives the same pick; picks are distinct', () => {
  const ctx = { office: OB, today, visits: [] };
  const a = pickSet(data.places, ctx, 'x');
  const b = pickSet(data.places, ctx, 'x');
  assert.equal(a.pick.id, b.pick.id);
  const ids = [a.pick, ...a.alts].map((p) => p.id);
  assert.equal(new Set(ids).size, 3);
  assert.ok(!ids.includes('canteen'), 'canteen stays in the fallback slot when dry');
});

test('"Another pick" avoids earlier main picks', () => {
  const ctx = { office: OB, today, visits: [] };
  const first = pickSet(data.places, ctx, 'k').pick.id;
  for (let i = 0; i < 20; i++) {
    assert.notEqual(pickSet(data.places, ctx, `k${i}`, [first]).pick.id, first);
  }
});

test('every pick from real data respects the limits for each office', () => {
  for (const office of data.offices.map((o) => o.id)) {
    for (let i = 0; i < 50; i++) {
      for (const raining of [false, true]) {
        const s = pickSet(data.places, { office, today, visits: [], raining }, `${office}${i}`);
        for (const p of [s.pick, ...s.alts]) {
          assert.ok(p.walk[office] <= LIMITS.maxWalk, `${p.id} walk from ${office}`);
          assert.ok(p.price <= LIMITS.maxPrice || p.exemptFromPriceCap, `${p.id} price`);
        }
      }
    }
  }
});

const rate = (...ratings) => ratings.map((rating, i) => ({
  placeId: 'k', date: `2026-10-${String(i + 1).padStart(2, '0')}`, rating,
}));
const stats = (...r) => placeStats('k', rate(...r));

test('stars: ★ at 2 yes, ★★ at 4, ★★★ at 6, capped at 3', () => {
  assert.equal(stats('yes').stars, 0);
  assert.equal(stats('yes', 'yes').stars, 1);
  assert.equal(stats(...Array(4).fill('yes')).stars, 2);
  assert.equal(stats(...Array(9).fill('yes')).stars, 3);
});

test('one "no" on an unstarred place bans it', () => {
  assert.equal(stats('no').banned, true);
  assert.equal(stats('yes', 'no').banned, true);
});

test('first "no" on a starred place puts it Under review; a "yes" clears it', () => {
  const r = stats('yes', 'yes', 'no');
  assert.deepEqual([r.stars, r.review, r.banned], [1, true, false]);
  const cleared = stats('yes', 'yes', 'no', 'yes');
  assert.deepEqual([cleared.stars, cleared.review], [1, false]);
});

test('two "no" in a row removes one star; winning it back needs 2 more yes', () => {
  const six = Array(6).fill('yes');
  assert.equal(stats(...six, 'no', 'no').stars, 2);
  assert.equal(stats(...six, 'no', 'no', 'yes').stars, 2);
  assert.equal(stats(...six, 'no', 'no', 'yes', 'yes').stars, 3);
});

test('the PRD example: ★★★ needs six bad visits to lose everything', () => {
  const six = Array(6).fill('yes');
  assert.equal(stats(...six, 'no', 'yes', 'no', 'no').stars, 2);
  const s = stats(...six, 'no', 'no', 'no', 'no', 'no', 'no');
  assert.deepEqual([s.stars, s.banned], [0, false]);
  assert.equal(stats(...six, ...Array(7).fill('no')).banned, true);
});

test('Under review loses the boost in the picks', () => {
  const ctx = (visits) => ({ office: OB, visits });
  const starred = score(mk('k'), ctx(rate('yes', 'yes')));
  const review = score(mk('k'), ctx(rate('yes', 'yes', 'no')));
  assert.ok(starred > review);
});

test('passport counts places, cuisines, starred and never-again (not the canteen)', () => {
  const places = [mk('a', { cuisine: 'Japanese' }), mk('b', { cuisine: 'Japanese' }), mk('c'),
    mk('canteen', { canteen: true })];
  const visits = [
    { placeId: 'a', date: '2026-10-01', rating: 'yes' }, { placeId: 'a', date: '2026-10-08', rating: 'yes' },
    { placeId: 'b', date: '2026-10-02', rating: 'no' },
    { placeId: 'canteen', date: '2026-10-03', rating: 'yes' },
  ];
  assert.deepEqual(passport(places, visits), { places: 2, cuisines: 1, starred: 1, neverAgain: 1 });
});

test('the top card only asks about earlier days (today is rated on the Going screen)', () => {
  const visits = [{ placeId: 'a', date: '2026-12-01', rating: null }];
  assert.equal(pendingRating(visits, new Date(2026, 11, 1, 12, 30)), null);
  assert.equal(pendingRating(visits, new Date(2026, 11, 1, 15, 0)), null);
  assert.equal(pendingRating(visits, new Date(2026, 11, 2, 9, 0)).placeId, 'a');
  assert.equal(pendingRating([{ ...visits[0], rating: 'yes' }], new Date(2026, 11, 2)), null);
  const both = [...visits, { placeId: 'b', date: '2026-12-02', rating: null }];
  assert.equal(pendingRating(both, new Date(2026, 11, 2, 13, 0)).placeId, 'a');
});
