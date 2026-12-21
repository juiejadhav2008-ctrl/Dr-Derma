// The same limits as backend/app/schemas/user.py, checked early so mistakes show up before sending.

export const SKIN_TYPES = ['Normal', 'Oily', 'Dry', 'Combination', 'Sensitive'] as const;
export const HAIR_TYPES = ['Straight', 'Wavy', 'Curly', 'Coily'] as const;
export const GENDERS = ['Female', 'Male', 'Non-binary', 'Not specified'] as const;

const utf8Length = (text: string) => new TextEncoder().encode(text).length;

export function usernameProblem(username: string): string | null {
  const length = username.trim().length;
  if (length < 2) return 'Use at least 2 characters.';
  if (length > 50) return 'Use 50 characters or fewer.';
  return null;
}

export const emailProblem = (email: string): string | null =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? null : 'Enter a full email address, like name@example.com.';

export function passwordProblem(password: string): string | null {
  if (password.length < 6) return 'Use at least 6 characters.';
  if (utf8Length(password) > 72) return 'This password is too long.';
  return null;
}
