import type { HairAnalysis, LightingQuality, Product, Recommendation, ScanDetail, ScanSummary, SkinAnalysis } from './types';

export type Level = 'Clear' | 'Mild' | 'Moderate' | 'Severe';

/** Same limits as the website and backend/app/ml/labels.py */
export function levelOf(confidence: number): Level {
  if (confidence >= 0.75) return 'Severe';
  if (confidence >= 0.45) return 'Moderate';
  if (confidence >= 0.15) return 'Mild';
  return 'Clear';
}

export const LEVELS: Level[] = ['Clear', 'Mild', 'Moderate', 'Severe'];

export interface Finding {
  key: string;
  name: string;
  confidence: number;
  level: Level;
  note?: string;
}

const finding = (key: string, name: string, value: number | null | undefined, note?: string): Finding => {
  const confidence = Math.min(1, Math.max(0, value ?? 0));
  return { key, name, confidence, level: levelOf(confidence), note };
};

const strongestFirst = (a: Finding, b: Finding) => b.confidence - a.confidence;

export function skinFindings(skin: SkinAnalysis | null | undefined): Finding[] {
  if (!skin) return [];
  return [
    finding('acne', 'Acne', skin.acne_conf),
    finding('pimples', 'Pimples', skin.pimples_conf),
    finding('blackheads', 'Blackheads', skin.blackheads_conf),
    finding('whiteheads', 'Whiteheads', skin.whiteheads_conf),
    finding('pigmentation', 'Pigmentation', skin.pigmentation_conf),
    finding('dark_spots', 'Dark spots', skin.dark_spots_conf),
    finding('tanning', 'Tanning', skin.tanning_conf, 'Depends on your natural skin tone and the light. Not part of your score.'),
    finding('redness', 'Redness', skin.redness_conf),
    finding('pores', 'Open pores', skin.pores_conf),
  ].sort(strongestFirst);
}

export function hairFindings(hair: HairAnalysis | null | undefined): Finding[] {
  if (!hair) return [];
  return [
    finding('dandruff', 'Dandruff', hair.dandruff?.confidence),
    finding('dryness', 'Dryness', hair.dryness?.confidence),
    finding('oily_scalp', 'Oily scalp', hair.oily_scalp?.confidence),
    finding('receding_hairline', 'Receding hairline', hair.receding_hairline?.confidence),
  ].sort(strongestFirst);
}

export interface LightingAdvice {
  good: boolean;
  messages: string[];
}

export function lightingAdvice(light: LightingQuality | null | undefined): LightingAdvice | null {
  if (!light) return null;
  if (light.scope !== 'facial_skin_mask') {
    return { good: false, messages: ['The lighting in this photo could not be checked reliably.'] };
  }
  const messages: string[] = [];
  if (light.exposure_status === 'underexposed') messages.push('Your face looks too dark. Next time, move somewhere brighter.');
  if (light.exposure_status === 'overexposed') messages.push('The photo is too bright. Next time, avoid direct light.');
  if (light.is_uneven_lighting) messages.push('The light is uneven. Next time, face a window or lamp.');
  return messages.length ? { good: false, messages } : { good: true, messages: ['The lighting was good for this scan.'] };
}

export const lightingOf = (scan: ScanDetail): LightingQuality | null =>
  scan.lighting_quality ?? scan.multi_angle_analysis?.lighting_quality ?? null;

/** Demo scans are made by the server from a drawing, not a photo. Only their file name gives them away. */
export const isDemo = (scan: { image_front?: string | null } | { images: { front?: string | null } }): boolean => {
  const front = 'images' in scan ? scan.images.front : scan.image_front;
  return Boolean(front?.includes('/mock_front'));
};

/** The scan to compare with: the next older one of the same kind, so a demo never skews real progress. */
export function previousOf(scans: ScanSummary[], scan: ScanSummary): ScanSummary | undefined {
  const index = scans.findIndex((s) => s.id === scan.id);
  return index < 0 ? undefined : scans.slice(index + 1).find((s) => isDemo(s) === isDemo(scan));
}

export interface ProductGroup {
  title: string;
  items: Product[];
}

export function productGroups(products: Recommendation['products'] | null | undefined): ProductGroup[] {
  if (!products) return [];
  if (Array.isArray(products)) {
    const items = products.map((p) => (typeof p === 'string' ? { name: p } : p));
    return items.length ? [{ title: 'Products', items }] : [];
  }
  return [
    { title: 'Everyday', items: products.affordable ?? [] },
    { title: 'Premium', items: products.premium ?? [] },
  ].filter((group) => group.items.length > 0);
}

/** Rupees first, dollars second, or the plain price on older records. */
export function pricesOf(product: Product): { main: string; other?: string } {
  if (product.price_inr) return { main: product.price_inr, other: product.price_usd ?? undefined };
  if (product.price_usd) return { main: product.price_usd };
  return { main: product.price || 'Price not available' };
}
