import { api } from './client.js';

async function fetchAllHalaqat() {
  const items = [];
  let page = 1;
  while (true) {
    const result = await api.get(`/halaqat?page=${page}&limit=100`);
    const batch = result.halaqat || (Array.isArray(result) ? result : []);
    items.push(...batch);
    if (!result.total || items.length >= result.total || batch.length === 0) break;
    page += 1;
  }
  return items;
}

export const list = async () => {
  return fetchAllHalaqat();
};

export const get = async (id) => {
  const result = await api.get(`/halaqat/${id}`);
  // Backend getHalaqaDetails returns { id, name, description, teachers: [{id, full_name, is_active, ...}], students: [{id, full_name, is_active, ...}] }
  const halaqa = { ...result };
  halaqa.studentCount = halaqa.students?.length || 0;

  if (halaqa.teachers) {
    halaqa.teachers = halaqa.teachers.map((t) => ({
      ...t,
      name: t.full_name,
      active: t.is_active ?? true,
    }));
    halaqa.teacherIds = halaqa.teachers.map((t) => t.id);
  }
  if (halaqa.students) {
    halaqa.students = halaqa.students.map((s) => ({
      ...s,
      name: s.full_name,
      active: s.is_active ?? true,
    }));
  }

  // Check for active session (safe fallback keeps Sprint 1 flows/tests working)
  try {
    const active = await api.get(`/sessions/active/${id}`);
    halaqa.activeSessionId = active?.id || null;
  } catch {
    halaqa.activeSessionId = null;
  }
  return halaqa;
};

export const create = async (payload) => {
  const halaqa = await api.post('/halaqat', {
    name: payload.name,
    description: payload.description ?? null,
  });
  // Handle teacher and student enrollment separately
  const failures = [];
  if (payload.teacherIds?.length) {
    for (const teacherId of payload.teacherIds) {
      try {
        await api.post(`/halaqat/${halaqa.id}/teachers`, { teacher_id: teacherId });
      } catch (e) {
        failures.push(`تعيين المعلّم: ${e.message}`);
      }
    }
  }
  if (payload.studentIds?.length) {
    try {
      const bulk = await api.post(`/halaqat/${halaqa.id}/students/bulk`, { student_ids: payload.studentIds });
      if (bulk?.errors?.length) {
        failures.push(...bulk.errors.map((x) => x.error || 'تعذّر تسجيل طالب'));
      }
    } catch (e) {
      failures.push(`تسجيل الطلاب: ${e.message}`);
    }
  }
  if (failures.length) {
    const err = new Error(`تم إنشاء الحلقة لكن تعذّر إكمال التسجيل: ${failures.join('; ')}`);
    err.createdHalaqaId = halaqa.id;
    throw err;
  }
  return halaqa;
};

export const update = async (id, payload) => {
  const halaqa = await api.put(`/halaqat/${id}`, {
    name: payload.name,
    description: payload.description,
  });

  // Sync teachers: get current, then diff
  if (payload.teacherIds !== undefined) {
    const currentTeachers = await api.get(`/halaqat/${id}/teachers`);
    const currentIds = currentTeachers.map((t) => t.id);
    const desiredIds = payload.teacherIds;

    // Remove teachers not in desired list
    const failures = [];
    for (const tid of currentIds) {
      if (!desiredIds.includes(tid)) {
        try { await api.delete(`/halaqat/${id}/teachers/${tid}`); } catch (e) { failures.push(e.message); }
      }
    }
    for (const tid of desiredIds) {
      if (!currentIds.includes(tid)) {
        try { await api.post(`/halaqat/${id}/teachers`, { teacher_id: tid }); } catch (e) { failures.push(e.message); }
      }
    }
    if (failures.length) throw new Error(`تعذّر تحديث معلّمي الحلقة: ${failures.join('; ')}`);
  }

  // Sync students: get current, then diff
  if (payload.studentIds !== undefined) {
    const currentStudents = await api.get(`/halaqat/${id}/students`);
    const currentIds = currentStudents.map((s) => s.id);
    const desiredIds = payload.studentIds;

    // Withdraw students not in desired list
    const failures = [];
    for (const sid of currentIds) {
      if (!desiredIds.includes(sid)) {
        try { await api.delete(`/halaqat/${id}/students/${sid}`); } catch (e) { failures.push(e.message); }
      }
    }
    const toEnroll = desiredIds.filter((sid) => !currentIds.includes(sid));
    if (toEnroll.length) {
      try {
        const bulk = await api.post(`/halaqat/${id}/students/bulk`, { student_ids: toEnroll });
        if (bulk?.errors?.length) failures.push(...bulk.errors.map((x) => x.error || 'تعذّر تسجيل طالب'));
      } catch (e) {
        failures.push(e.message);
      }
    }
    if (failures.length) throw new Error(`تعذّر تحديث طلاب الحلقة: ${failures.join('; ')}`);
  }

  return halaqa;
};

export const remove = (id) => api.delete(`/halaqat/${id}`);

export const sessions = async (id) => {
  const result = await api.get(`/sessions?halaqa_id=${id}`);
  // Backend returns { sessions: [...], total, page, limit }
  const list = result.sessions || result;
  // Map field names for frontend compatibility
  return list.map((s) => ({
    ...s,
    halaqaName: s.halaqa_name,
    teacherName: s.teacher_name,
    date: s.started_at?.slice(0, 10),
    startedAt: s.started_at,
    endedAt: s.ended_at,
  }));
};

export const startSession = async (halaqaId) => {
  const s = await api.post('/sessions', { halaqa_id: halaqaId });
  return {
    ...s,
    halaqaName: s.halaqa_name,
    teacherName: s.teacher_name,
    date: s.started_at?.slice(0, 10),
    startedAt: s.started_at,
    endedAt: s.ended_at,
  };
};
