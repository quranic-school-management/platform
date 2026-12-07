import { api } from './client.js';
import { getToken } from './client.js';

/** Parse JWT payload (no verification, just decode for role) */
function parseToken() {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload;
  } catch { return null; }
}

export const get = async () => {
  const payload = parseToken();
  const role = payload?.role;

  if (role === 'mushrif') {
    const d = await api.get('/dashboard/mushrif');
    // Map backend shape → frontend expected shape
    // Backend: { active_halaqat, total_students, total_teachers, active_sessions, today_student_attendance, today_teacher_attendance, recent_sessions }
    // Frontend expects: { halaqat, students, teachers, activeSessions, attendanceRate, memorizationRecords, revisionRecords, recentSessions }
    const att = d.today_student_attendance || {};
    const total = (att.present || 0) + (att.absent || 0) + (att.not_recorded || 0);
    const attendanceRate = total > 0 ? Math.round(((att.present || 0) * 100) / total) : null;
    return {
      role: 'mushrif',
      halaqat: d.active_halaqat,
      students: d.total_students,
      teachers: d.total_teachers,
      activeSessions: d.active_sessions,
      attendanceRate,
      // No memorization/revision count in backend dashboard — set to 0
      memorizationRecords: 0,
      revisionRecords: 0,
      recentSessions: (d.recent_sessions || []).map((s) => ({
        ...s,
        halaqaName: s.halaqa_name,
        teacherName: s.teacher_name,
        date: s.started_at?.slice(0, 10),
        startedAt: s.started_at,
        endedAt: s.ended_at,
      })),
    };
  }

  if (role === 'teacher') {
    // Teacher dashboard: compose from multiple endpoints
    const [halaqatData, sessionsData] = await Promise.all([
      api.get('/halaqat'),
      api.get('/sessions'),
    ]);
    const halaqatList = halaqatData.halaqat || halaqatData;

    // Enrich halaqat with teacher names, student count, activeSessionId
    const enriched = await Promise.all(halaqatList.map(async (h) => {
      let activeSessionId = null;
      try {
        const active = await api.get(`/sessions/active/${h.id}`);
        activeSessionId = active?.id || null;
      } catch { /* no active session */ }
      // Get teachers for this halaqa
      let teachers = [];
      try {
        const tList = await api.get(`/halaqat/${h.id}/teachers`);
        teachers = tList.map((t) => ({ ...t, name: t.full_name }));
      } catch { /* skip */ }
      return {
        ...h,
        studentCount: h.student_count || 0,
        activeSessionId,
        teachers,
      };
    }));

    const sessionsList = sessionsData.sessions || sessionsData;
    const mapSession = (s) => ({
      ...s,
      halaqaName: s.halaqa_name,
      teacherName: s.teacher_name,
      date: s.started_at?.slice(0, 10),
      startedAt: s.started_at,
      endedAt: s.ended_at,
    });

    return {
      role: 'teacher',
      halaqat: enriched,
      activeSessions: sessionsList.filter((s) => s.status === 'active').map(mapSession),
      recentSessions: sessionsList.slice(0, 5).map(mapSession),
      myAttendance: sessionsList.slice(0, 5).map(mapSession),
    };
  }

  // Student dashboard
  if (role === 'student') {
    const studentId = payload.id;
    const [overview, halaqatData, recitations] = await Promise.all([
      api.get(`/dashboard/student/${studentId}`),
      api.get('/halaqat'),
      api.get(`/recitations/student/${studentId}`).catch(() => ({ entries: [] })),
    ]);
    const halaqatList = halaqatData.halaqat || halaqatData;
    const halaqa = halaqatList[0] || null;

    // Build student object
    const me = await api.get('/auth/me');
    const student = {
      id: me.id,
      name: me.full_name,
      halaqaId: halaqa?.id || null,
      halaqaName: halaqa?.name || null,
    };

    // Map overview → progress
    const progress = {
      memorizedAyat: overview.hifz?.total_ayat || 0,
      surahsTouched: overview.surahs_covered?.length || 0,
      revisionCount: overview.murajaa?.entries || 0,
      last: overview.last_entry ? { surah: overview.last_entry.surah_number, ayah: overview.last_entry.to_ayah } : null,
      attendance: {
        total: overview.attendance?.total || 0,
        present: overview.attendance?.present || 0,
        absent: overview.attendance?.absent || 0,
        rate: overview.attendance?.percentage ?? null,
      },
    };

    // Enrich halaqa if exists
    let halaqaView = null;
    if (halaqa) {
      let teachers = [];
      try {
        const tList = await api.get(`/halaqat/${halaqa.id}/teachers`);
        teachers = tList.map((t) => ({ ...t, name: t.full_name }));
      } catch { /* skip */ }
      halaqaView = { ...halaqa, teachers, studentCount: halaqa.student_count || 0 };
    }

    return {
      role: 'student',
      student,
      halaqa: halaqaView,
      progress,
    };
  }

  return {};
};
