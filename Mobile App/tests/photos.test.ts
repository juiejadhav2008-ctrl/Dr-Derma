import { fitWithin, MAX_PHOTO_BYTES } from '@/data/photo-limits';

it('shrinks the longest side to 1280 and keeps the shape', () => {
  expect(fitWithin(3000, 4000)).toEqual({ width: 960, height: 1280 });
  expect(fitWithin(4000, 3000)).toEqual({ width: 1280, height: 960 });
});
it('leaves small photos alone', () => {
  expect(fitWithin(1280, 960)).toBeNull();
  expect(fitWithin(640, 480)).toBeNull();
});
it('never makes a side of zero', () => {
  expect(fitWithin(20000, 3)).toEqual({ width: 1280, height: 1 });
});
it('keeps five photos under the 4.5 MB limit for one request', () => {
  expect(5 * MAX_PHOTO_BYTES).toBeLessThan(4.5 * 1024 * 1024);
});
