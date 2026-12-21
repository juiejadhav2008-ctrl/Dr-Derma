import { friendlyDate, signed, toDate } from '@/data/format';
import { parseReply } from '@/data/rich-text';
import { emailProblem, passwordProblem, usernameProblem } from '@/data/validate';

it('reads the server’s six-decimal timestamps', () => {
  expect(toDate('2026-12-20T10:11:12.123456+00:00').toISOString()).toBe('2026-12-20T10:11:12.123Z');
  expect(toDate('2026-12-20T10:11:12+00:00').toISOString()).toBe('2026-12-20T10:11:12.000Z');
});

it('uses everyday words for recent days', () => {
  const now = new Date(2026, 11, 20, 9, 0);
  expect(friendlyDate(new Date(2026, 11, 20, 1, 0).toISOString(), now)).toBe('Today');
  expect(friendlyDate(new Date(2026, 11, 19, 23, 0).toISOString(), now)).toBe('Yesterday');
});

it('writes changes with a sign', () => {
  expect([signed(4), signed(-3), signed(0)]).toEqual(['+4', '−3', '0']);
});

const plain = (text: string) => ({ text, bold: false, italic: false });

it('reads headings, nested bullets and bold from chat replies, and drops rules', () => {
  expect(parseReply('### Acne\n\n- Use **salicylic acid** daily\n  - At night\n---\n_Note: take care_')).toEqual([
    { kind: 'heading', depth: 0, pieces: [plain('Acne')] },
    { kind: 'bullet', depth: 0, pieces: [plain('Use '), { text: 'salicylic acid', bold: true, italic: false }, plain(' daily')] },
    { kind: 'bullet', depth: 1, pieces: [plain('At night')] },
    { kind: 'text', depth: 0, pieces: [{ text: 'Note: take care', bold: false, italic: true }] },
  ]);
});

it('reads italic words, also inside bold, without showing the marks', () => {
  // The way a real reply on a phone began
  expect(parseReply('**Dandruff is caused by *Malassezia* yeast.**')[0]!.pieces).toEqual([
    { text: 'Dandruff is caused by ', bold: true, italic: false },
    { text: 'Malassezia', bold: true, italic: true },
    { text: ' yeast.', bold: true, italic: false },
  ]);
  expect(parseReply('**Use *retinol***')[0]!.pieces).toEqual([
    { text: 'Use ', bold: true, italic: false },
    { text: 'retinol', bold: true, italic: true },
  ]);
  expect(parseReply('Try _gentle_ cleansers')[0]!.pieces).toEqual([plain('Try '), { text: 'gentle', bold: false, italic: true }, plain(' cleansers')]);
});

it('leaves stars and underscores that are not marks alone', () => {
  expect(parseReply('Apply 2 * 3 times, see skin_type_guide')[0]!.pieces).toEqual([plain('Apply 2 * 3 times, see skin_type_guide')]);
  expect(parseReply('5 ** 2 is not bold')[0]!.pieces).toEqual([plain('5 ** 2 is not bold')]);
});

it('checks sign-up details the way the server does', () => {
  expect(usernameProblem('a')).not.toBeNull();
  expect(usernameProblem('  ab ')).toBeNull();
  expect(emailProblem('name@example')).not.toBeNull();
  expect(emailProblem('name@example.com')).toBeNull();
  expect(passwordProblem('12345')).not.toBeNull();
  expect(passwordProblem('पासवर्ड'.repeat(4))).toBe('This password is too long.');
  expect(passwordProblem('secret1')).toBeNull();
});
