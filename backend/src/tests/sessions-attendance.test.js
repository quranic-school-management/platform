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
const TEACHER_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_TEACHER_ID = '22222222-2222-4222-8222-999999999999';
const STUDENT_ID = '33333333-3333-4333-8333-333333333333';
const OTHER_STUDENT_ID = '33333333-3333-4333-8333-999999999999';
const HALAQA_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SESSION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function authHeader(role, id) {
  const token = jwt.sign(
    { id, username: role, role, must_change_password: false },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return `Bearer ${token}`;
}

function mockAuth(role, id) {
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

describe('Sessions & Attendance API Sprint 2 T2-01 (SCRUM-73)', () => {
  test('POST /api/sessions starts session transactionally and rejects unassigned/duplicate', async () => {
    // Unassigned teacher -> 403
    mockAuth('teacher', OTHER_TEACHER_ID);
    mockQuery.mockResolvedValueOnce({ rows: [] });
    expect(
      (await request(app)
        .post('/api/sessions')
        .set('Authorization', authHeader('teacher', OTHER_TEACHER_ID))
        .send({ halaqa_id: HALAQA_ID })).status,
    ).toBe(403);

    // Duplicate active session -> 409
    mockAuth('teacher', TEACHER_ID);
    mockQuery.mockResolvedValueOnce({ rows: [{ 1: 1 }] });
    const dupClient = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: SESSION_ID }] }) // active exists
        .mockResolvedValueOnce({}), // ROLLBACK
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(dupClient);
    expect(
      (await request(app)
        .post('/api/sessions')
        .set('Authorization', authHeader('teacher', TEACHER_ID))
        .send({ halaqa_id: HALAQA_ID })).status,
    ).toBe(409);

    // Happy path start
    mockAuth('teacher', TEACHER_ID);
    mockQuery.mockResolvedValueOnce({ rows: [{ 1: 1 }] });
    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [] }) // no active session
        .mockResolvedValueOnce({
          rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }],
        }) // INSERT session
        .mockResolvedValueOnce({}) // INSERT/UPSERT teacher_attendance
        .mockResolvedValueOnce({}) // INSERT student_attendance
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);
    const created = await request(app)
      .post('/api/sessions')
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({ halaqa_id: HALAQA_ID });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('active');
    expect(client.release).toHaveBeenCalled();
  });

  test('POST /api/sessions/:id/complete marks unmarked students absent and blocks non-owner', async () => {
    mockAuth('teacher', OTHER_TEACHER_ID);
    mockQuery.mockResolvedValueOnce({
      rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }],
    });
    expect(
      (await request(app)
        .post(`/api/sessions/${SESSION_ID}/complete`)
        .set('Authorization', authHeader('teacher', OTHER_TEACHER_ID))).status,
    ).toBe(403);

    mockAuth('teacher', TEACHER_ID);
    mockQuery.mockResolvedValueOnce({
      rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }],
    });
    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({
          rows: [{ id: SESSION_ID, status: 'completed', closed_by: TEACHER_ID }],
        })
        .mockResolvedValueOnce({}) // UPDATE unmarked -> absent
        .mockResolvedValueOnce({}), // COMMIT
      release: jest.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);
    const done = await request(app)
      .post(`/api/sessions/${SESSION_ID}/complete`)
      .set('Authorization', authHeader('teacher', TEACHER_ID));
    expect(done.status).toBe(200);
    expect(done.body.data.status).toBe('completed');
    expect(client.query.mock.calls[2][0]).toMatch(/status = 'absent'/);
  });

  test('GET /api/sessions/active/:halaqaId and abandon/notes role guards', async () => {
    mockAuth('teacher', TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: HALAQA_ID }] }) // getHalaqaById
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // isTeacherAssigned
      .mockResolvedValueOnce({ rows: [] }); // no active
    const active = await request(app)
      .get(`/api/sessions/active/${HALAQA_ID}`)
      .set('Authorization', authHeader('teacher', TEACHER_ID));
    expect(active.status).toBe(200);
    expect(active.body.data).toBeNull();

    // Teacher cannot abandon
    mockAuth('teacher', TEACHER_ID);
    expect(
      (await request(app)
        .post(`/api/sessions/${SESSION_ID}/abandon`)
        .set('Authorization', authHeader('teacher', TEACHER_ID))).status,
    ).toBe(403);

    // Mushrif can abandon
    mockAuth('mushrif', MUSHRIF_ID);
    mockQuery.mockResolvedValueOnce({ rows: [{ id: SESSION_ID, status: 'abandoned' }] });
    const abandoned = await request(app)
      .post(`/api/sessions/${SESSION_ID}/abandon`)
      .set('Authorization', authHeader('mushrif', MUSHRIF_ID));
    expect(abandoned.status).toBe(200);
    expect(abandoned.body.data.status).toBe('abandoned');
  });

  test('Attendance bulk mark validates entries and updates active session', async () => {
    mockAuth('teacher', TEACHER_ID);
    mockQuery.mockResolvedValueOnce({
      rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }],
    });
    const emptyBulk = await request(app)
      .post(`/api/attendance/sessions/${SESSION_ID}/attendance/bulk`)
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({ entries: [] });
    expect(emptyBulk.status).toBe(400);

    mockAuth('teacher', TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({
        rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }],
      })
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, status: 'active' }] })
      .mockResolvedValueOnce({
        rows: [{ id: 'a1', session_id: SESSION_ID, student_id: STUDENT_ID, status: 'present' }],
      });
    const ok = await request(app)
      .post(`/api/attendance/sessions/${SESSION_ID}/attendance/bulk`)
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({ entries: [{ student_id: STUDENT_ID, status: 'present' }] });
    expect(ok.status).toBe(200);
    expect(ok.body.data.updated).toHaveLength(1);
    expect(ok.body.data.errors).toEqual([]);
  });

  test('Student attendance history enforces self-only (200 own / 403 other) and teacher-attendance is Mushrif-only', async () => {
    mockAuth('student', STUDENT_ID);
    expect(
      (await request(app)
        .get(`/api/attendance/students/${OTHER_STUDENT_ID}/attendance`)
        .set('Authorization', authHeader('student', STUDENT_ID))).status,
    ).toBe(403);

    mockAuth('student', STUDENT_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({ rows: [{ id: 'att-1', session_id: SESSION_ID, status: 'present' }] });
    const own = await request(app)
      .get(`/api/attendance/students/${STUDENT_ID}/attendance`)
      .set('Authorization', authHeader('student', STUDENT_ID));
    expect(own.status).toBe(200);
    expect(own.body.data.total).toBe(1);

    mockAuth('teacher', TEACHER_ID);
    expect(
      (await request(app)
        .get('/api/attendance/teacher-attendance')
        .set('Authorization', authHeader('teacher', TEACHER_ID))).status,
    ).toBe(403);

    mockAuth('mushrif', MUSHRIF_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({
        rows: [{ id: 'ta-1', teacher_id: TEACHER_ID, attendance_date: '2026-12-19', status: 'present', full_name: 'أحمد' }],
      });
    const listT = await request(app)
      .get('/api/attendance/teacher-attendance')
      .set('Authorization', authHeader('mushrif', MUSHRIF_ID));
    expect(listT.status).toBe(200);
    expect(listT.body.data.attendance).toHaveLength(1);
  });
});
