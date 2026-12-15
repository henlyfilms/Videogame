import { afterEach, describe, expect, it } from 'vitest';
import { defaultCosmetics, MARION_BOT_LOOKS, randomCosmetics, sanitizeCosmetics } from '../../src/mystery/characters/catalog';
import {
  ALL_PRICED_KEYS,
  applyItem,
  BUNDLES,
  bundleDiscount,
  bundleFullPrice,
  bundlePrice,
  buyBundle,
  buyItem,
  EARN,
  grandfather,
  isOwned,
  itemKey,
  matchEarnings,
  parseKey,
  priceOf,
  purchase,
  restrictToOwned,
  sanitizeOwned,
  sanitizeSeeds,
  SHOP_SLOTS,
  shopItems,
  SLOT_ITEMS,
  slotItems,
  STARTING_SEEDS,
  type Wallet,
} from '../../src/mystery/characters/shop';
import { defaultPrefs, loadPrefs, savePrefs } from '../../src/mystery/client/prefs';

describe('shop price table', () => {
  it('gives every catalog item a price or marks it free, with valid keys only', () => {
    const all = new Set<string>();
    for (const slot of SHOP_SLOTS) {
      for (const it of SLOT_ITEMS[slot]) {
        const key = itemKey(slot, it.id);
        all.add(key);
        const p = priceOf(key);
        expect(p, key).toBe(0);
        expect(isOwned([], key)).toBe(true);
        expect(parseKey(key)).toEqual({ slot, id: it.id });
      }
    }
    // Every priced key is a real catalog item.
    for (const k of ALL_PRICED_KEYS) expect(all.has(k), k).toBe(true);
    expect(parseKey('hat:nope')).toBeNull();
    expect(parseKey('nope:tophat')).toBeNull();
  });

  it('lists every cosmetic and offers every bundle for free', () => {
    expect(ALL_PRICED_KEYS).toEqual([]);
    for (const slot of SHOP_SLOTS) expect(shopItems(slot)).toEqual(slotItems(slot));
    for (const bundle of BUNDLES) {
      expect(bundle.price).toBe(0);
      expect(bundlePrice(bundle, [])).toBe(0);
      expect(bundleFullPrice(bundle)).toBe(0);
      expect(bundleDiscount(bundle)).toBe(0);
      for (const key of bundle.items) expect(isOwned([], key)).toBe(true);
    }
  });

  it('bots are not limited by ownership', () => {
    // Bot looks come straight from the catalog and still sanitize to themselves.
    for (let s = 0; s < 40; s++) {
      const c = randomCosmetics(s);
      expect(sanitizeCosmetics(c)).toEqual(c);
    }
    for (const c of Object.values(MARION_BOT_LOOKS)) expect(sanitizeCosmetics(c)).toEqual(c);
  });
});

describe('match earnings', () => {
  const stats = { tasksDone: 0, kills: 0, bodiesReported: 0, fixes: 0, correctVotes: 0, alive: false };
  it('pays a base for playing', () => {
    const e = matchEarnings({ stats, won: false, mvp: false });
    expect(e.total).toBe(EARN.played);
    expect(e.lines.map((l) => l.id)).toEqual(['played']);
  });
  it('adds tasks, kills, assists, survival, win and MVP', () => {
    const e = matchEarnings({ stats: { tasksDone: 4, kills: 2, bodiesReported: 1, fixes: 1, correctVotes: 1, alive: true }, won: true, mvp: true });
    expect(e.total).toBe(EARN.played + 4 * EARN.task + 2 * EARN.kill + 3 * EARN.assist + EARN.survived + EARN.win + EARN.mvp);
    expect(e.lines.reduce((s, l) => s + l.amount, 0)).toBe(e.total);
  });
  it('caps per-match counts and ignores junk', () => {
    const e = matchEarnings({ stats: { tasksDone: 99, kills: 50, bodiesReported: 40, fixes: NaN, correctVotes: -3, alive: false }, won: false, mvp: false });
    expect(e.total).toBe(EARN.played + EARN.taskCap * EARN.task + EARN.killCap * EARN.kill + EARN.assistCap * EARN.assist);
    expect(matchEarnings({ won: false, mvp: false }).total).toBe(EARN.played);
  });
  it('practice rounds pay nothing', () => {
    const e = matchEarnings({ stats: { ...stats, tasksDone: 5, alive: true }, won: true, mvp: true, practice: true });
    expect(e).toEqual({ lines: [], total: 0, practice: true });
  });
});

