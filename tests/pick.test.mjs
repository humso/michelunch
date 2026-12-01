import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  eligible, score, pickSet, previousWorkingDays, pendingRating, LIMITS,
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

test('asks for a rating about earlier days, or today after 2pm', () => {
  const visits = [{ placeId: 'a', date: '2026-12-01', rating: null }];
  assert.equal(pendingRating(visits, new Date(2026, 11, 1, 12, 30)), null);
  assert.equal(pendingRating(visits, new Date(2026, 11, 1, 15, 0)).placeId, 'a');
  assert.equal(pendingRating(visits, new Date(2026, 11, 2, 9, 0)).placeId, 'a');
  assert.equal(pendingRating([{ ...visits[0], rating: 'yes' }], new Date(2026, 11, 2)), null);
});
