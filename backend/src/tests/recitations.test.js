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
const ENTRY_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function authHeader(role, id, mustChange = false) {
  const token = jwt.sign(
    { id, username: role, role, must_change_password: mustChange },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return `Bearer ${token}`;
}

function mockAuth(role, id, mustChange = false) {
  mockQuery.mockResolvedValueOnce({
    rows: [
      {
        id,
        username: role,
        full_name: role,
        role,
        is_active: true,
        must_change_password: mustChange,
      },
    ],
  });
}

beforeEach(() => {
  mockQuery.mockReset();
  mockConnect.mockReset();
});

describe('Recitations API Sprint 2 T2-04 (SCRUM-59)', () => {
  test('enforces auth and must_change_password middleware on /api/recitations', async () => {
    const noAuth = await request(app).get('/api/recitations');
    expect(noAuth.status).toBe(401);

    mockAuth('teacher', TEACHER_ID, true);
    const mustChange = await request(app)
      .get('/api/recitations')
      .set('Authorization', authHeader('teacher', TEACHER_ID, true));
    expect(mustChange.status).toBe(403);
  });

  test('POST /api/recitations creates hifz and murajaa entries associated with session, student, and teacher', async () => {
    mockAuth('teacher', TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }] }) // getSessionById
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, status: 'active', halaqa_id: HALAQA_ID }] }) // verify active session
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // verify student enrolled
      .mockResolvedValueOnce({ rows: [{ status: 'present' }] }) // verify student present
      .mockResolvedValueOnce({
        rows: [
          {
            id: ENTRY_ID,
            session_id: SESSION_ID,
            student_id: STUDENT_ID,
            entry_type: 'hifz',
            surah_number: 2,
            from_ayah: 1,
            to_ayah: 5,
            recorded_by: TEACHER_ID,
            notes: 'أداء ممتاز',
            created_at: '2026-12-19T10:00:00.000Z',
          },
        ],
      });

    const hifz = await request(app)
      .post('/api/recitations')
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({
        session_id: SESSION_ID,
        student_id: STUDENT_ID,
        entry_type: 'hifz',
        surah_number: 2,
        from_ayah: 1,
        to_ayah: 5,
        notes: 'أداء ممتاز',
      });

    expect(hifz.status).toBe(201);
    expect(hifz.body.data).toMatchObject({
      session_id: SESSION_ID,
      student_id: STUDENT_ID,
      entry_type: 'hifz',
      surah_number: 2,
      from_ayah: 1,
      to_ayah: 5,
      recorded_by: TEACHER_ID,
    });

    // Verify INSERT passed TEACHER_ID as recorded_by
    const insertCall = mockQuery.mock.calls[5];
    expect(insertCall[1]).toEqual([SESSION_ID, STUDENT_ID, 'hifz', 2, 1, 5, TEACHER_ID, 'أداء ممتاز']);

    // Murajaa entry
    mockAuth('teacher', TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }] })
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, status: 'active', halaqa_id: HALAQA_ID }] })
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] })
      .mockResolvedValueOnce({ rows: [{ status: 'present' }] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: ENTRY_ID,
            session_id: SESSION_ID,
            student_id: STUDENT_ID,
            entry_type: 'murajaa',
            surah_number: 1,
            from_ayah: 1,
            to_ayah: 7,
            recorded_by: TEACHER_ID,
            notes: null,
            created_at: '2026-12-19T10:05:00.000Z',
          },
        ],
      });

    const murajaa = await request(app)
      .post('/api/recitations')
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({
        session_id: SESSION_ID,
        student_id: STUDENT_ID,
        entry_type: 'murajaa',
        surah_number: 1,
        from_ayah: 1,
        to_ayah: 7,
      });

    expect(murajaa.status).toBe(201);
    expect(murajaa.body.data.entry_type).toBe('murajaa');
    expect(murajaa.body.data.recorded_by).toBe(TEACHER_ID);
  });

  test('POST /api/recitations rejects invalid ranges, wrong roles, non-owner teacher, and non-present/unenrolled/inactive cases', async () => {
    // Mushrif & Student cannot create
    mockAuth('mushrif', MUSHRIF_ID);
    expect(
      (await request(app)
        .post('/api/recitations')
        .set('Authorization', authHeader('mushrif', MUSHRIF_ID))
        .send({})).status,
    ).toBe(403);

    mockAuth('student', STUDENT_ID);
    expect(
      (await request(app)
        .post('/api/recitations')
        .set('Authorization', authHeader('student', STUDENT_ID))
        .send({})).status,
    ).toBe(403);

    // Invalid surah_number
    mockAuth('teacher', TEACHER_ID);
    const badSurah = await request(app)
      .post('/api/recitations')
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({
        session_id: SESSION_ID,
        student_id: STUDENT_ID,
        entry_type: 'hifz',
        surah_number: 115,
        from_ayah: 1,
        to_ayah: 5,
      });
    expect(badSurah.status).toBe(400);

    // to_ayah < from_ayah
    mockAuth('teacher', TEACHER_ID);
    const badRange = await request(app)
      .post('/api/recitations')
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({
        session_id: SESSION_ID,
        student_id: STUDENT_ID,
        entry_type: 'hifz',
        surah_number: 2,
        from_ayah: 10,
        to_ayah: 5,
      });
    expect(badRange.status).toBe(400);

    // Non-owner teacher -> 403
    mockAuth('teacher', OTHER_TEACHER_ID);
    mockQuery.mockResolvedValueOnce({
      rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }],
    });
    const nonOwner = await request(app)
      .post('/api/recitations')
      .set('Authorization', authHeader('teacher', OTHER_TEACHER_ID))
      .send({
        session_id: SESSION_ID,
        student_id: STUDENT_ID,
        entry_type: 'hifz',
        surah_number: 2,
        from_ayah: 1,
        to_ayah: 5,
      });
    expect(nonOwner.status).toBe(403);

    // Non-active session -> 400
    mockAuth('teacher', TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'completed' }] })
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, status: 'completed', halaqa_id: HALAQA_ID }] });
    const inactive = await request(app)
      .post('/api/recitations')
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({
        session_id: SESSION_ID,
        student_id: STUDENT_ID,
        entry_type: 'hifz',
        surah_number: 2,
        from_ayah: 1,
        to_ayah: 5,
      });
    expect(inactive.status).toBe(400);

    // Unenrolled student -> 400
    mockAuth('teacher', TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }] })
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, status: 'active', halaqa_id: HALAQA_ID }] })
      .mockResolvedValueOnce({ rows: [] });
    const unenrolled = await request(app)
      .post('/api/recitations')
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({
        session_id: SESSION_ID,
        student_id: STUDENT_ID,
        entry_type: 'hifz',
        surah_number: 2,
        from_ayah: 1,
        to_ayah: 5,
      });
    expect(unenrolled.status).toBe(400);

    // Student not marked present -> 400
    mockAuth('teacher', TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }] })
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, status: 'active', halaqa_id: HALAQA_ID }] })
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] })
      .mockResolvedValueOnce({ rows: [{ status: 'absent' }] });
    const absent = await request(app)
      .post('/api/recitations')
      .set('Authorization', authHeader('teacher', TEACHER_ID))
      .send({
        session_id: SESSION_ID,
        student_id: STUDENT_ID,
        entry_type: 'hifz',
        surah_number: 2,
        from_ayah: 1,
        to_ayah: 5,
      });
    expect(absent.status).toBe(400);
  });

  test('GET /api/recitations/session/:sessionId enforces assigned teacher / mushrif access', async () => {
    mockAuth('student', STUDENT_ID);
    expect(
      (await request(app)
        .get(`/api/recitations/session/${SESSION_ID}`)
        .set('Authorization', authHeader('student', STUDENT_ID))).status,
    ).toBe(403);

    // Unassigned teacher denied
    mockAuth('teacher', OTHER_TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }] })
      .mockResolvedValueOnce({ rows: [] }); // isTeacherAssigned = false
    expect(
      (await request(app)
        .get(`/api/recitations/session/${SESSION_ID}`)
        .set('Authorization', authHeader('teacher', OTHER_TEACHER_ID))).status,
    ).toBe(403);

    // Assigned teacher succeeds
    mockAuth('teacher', TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: SESSION_ID, halaqa_id: HALAQA_ID, teacher_id: TEACHER_ID, status: 'active' }] })
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // isTeacherAssigned = true
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: ENTRY_ID,
            student_id: STUDENT_ID,
            entry_type: 'hifz',
            surah_number: 1,
            from_ayah: 1,
            to_ayah: 7,
            recorded_by: TEACHER_ID,
            student_name: 'عمر سعيد',
          },
        ],
      });
    const ok = await request(app)
      .get(`/api/recitations/session/${SESSION_ID}`)
      .set('Authorization', authHeader('teacher', TEACHER_ID));
    expect(ok.status).toBe(200);
    expect(ok.body.data.total).toBe(1);
    expect(ok.body.data.entries[0].entry_type).toBe('hifz');
  });

  test('GET /api/recitations/student/:studentId enforces self-only for student and returns summary', async () => {
    mockAuth('student', STUDENT_ID);
    expect(
      (await request(app)
        .get(`/api/recitations/student/${OTHER_STUDENT_ID}`)
        .set('Authorization', authHeader('student', STUDENT_ID))).status,
    ).toBe(403);

    mockAuth('student', STUDENT_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ total: 2 }] })
      .mockResolvedValueOnce({
        rows: [
          { id: ENTRY_ID, entry_type: 'hifz', surah_number: 2, from_ayah: 1, to_ayah: 10 },
          { id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', entry_type: 'murajaa', surah_number: 1, from_ayah: 1, to_ayah: 7 },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { entry_type: 'hifz', entry_count: 1, total_ayat: 10 },
          { entry_type: 'murajaa', entry_count: 1, total_ayat: 7 },
        ],
      });
    const ok = await request(app)
      .get(`/api/recitations/student/${STUDENT_ID}`)
      .set('Authorization', authHeader('student', STUDENT_ID));
    expect(ok.status).toBe(200);
    expect(ok.body.data.summary).toEqual({
      hifz: { entries: 1, ayat: 10 },
      murajaa: { entries: 1, ayat: 7 },
    });
  });

  test('GET /api/recitations scopes teacher results and allows empty assignment cleanly', async () => {
    mockAuth('teacher', TEACHER_ID);
    mockQuery.mockResolvedValueOnce({ rows: [] }); // listTeacherHalaqaIds -> empty
    const empty = await request(app)
      .get('/api/recitations')
      .set('Authorization', authHeader('teacher', TEACHER_ID));
    expect(empty.status).toBe(200);
    expect(empty.body.data).toEqual({ entries: [], total: 0, page: 1, limit: 50 });

    mockAuth('mushrif', MUSHRIF_ID);
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: HALAQA_ID, name: 'حلقة الإيمان' }] }) // assertCanAccessHalaqa -> getHalaqaById
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({ rows: [{ id: ENTRY_ID, entry_type: 'murajaa' }] });
    const filtered = await request(app)
      .get(`/api/recitations?halaqa_id=${HALAQA_ID}&entry_type=murajaa`)
      .set('Authorization', authHeader('mushrif', MUSHRIF_ID));
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.entries).toHaveLength(1);
  });

  test('DELETE /api/recitations/:id soft-deletes only for owning teacher', async () => {
    mockAuth('mushrif', MUSHRIF_ID);
    expect(
      (await request(app)
        .delete(`/api/recitations/${ENTRY_ID}`)
        .set('Authorization', authHeader('mushrif', MUSHRIF_ID))).status,
    ).toBe(403);

    mockAuth('teacher', OTHER_TEACHER_ID);
    mockQuery.mockResolvedValueOnce({
      rows: [{ id: ENTRY_ID, session_id: SESSION_ID, student_id: STUDENT_ID, teacher_id: TEACHER_ID }],
    });
    expect(
      (await request(app)
        .delete(`/api/recitations/${ENTRY_ID}`)
        .set('Authorization', authHeader('teacher', OTHER_TEACHER_ID))).status,
    ).toBe(403);

    mockAuth('teacher', TEACHER_ID);
    mockQuery
      .mockResolvedValueOnce({
        rows: [{ id: ENTRY_ID, session_id: SESSION_ID, student_id: STUDENT_ID, teacher_id: TEACHER_ID }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: ENTRY_ID, session_id: SESSION_ID, student_id: STUDENT_ID }],
      });
    const ok = await request(app)
      .delete(`/api/recitations/${ENTRY_ID}`)
      .set('Authorization', authHeader('teacher', TEACHER_ID));
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ id: ENTRY_ID, session_id: SESSION_ID, student_id: STUDENT_ID });
  });
});
