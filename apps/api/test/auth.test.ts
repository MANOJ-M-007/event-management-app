import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb } from './helpers/db.js';
import { TEST_PASSWORD, app, createUser, loginAs } from './helpers/factories.js';

beforeEach(resetDb);

const validSignup = {
  name: 'New Person',
  email: 'New.Person@Example.com',
  password: 'longenough1',
  role: 'ATTENDEE',
};

describe('POST /api/auth/signup', () => {
  it('creates the account, normalises the email, sets an httpOnly cookie and hides the hash', async () => {
    const res = await request(app).post('/api/auth/signup').send(validSignup);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'new.person@example.com', role: 'ATTENDEE' });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/token=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it('rejects a duplicate email with 409 EMAIL_TAKEN (case-insensitive)', async () => {
    await request(app).post('/api/auth/signup').send(validSignup);
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...validSignup, email: 'NEW.PERSON@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('returns 400 with per-field messages for invalid input', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ name: '', email: 'not-an-email', password: 'short', role: 'ADMIN' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.fields)).toEqual(
      expect.arrayContaining(['name', 'email', 'password', 'role']),
    );
  });

  it('returns 400 for a malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .set('Content-Type', 'application/json')
      .send('{"name":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const user = await createUser('ORGANIZER');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: user.id, role: 'ORGANIZER' });
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const user = await createUser('ATTENDEE');
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.local', password: 'wrong-password' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });
});

describe('GET /api/auth/me and logout', () => {
  it('returns 401 without a cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns 401 for a tampered token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'token=abc.def.ghi');
    expect(res.status).toBe(401);
  });

  it('returns the current user, then 401 after logout', async () => {
    const user = await createUser('ATTENDEE');
    const agent = await loginAs(user);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(user.email);

    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