describe('purchases', () => {
  const w = (seeds: number, owned: string[] = []): Wallet => ({ seeds, owned });
  it('keeps every item and bundle available with an empty wallet', () => {
    const wallet = w(0);
    for (const slot of SHOP_SLOTS) {
      for (const item of shopItems(slot)) expect(buyItem(wallet, item.key)).toEqual({ ok: false, reason: 'owned' });
    }
    for (const bundle of BUNDLES) expect(buyBundle(wallet, bundle.id)).toEqual({ ok: false, reason: 'owned' });
    expect(purchase(wallet, ['hat:nope'], 0)).toEqual({ ok: false, reason: 'invalid' });
    expect(purchase(wallet, ['hat:halo'], -1)).toEqual({ ok: false, reason: 'invalid' });
    expect(buyBundle(wallet, 'nope')).toEqual({ ok: false, reason: 'invalid' });
    expect(wallet).toEqual({ seeds: 0, owned: [] });
  });
  it('equips items and keeps emote wheels within the limit', () => {
    const c = applyItem(defaultCosmetics(), 'hat:halo');
    expect(c.hat).toBe('halo');
    const e = applyItem(defaultCosmetics(), 'emotes:cry');
    expect(e.emotes).toContain('cry');
    expect(e.emotes.length).toBeLessThanOrEqual(8);
    expect(sanitizeCosmetics(e)).toEqual(e);
  });
  it('restricts a random look to owned items', () => {
    for (let s = 0; s < 30; s++) {
      const c = restrictToOwned(randomCosmetics(s), [], defaultCosmetics());
      expect(c).toEqual(randomCosmetics(s));
      expect(sanitizeCosmetics(c)).toEqual(c);
    }
    const kept = restrictToOwned({ ...defaultCosmetics(), hat: 'halo' }, ['hat:halo']);
    expect(kept.hat).toBe('halo');
  });
  it('grandfathers worn items and sanitizes stored lists', () => {
    const look = { ...defaultCosmetics(), hat: 'halo', emotes: ['wave', 'cry'] };
    expect(new Set(grandfather([], look))).toEqual(new Set(['hat:halo', 'emotes:cry']));
    expect(sanitizeOwned(['hat:halo', 'hat:halo', 'hat:none', 'x', 3, null])).toEqual(['hat:halo']);
    expect(sanitizeOwned('hat:halo')).toEqual([]);
    expect(sanitizeSeeds(12.9)).toBe(12);
    expect(sanitizeSeeds(-4)).toBe(0);
    expect(sanitizeSeeds('lots')).toBe(STARTING_SEEDS);
    expect(sanitizeSeeds(undefined)).toBe(STARTING_SEEDS);
  });
});

describe('prefs wallet migration', () => {
  afterEach(() => localStorage.clear());
  it('fresh prefs start with the starter Seeds and nothing priced', () => {
    localStorage.clear();
    const p = loadPrefs();
    expect(p.seeds).toBe(STARTING_SEEDS);
    expect(p.owned).toEqual([]);
  });
  it('migrates a stored object without the new fields and grandfathers what is worn', () => {
    const old = { ...defaultPrefs() } as Record<string, unknown>;
    delete old.seeds;
    delete old.owned;
    old.cosmetics = { ...defaultCosmetics(), hat: 'halo', outfit: 'cape', pet: 'drone' };
    old.name = 'Pip';
    localStorage.setItem('marion-mystery:v1', JSON.stringify(old));
    const p = loadPrefs();
    expect(p.name).toBe('Pip');
    expect(p.seeds).toBe(STARTING_SEEDS);
    expect(new Set(p.owned)).toEqual(new Set(['hat:halo', 'outfit:cape', 'pet:drone']));
    expect(p.cosmetics.hat).toBe('halo');
  });
  it('round-trips the wallet and drops junk', () => {
    const p = { ...defaultPrefs(), seeds: 321, owned: ['hat:tophat', 'pet:bee'] };
    savePrefs(p);
    const q = loadPrefs();
    expect(q.seeds).toBe(321);
    expect(q.owned).toEqual(['hat:tophat', 'pet:bee']);
    localStorage.setItem('marion-mystery:v1', JSON.stringify({ ...p, seeds: 'x', owned: [42, 'hat:fake', 'hat:halo'] }));
    const r = loadPrefs();
    expect(r.seeds).toBe(STARTING_SEEDS);
    expect(r.owned).toEqual(['hat:halo']);
  });
});
