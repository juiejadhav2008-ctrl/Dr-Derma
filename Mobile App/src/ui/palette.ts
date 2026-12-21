// Teal always means skin and lavender always means hair, in both themes.

export interface Palette {
  dark: boolean;
  background: string;
  surface: string;
  sunken: string;
  line: string;
  text: string;
  textSoft: string;
  textFaint: string;
  action: string;
  actionPressed: string;
  onAction: string;
  skin: string;
  skinTint: string;
  hair: string;
  hairTint: string;
  /** Rings, lines and dots. Checked for colour-blind separation against each other. */
  skinMark: string;
  hairMark: string;
  good: string;
  goodTint: string;
  warn: string;
  warnTint: string;
  danger: string;
  dangerTint: string;
  dangerFill: string;
  scrim: string;
}

export const light: Palette = {
  dark: false,
  background: '#f7f9fb',
  surface: '#ffffff',
  sunken: '#edf1f5',
  line: '#e1e7ee',
  text: '#0f1c2e',
  textSoft: '#46566b',
  textFaint: '#5f6e82',
  action: '#02717f',
  actionPressed: '#03636f',
  onAction: '#ffffff',
  skin: '#02717f',
  skinTint: '#e0f3f5',
  hair: '#5753d0',
  hairTint: '#ebebfd',
  skinMark: '#0294a5',
  hairMark: '#7d7bf2',
  good: '#0f7a4f',
  goodTint: '#e2f5ec',
  warn: '#96580a',
  warnTint: '#fdf0da',
  danger: '#c02a3e',
  dangerTint: '#fdeaec',
  dangerFill: '#c02a3e',
  scrim: 'rgba(8, 18, 32, 0.5)',
};

export const dark: Palette = {
  dark: true,
  background: '#0b1220',
  surface: '#141d2e',
  sunken: '#1d283b',
  line: '#27344a',
  text: '#eef3f8',
  textSoft: '#b1bfd0',
  textFaint: '#93a2b6',
  action: '#5ccbd8',
  actionPressed: '#8adde6',
  onAction: '#06262b',
  skin: '#5ccbd8',
  skinTint: '#10343c',
  hair: '#aaa8fb',
  hairTint: '#272752',
  skinMark: '#1ba6b5',
  hairMark: '#8583f0',
  good: '#62d2a0',
  goodTint: '#12352a',
  warn: '#f0bb62',
  warnTint: '#3a2c14',
  danger: '#ff8f9c',
  dangerTint: '#41202a',
  dangerFill: '#c5374a',
  scrim: 'rgba(0, 0, 0, 0.62)',
};

/** Only for the Scan button, the app icon and the splash. */
export const BRAND_GRADIENT = ['#0294a5', '#7d7bf2'] as const;
