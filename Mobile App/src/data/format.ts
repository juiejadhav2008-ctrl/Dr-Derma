const DAY = 86_400_000;

// The server sends six decimal places of seconds. Trimming to three keeps every engine happy.
export const toDate = (iso: string): Date => new Date(iso.replace(/(\.\d{3})\d+/, '$1'));

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

export function friendlyDate(iso: string, now = new Date()): string {
  const date = toDate(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

export const shortDate = (iso: string): string =>
  toDate(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export const timeOfDay = (iso: string): string =>
  toDate(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** For the middle of a sentence: "today at 7:00 PM". */
export const inSentence = (iso: string): string => `${friendlyDate(iso).replace(/^(Today|Yesterday)$/, (day) => day.toLowerCase())} at ${timeOfDay(iso)}`;

export const fullDate = (iso: string): string =>
  toDate(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

export const signed = (value: number): string => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0');

export const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;
