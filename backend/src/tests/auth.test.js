process.env.JWT_SECRET = 'test-secret-key';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const request = require('supertest');

const mockQuery = jest.fn();
const mockConnect = jest.fn();

jest.mock('../config/db', () => ({
  query: (...args) => mockQuery(...args),
  connect: (...args) => mockConnect(...args),
}));

const app = require('../app');

const MUSHRIF_ID = '11111111-1111-4111-8111-111111111111';
const TEACHER_ID = '22222222-2222-4222-8222-222222222222';

function makeToken(user = { id: MUSHRIF_ID, username: 'mushrif', role: 'mushrif', must_change_password: false }) {
  return jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '1h' });
}

beforeEach(() => {
  mockQuery.mockReset();
  mockConnect.mockReset();
});

describe('Health & Auth Sprint 1 (S1-01, S1-02)', () => {
  test('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('POST /api/auth/login succeeds with valid credentials (S1-01)', async () => {
    const hash = await bcrypt.hash('secret123', 4);
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: MUSHRIF_ID,
          username: 'mushrif',
          full_name: 'المشرف',
          role: 'mushrif',
          must_change_password: false,
          is_active: true,
          encrypted_password: hash,
        },
      ],
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: '  MUSHRIF  ', password: 'secret123' });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user).toEqual({
      id: MUSHRIF_ID,
      username: 'mushrif',
      full_name: 'المشرف',
      role: 'mushrif',
      must_change_password: false,
    });
  });

  test('POST /api/auth/login preserves leading/trailing spaces in password', async () => {
    const hash = await bcrypt.hash('  spacedPass  ', 4);
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: MUSHRIF_ID,
          username: 'mushrif',
          full_name: 'المشرف',
          role: 'mushrif',
          must_change_password: false,
          is_active: true,
          encrypted_password: hash,
        },
      ],
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'mushrif', password: '  spacedPass  ' });

    expect(res.status).toBe(200);
  });

  test('POST /api/auth/login fails clearly with invalid password or unknown user (S1-02)', async () => {
    const hash = await bcrypt.hash('correctPass', 4);
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: MUSHRIF_ID,
          username: 'mushrif',
          full_name: 'المشرف',
          role: 'mushrif',
          must_change_password: false,
          is_active: true,
          encrypted_password: hash,
        },
      ],
    });

    const badPwd = await request(app)
      .post('/api/auth/login')
      .send({ username: 'mushrif', password: 'wrong' });
    expect(badPwd.status).toBe(401);
    expect(badPwd.body).toEqual({ error: 'Invalid username or password' });

    mockQuery.mockResolvedValueOnce({ rows: [] });
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nobody', password: 'wrong' });
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual({ error: 'Invalid username or password' });
  });

  test('POST /api/auth/login rejects non-string or empty payloads with 400 (no 500)', async () => {
    const r1 = await request(app).post('/api/auth/login').send([]);
    expect(r1.status).toBe(400);

    const r2 = await request(app).post('/api/auth/login').send({ username: 123, password: {} });
    expect(r2.status).toBe(400);

    const r3 = await request(app).post('/api/auth/login').send({ username: 'mushrif', password: '   ' });
    expect(r3.status).toBe(400);
  });

  test('POST /api/auth/login blocks deactivated accounts with 403', async () => {
    const hash = await bcrypt.hash('secret123', 4);
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: TEACHER_ID,
          username: 'teacher1',
          full_name: 'Teacher',
          role: 'teacher',
          must_change_password: false,
          is_active: false,
          encrypted_password: hash,
        },
      ],
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'teacher1', password: 'secret123' });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/deactivated/i);
  });

  test('Protected route enforces Bearer token and must_change_password', async () => {
    const noAuth = await request(app).get('/api/halaqat');
    expect(noAuth.status).toBe(401);

    const emptyBearer = await request(app)
      .get('/api/halaqat')
      .set('Authorization', 'Bearer   ');
    expect(emptyBearer.status).toBe(401);

    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: TEACHER_ID,
          username: 'teacher1',
          full_name: 'Teacher',
          role: 'teacher',
          is_active: true,
          must_change_password: true,
        },
      ],
    });

    const res = await request(app)
      .get('/api/halaqat')
      .set('Authorization', `Bearer ${makeToken({ id: TEACHER_ID, username: 'teacher1', role: 'teacher', must_change_password: true })}`);
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/change your default password/i);
  });

  test('POST /api/auth/change-password validates same password and updates hash + returns fresh token', async () => {
    const currentHash = await bcrypt.hash('15-03-2010', 4);
    const token = makeToken({ id: TEACHER_ID, username: 'teacher1', role: 'teacher', must_change_password: true });

    // Auth middleware lookup for same-password rejection
    mockQuery.mockResolvedValueOnce({
      rows: [{ id: TEACHER_ID, username: 'teacher1', full_name: 'Teacher', role: 'teacher', is_active: true, must_change_password: true }],
    });
    const sameRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ current_password: '15-03-2010', new_password: '15-03-2010' });
    expect(sameRes.status).toBe(400);

    // Auth middleware + changePassword flow
    mockQuery
      .mockResolvedValueOnce({
        rows: [{ id: TEACHER_ID, username: 'teacher1', full_name: 'Teacher', role: 'teacher', is_active: true, must_change_password: true }],
      })
      .mockResolvedValueOnce({
        rows: [{
          id: TEACHER_ID,
          username: 'teacher1',
          full_name: 'Teacher',
          role: 'teacher',
          is_active: true,
          must_change_password: false,
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        }],
      });

    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({ rows: [{ encrypted_password: currentHash }] }) // SELECT auth.users
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({}) // UPDATE auth.users
        .mockResolvedValueOnce({}) // UPDATE users
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const okRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ current_password: '15-03-2010', new_password: 'NewStrongPassword1!' });

    expect(okRes.status).toBe(200);
    expect(okRes.body.data.token).toBeTruthy();
    const decoded = jwt.verify(okRes.body.data.token, process.env.JWT_SECRET);
    expect(decoded.must_change_password).toBe(false);
    expect(client.release).toHaveBeenCalled();
  });
});
