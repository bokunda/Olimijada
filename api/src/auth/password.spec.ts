import { hashPassword, verifyPassword } from './password.js';

it('verifies a password and uses a different salt each time', async () => {
  const [a, b] = await Promise.all([hashPassword('secret-password'), hashPassword('secret-password')]);
  expect(a).not.toBe(b);
  expect(await verifyPassword('secret-password', a)).toBe(true);
  expect(await verifyPassword('wrong', a)).toBe(false);
});
