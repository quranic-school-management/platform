import { api } from './client.js';

/**
 * Fetch the full session workspace data: session details, attendance, records, and students.
 * Compose session workspace data from multiple backend calls.
 */
export const session = async (id) => {
  const sessionData = await api.get(`/sessions/${id}`);
  const [attendance, recitationsData] = await Promise.all([
    api.get(`/attendance/sessions/${id}/attendance`),
    api.get(`/recitations/session/${id}`),
  ]);

  // Get the enrolled students for this halaqa
  const students = await api.get(`/halaqat/${sessionData.halaqa_id}/students`);

  // Map session fields
  const session = {
    ...sessionData,
    halaqaName: sessionData.halaqa_name,
    teacherName: sessionData.teacher_name,
    date: sessionData.started_at?.slice(0, 10),
    startedAt: sessionData.started_at,
    endedAt: sessionData.ended_at,
  };

  // Map attendance: backend returns { id, student_id, status, full_name, ... }
  const mappedAttendance = attendance.map((a) => ({
    ...a,
    studentId: a.student_id,
    studentName: a.full_name,
  }));

  // Map records
  const records = (recitationsData.entries || recitationsData).map((r) => ({
    ...r,
    studentId: r.student_id,
    studentName: r.student_name,
    halaqaName: r.halaqa_name,
    type: r.entry_type,
    surah: r.surah_number,
    fromAyah: r.from_ayah,
    toAyah: r.to_ayah,
    remarks: r.notes,
    date: r.created_at?.slice(0, 10) || r.session_date?.slice(0, 10),
  }));

  // Map students
  const mappedStudents = students.map((s) => ({
    ...s,
    name: s.full_name,
  }));

  return { session, students: mappedStudents, attendance: mappedAttendance, records };
};

export const save = async (sessionId, entries) => {
  // Frontend sends entries as [{ studentId, status }]
  // Backend expects [{ student_id, status }]
  const mapped = entries.map((e) => ({ student_id: e.studentId, status: e.status }));
  return api.post(`/attendance/sessions/${sessionId}/attendance/bulk`, { entries: mapped });
};

export const end = (sessionId) => api.post(`/sessions/${sessionId}/complete`);

export const students = async ({ studentId = '', halaqaId = '' } = {}) => {
  if (studentId) {
    const result = await api.get(`/attendance/students/${studentId}/attendance`);
    // Backend returns { attendance: [...], total, page, limit }
    const rows = result.attendance || result;
    return rows.map((a) => ({
      ...a,
      date: a.session_date?.slice(0, 10),
      halaqaName: a.halaqa_name,
      studentName: a.student_name,
      studentId: a.student_id || studentId,
    }));
  }

  // Mushrif view (center-wide or by halaqa): aggregate student attendance across sessions
  try {
    const query = halaqaId ? `?halaqa_id=${halaqaId}` : '';
    const sessRes = await api.get(`/sessions${query}`);
    const sessionsList = sessRes?.sessions || (Array.isArray(sessRes) ? sessRes : []);

    if (!sessionsList.length) return [];

    const recentSessions = sessionsList.slice(0, 20);
    const attendanceBatches = await Promise.all(
      recentSessions.map(async (sess) => {
        try {
          const att = await api.get(`/attendance/sessions/${sess.id}/attendance`);
          const rows = Array.isArray(att) ? att : (att?.attendance || att?.data || []);
          return rows.map((r) => ({
            ...r,
            id: r.id,
            date: sess.started_at?.slice(0, 10),
            halaqaName: sess.halaqa_name,
            studentName: r.full_name || r.student_name || r.name,
            studentId: r.student_id,
            status: r.status,
          }));
        } catch {
          return [];
        }
      })
    );

    return attendanceBatches.flat();
  } catch {
    return [];
  }
};

export const teachers = async () => {
  const result = await api.get('/attendance/teacher-attendance');
  // Backend returns { attendance: [...], total, page, limit }
  const rows = result.attendance || result;
  return rows.map((r) => ({
    ...r,
    teacherName: r.full_name,
    teacherId: r.teacher_id,
    date: r.attendance_date,
    startedAt: null,
    endedAt: null,
  }));
};
