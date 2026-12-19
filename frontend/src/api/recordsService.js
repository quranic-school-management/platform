import { api } from './client.js';

export const create = async (sessionId, payload) => {
  // Frontend sends: { studentId, type, surah, fromAyah, toAyah, remarks }
  // Backend expects: { session_id, student_id, entry_type, surah_number, from_ayah, to_ayah, notes }
  const mapped = {
    session_id: sessionId,
    student_id: payload.studentId,
    entry_type: payload.type === 'memorization' ? 'hifz' : payload.type === 'revision' ? 'murajaa' : payload.type,
    surah_number: Number(payload.surah),
    from_ayah: Number(payload.fromAyah),
    to_ayah: Number(payload.toAyah),
    notes: payload.remarks || null,
  };
  const r = await api.post('/recitations', mapped);
  // Map response back to frontend shape
  return {
    ...r,
    studentId: r.student_id,
    studentName: r.student_name,
    halaqaName: r.halaqa_name,
    type: r.entry_type,
    surah: r.surah_number,
    fromAyah: r.from_ayah,
    toAyah: r.to_ayah,
    remarks: r.notes,
    date: r.created_at?.slice(0, 10),
  };
};

export const remove = (id) => api.delete(`/recitations/${id}`);

export const list = async ({ studentId = '', halaqaId = '', type = '' } = {}) => {
  if (studentId) {
    let url = `/recitations/student/${studentId}`;
    const params = [];
    if (type) {
      // Map frontend type names to backend enum values
      const entryType = type === 'memorization' ? 'hifz' : type === 'revision' ? 'murajaa' : type;
      params.push(`entry_type=${entryType}`);
    }
    if (params.length) url += '?' + params.join('&');

    const result = await api.get(url);
    const entries = result.entries || result;
    return entries.map((r) => ({
      ...r,
      studentId: r.student_id,
      studentName: r.student_name,
      halaqaName: r.halaqa_name,
      type: r.entry_type,
      surah: r.surah_number,
      fromAyah: r.from_ayah,
      toAyah: r.to_ayah,
      remarks: r.notes,
      date: r.session_date?.slice(0, 10) || r.created_at?.slice(0, 10),
    }));
  }

  // Mushrif view (center-wide or by halaqa): aggregate recitations across sessions
  try {
    const query = halaqaId ? `?halaqa_id=${halaqaId}` : '';
    const sessRes = await api.get(`/sessions${query}`);
    const sessionsList = sessRes?.sessions || (Array.isArray(sessRes) ? sessRes : []);

    if (!sessionsList.length) return [];

    const recentSessions = sessionsList.slice(0, 20);
    const recitationBatches = await Promise.all(
      recentSessions.map(async (sess) => {
        try {
          const recs = await api.get(`/recitations/session/${sess.id}`);
          const entries = recs?.entries || (Array.isArray(recs) ? recs : []);
          return entries.map((r) => ({
            ...r,
            studentId: r.student_id,
            studentName: r.student_name,
            halaqaName: sess.halaqa_name,
            type: r.entry_type,
            surah: r.surah_number,
            fromAyah: r.from_ayah,
            toAyah: r.to_ayah,
            remarks: r.notes,
            date: r.created_at?.slice(0, 10) || sess.started_at?.slice(0, 10),
          }));
        } catch {
          return [];
        }
      })
    );

    let allRecs = recitationBatches.flat();
    if (type) {
      const entryType = type === 'memorization' ? 'hifz' : type === 'revision' ? 'murajaa' : type;
      allRecs = allRecs.filter((r) => r.type === entryType);
    }
    return allRecs;
  } catch {
    return [];
  }
};
