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
const HALAQA_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TEACHER_ID = '22222222-2222-4222-8222-222222222222';
const STUDENT_ID = '33333333-3333-4333-8333-333333333333';

function authHeader(role = 'mushrif', id = MUSHRIF_ID) {
  const token = jwt.sign(
    { id, username: role, role, must_change_password: false },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return `Bearer ${token}`;
}

function mockAuth(role = 'mushrif', id = MUSHRIF_ID) {
  mockQuery.mockResolvedValueOnce({
    rows: [
      {
        id,
        username: role,
        full_name: role,
        role,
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

describe('Halaqat & Enrollment Sprint 1 (S1-04, S1-05)', () => {
  test('POST /api/halaqat creates halaqa and rejects duplicate active name with 409', async () => {
    mockAuth();
    mockQuery
      .mockResolvedValueOnce({ rows: [] }) // duplicate check
      .mockResolvedValueOnce({
        rows: [
          {
            id: HALAQA_ID,
            name: 'حلقة النور',
            description: 'وصف',
            created_by: MUSHRIF_ID,
          },
        ],
      });

    const created = await request(app)
      .post('/api/halaqat')
      .set('Authorization', authHeader())
      .send({ name: '  حلقة النور  ', description: '  وصف  ' });
    expect(created.status).toBe(201);
    expect(created.body.data.name).toBe('حلقة النور');

    mockAuth();
    mockQuery.mockResolvedValueOnce({ rows: [{ 1: 1 }] });
    const dup = await request(app)
      .post('/api/halaqat')
      .set('Authorization', authHeader())
      .send({ name: 'حلقة النور' });
    expect(dup.status).toBe(409);
    expect(dup.body).toEqual({ error: 'Halaqa name already exists' });
  });

  test('GET /api/halaqat includes teachers array for Mushrif and clamps negative pagination', async () => {
    mockAuth();
    mockQuery
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: HALAQA_ID,
            name: 'حلقة النور',
            student_count: 1,
            teacher_count: 1,
            teachers: [{ id: TEACHER_ID, username: 't1', full_name: 'أحمد' }],
          },
        ],
      });

    const res = await request(app)
      .get('/api/halaqat?page=-2')
      .set('Authorization', authHeader());
    expect(res.status).toBe(200);
    expect(res.body.data.page).toBe(1);
    expect(res.body.data.halaqat[0].teachers).toHaveLength(1);
  });

  test('PUT /api/halaqat/:id rejects blank name and updates valid name/description', async () => {
    mockAuth();
    const blank = await request(app)
      .put(`/api/halaqat/${HALAQA_ID}`)
      .set('Authorization', authHeader())
      .send({ name: '   ' });
    expect(blank.status).toBe(400);

    mockAuth();
    mockQuery
      .mockResolvedValueOnce({ rows: [] }) // duplicate name check
      .mockResolvedValueOnce({
        rows: [
          {
            id: HALAQA_ID,
            name: 'حلقة الفجر',
            description: null,
          },
        ],
      });

    const updated = await request(app)
      .put(`/api/halaqat/${HALAQA_ID}`)
      .set('Authorization', authHeader())
      .send({ name: '  حلقة الفجر  ', description: '   ' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('حلقة الفجر');
    expect(updated.body.data.description).toBeNull();
  });

  test('DELETE /api/halaqat/:id closes active teacher and student memberships transactionally', async () => {
    mockAuth();
    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: HALAQA_ID, name: 'حلقة الفجر' }] }) // UPDATE halaqat
        .mockResolvedValueOnce({}) // UPDATE halaqa_teachers
        .mockResolvedValueOnce({}) // UPDATE halaqa_students
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .delete(`/api/halaqat/${HALAQA_ID}`)
      .set('Authorization', authHeader());
    expect(res.status).toBe(200);
    expect(client.query).toHaveBeenCalledTimes(5);
  });

  test('POST /api/halaqat/:halaqaId/students transfers student from prior active halaqa cleanly', async () => {
    mockAuth();
    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: STUDENT_ID }] }) // verify active student
        .mockResolvedValueOnce({ rows: [{ id: HALAQA_ID }] }) // verify active halaqa
        .mockResolvedValueOnce({ rows: [] }) // check not already in this halaqa
        .mockResolvedValueOnce({}) // close previous active halaqa enrollment
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
              halaqa_id: HALAQA_ID,
              student_id: STUDENT_ID,
              enrolled_at: '2026-12-04T00:00:00.000Z',
            },
          ],
        })
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post(`/api/halaqat/${HALAQA_ID}/students`)
      .set('Authorization', authHeader())
      .send({ student_id: STUDENT_ID });

    expect(res.status).toBe(201);
    const transferQuery = client.query.mock.calls[4][0];
    expect(transferQuery).toMatch(/UPDATE halaqa_students/i);
    expect(transferQuery).toMatch(/halaqa_id <> \$2/);
  });

  test('POST /api/halaqat/:halaqaId/students/bulk deduplicates student_ids', async () => {
    mockAuth();
    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: STUDENT_ID }] })
        .mockResolvedValueOnce({ rows: [{ id: HALAQA_ID }] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
              halaqa_id: HALAQA_ID,
              student_id: STUDENT_ID,
              enrolled_at: '2026-12-04T00:00:00.000Z',
            },
          ],
        })
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post(`/api/halaqat/${HALAQA_ID}/students/bulk`)
      .set('Authorization', authHeader())
      .send({ student_ids: [STUDENT_ID, STUDENT_ID] });

    expect(res.status).toBe(201);
    expect(res.body.data.enrolled).toHaveLength(1);
    expect(res.body.data.errors).toEqual([]);
  });

  test('Error handler maps unhandled PG 23505 unique constraint to 409', async () => {
    mockAuth();
    mockQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce({ code: '23505', constraint: 'halaqat_name_unique_active' });

    const res = await request(app)
      .post('/api/halaqat')
      .set('Authorization', authHeader())
      .send({ name: 'Race Condition' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Halaqa name already exists' });
  });
});
