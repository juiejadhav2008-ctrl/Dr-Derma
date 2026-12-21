import { hairFindings, isDemo, levelOf, lightingAdvice, previousOf, pricesOf, productGroups, skinFindings } from '@/data/findings';
import type { LightingQuality, ScanSummary } from '@/data/types';

describe('levels', () => {
  it.each([
    [0, 'Clear'],
    [0.149, 'Clear'],
    [0.15, 'Mild'],
    [0.449, 'Mild'],
    [0.45, 'Moderate'],
    [0.749, 'Moderate'],
    [0.75, 'Severe'],
    [1, 'Severe'],
  ])('%f is %s', (value, level) => expect(levelOf(value)).toBe(level));
});

describe('findings', () => {
  const skin = { acne_conf: 0.2, pimples_conf: 0, blackheads_conf: 0.8, whiteheads_conf: 0, pigmentation_conf: 0.5, dark_spots_conf: 0, tanning_conf: 0, redness_conf: 0, pores_conf: 0 };
  it('lists all nine skin findings, strongest first', () => {
    const list = skinFindings(skin);
    expect(list).toHaveLength(9);
    expect(list.slice(0, 3).map((f) => f.name)).toEqual(['Blackheads', 'Pigmentation', 'Acne']);
  });
  it('lists the four hair findings and copes with missing analysis', () => {
    const one = { confidence: 0.3, severity: 'Mild' };
    expect(hairFindings({ dandruff: one, dryness: one, oily_scalp: one, receding_hairline: one })).toHaveLength(4);
    expect(hairFindings(null)).toEqual([]);
    expect(skinFindings(undefined)).toEqual([]);
  });
});

describe('demo scans', () => {
  const scan = (id: number, demo = false): ScanSummary => ({
    id,
    created_at: '2026-12-20T10:00:00+00:00',
    skin_health_score: 80,
    hair_health_score: 80,
    image_front: demo ? '/uploads/scans/mock_front_ab12.jpg?exp=1&sig=x' : `/uploads/scans/DRM-1/scan_${id}/front_ab.jpg`,
  });
  it('are recognised by their photo', () => {
    expect(isDemo(scan(1, true))).toBe(true);
    expect(isDemo(scan(1))).toBe(false);
    expect(isDemo({ image_front: null })).toBe(false);
  });
  it('are skipped when comparing real scans', () => {
    const scans = [scan(4), scan(3, true), scan(2), scan(1, true)];
    expect(previousOf(scans, scans[0]!)?.id).toBe(2);
    expect(previousOf(scans, scans[1]!)?.id).toBe(1);
    expect(previousOf(scans, scans[2]!)).toBeUndefined();
  });
});

describe('products', () => {
  it('puts rupees first', () => {
    expect(pricesOf({ name: 'a', price_inr: '₹500', price_usd: '$6' })).toEqual({ main: '₹500', other: '$6' });
    expect(pricesOf({ name: 'a', price_usd: '$6' })).toEqual({ main: '$6' });
    expect(pricesOf({ name: 'a' })).toEqual({ main: 'Price not available' });
  });
  it('reads both the tiered and the older list format', () => {
    expect(productGroups({ premium: [{ name: 'p' }], affordable: [{ name: 'a' }] }).map((g) => g.title)).toEqual(['Everyday', 'Premium']);
    expect(productGroups(['Old product'])[0]!.items).toEqual([{ name: 'Old product' }]);
    expect(productGroups({})).toEqual([]);
  });
});

describe('lighting', () => {
  const light: LightingQuality = { scope: 'facial_skin_mask', mean_brightness: 130, exposure_status: 'optimal', is_uneven_lighting: false, sharpness_laplacian_var: 90 };
  it('is good only when nothing is wrong', () => {
    expect(lightingAdvice(light)?.good).toBe(true);
    expect(lightingAdvice({ ...light, exposure_status: 'underexposed', is_uneven_lighting: true })?.messages).toHaveLength(2);
    expect(lightingAdvice({ ...light, scope: 'full_image_fallback' })?.good).toBe(false);
    expect(lightingAdvice(null)).toBeNull();
  });
});
