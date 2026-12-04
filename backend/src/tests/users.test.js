process.env.JWT_SECRET = 'test-secret-key';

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
const USER_ID = '22222222-2222-4222-8222-222222222222';

function authHeader(role = 'mushrif', id = MUSHRIF_ID) {
  const token = jwt.sign(
    { id, username: 'mushrif', role, must_change_password: false },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return `Bearer ${token}`;
}

function mockMushrifAuth() {
  mockQuery.mockResolvedValueOnce({
    rows: [
      {
        id: MUSHRIF_ID,
        username: 'mushrif',
        full_name: 'المشرف',
        role: 'mushrif',
        is_active: true,
        must_change_password: false,
      },
    ],
  });
}

beforeEach(() => {
  mockQuery.mockReset();
  mockConnect.mockReset();
});

describe('Users API Sprint 1 (S1-03)', () => {
  test('POST /api/users creates teacher with exact DD-MM-YYYY password and Arabic fallback slug', async () => {
    mockMushrifAuth();
    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [] }) // generateUniqueUsername uniqueness check
        .mockResolvedValueOnce({}) // INSERT auth.users
        .mockResolvedValueOnce({
          rows: [
            {
              id: USER_ID,
              username: 'user.abc123',
              full_name: 'أحمد الكريم',
              role: 'teacher',
              date_of_birth: '2026-12-01',
              must_change_password: true,
              is_active: true,
              created_at: '2026-12-04T00:00:00.000Z',
            },
          ],
        })
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post('/api/users')
      .set('Authorization', authHeader())
      .send({
        full_name: 'أحمد الكريم',
        role: 'teacher',
        date_of_birth: '2026-12-01',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.default_password).toBe('01-12-2026');
    expect(res.body.data.user.date_of_birth).toBe('2026-12-01');
  });

  test('POST /api/users/:id/reset-password uses exact date_of_birth without UTC day shift', async () => {
    mockMushrifAuth();
    // getUserById query
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: USER_ID,
          username: 'sprint1',
          full_name: 'SPRINT1',
          role: 'teacher',
          is_active: true,
          date_of_birth: '2026-12-01',
          must_change_password: false,
        },
      ],
    });
    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({}) // UPDATE auth.users
        .mockResolvedValueOnce({
          rows: [{ id: USER_ID, username: 'sprint1', date_of_birth: '2026-12-01', must_change_password: true }],
        })
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post(`/api/users/${USER_ID}/reset-password`)
      .set('Authorization', authHeader());

    expect(res.status).toBe(200);
    expect(res.body.data.default_password).toBe('01-12-2026');
  });

  test('GET /api/users validates role/is_active and clamps negative page/limit safely', async () => {
    mockMushrifAuth();
    const badRole = await request(app)
      .get('/api/users?role=invalid')
      .set('Authorization', authHeader());
    expect(badRole.status).toBe(400);

    mockMushrifAuth();
    const badActive = await request(app)
      .get('/api/users?is_active=maybe')
      .set('Authorization', authHeader());
    expect(badActive.status).toBe(400);

    mockMushrifAuth();
    mockQuery
      .mockResolvedValueOnce({ rows: [{ total: 0 }] })
      .mockResolvedValueOnce({ rows: [] });

    const negPage = await request(app)
      .get('/api/users?page=-3&limit=-10')
      .set('Authorization', authHeader());
    expect(negPage.status).toBe(200);
    expect(negPage.body.data.page).toBe(1);
    expect(negPage.body.data.limit).toBe(50);
  });

  test('PUT /api/users/:id blocks empty full_name, self-deactivation, and role change with refs', async () => {
    mockMushrifAuth();
    const emptyName = await request(app)
      .put(`/api/users/${USER_ID}`)
      .set('Authorization', authHeader())
      .send({ full_name: '   ' });
    expect(emptyName.status).toBe(400);

    mockMushrifAuth();
    const selfDeactivate = await request(app)
      .put(`/api/users/${MUSHRIF_ID}`)
      .set('Authorization', authHeader())
      .send({ is_active: false });
    expect(selfDeactivate.status).toBe(400);

    mockMushrifAuth();
    mockQuery
      .mockResolvedValueOnce({
        rows: [{ id: USER_ID, username: 't1', full_name: 'T1', role: 'teacher', is_active: true }],
      })
      .mockResolvedValueOnce({ rows: [{ has_refs: true }] });

    const roleConflict = await request(app)
      .put(`/api/users/${USER_ID}`)
      .set('Authorization', authHeader())
      .send({ role: 'student' });
    expect(roleConflict.status).toBe(409);
  });

  test('DELETE /api/users/:id blocks self-delete and cleans up active memberships', async () => {
    mockMushrifAuth();
    const selfDelete = await request(app)
      .delete(`/api/users/${MUSHRIF_ID}`)
      .set('Authorization', authHeader());
    expect(selfDelete.status).toBe(400);

    mockMushrifAuth();
    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: USER_ID, username: 't1' }] }) // UPDATE users
        .mockResolvedValueOnce({}) // UPDATE halaqa_teachers
        .mockResolvedValueOnce({}) // UPDATE halaqa_students
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .delete(`/api/users/${USER_ID}`)
      .set('Authorization', authHeader());
    expect(res.status).toBe(200);
    expect(client.query).toHaveBeenCalledTimes(5);
  });
});
