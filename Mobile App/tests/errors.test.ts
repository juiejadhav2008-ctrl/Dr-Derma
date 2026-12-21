import { endsSession, fallbackForStatus, messageFromBody } from '@/data/errors';

describe('messages from the server', () => {
  it('shows plain messages as they are', () => {
    expect(messageFromBody({ detail: 'Scan not found' }, 'x')).toBe('Scan not found');
  });
  it('words common replies more kindly', () => {
    expect(messageFromBody({ detail: 'Username or email already registered' }, 'x')).toMatch(/Sign in instead/);
  });
  it('names the field for invalid values', () => {
    const body = { detail: [{ loc: ['body', 'new_password'], msg: 'Value error, Password is too long (72 bytes maximum)' }] };
    expect(messageFromBody(body, 'x')).toBe('New password: Password is too long (72 bytes maximum)');
  });
  it('joins several problems', () => {
    const body = { detail: [{ loc: ['body', 'age'], msg: 'too low' }, { loc: ['body', 'email'], msg: 'not valid' }] };
    expect(messageFromBody(body, 'x')).toBe('Age: too low. Email: not valid');
  });
  it.each([null, {}, { detail: '' }, { detail: [] }, '<html>'])('uses the fallback for %p', (body) => {
    expect(messageFromBody(body, 'fallback')).toBe('fallback');
  });
  it('explains uploads that are too large and busy servers', () => {
    expect(fallbackForStatus(413)).toMatch(/too large/);
    expect(fallbackForStatus(429)).toMatch(/wait a minute/);
    expect(fallbackForStatus(503)).toMatch(/server/);
  });
});

describe('when a 401 signs the user out', () => {
  it('does so for a request that used the saved login', () => {
    expect(endsSession(401, { signedIn: true })).toBe(true);
  });
  it('does not for a wrong password at sign-in', () => {
    expect(endsSession(401, { signedIn: false })).toBe(false);
  });
  it('does not for a wrong password when deleting the account', () => {
    expect(endsSession(401, { signedIn: true, passwordCheck: true })).toBe(false);
  });
  it.each([400, 403, 404, 422, 500])('does not for status %i', (status) => {
    expect(endsSession(status, { signedIn: true })).toBe(false);
  });
});
