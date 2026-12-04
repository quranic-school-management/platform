import { api, getToken } from './client.js';
import * as halaqatService from './halaqatService.js';

/** Decode JWT to read the role without verification. */
function getRole() {
  const t = getToken();
  if (!t) return null;
  try { return JSON.parse(atob(t.split('.')[1])).role; } catch { return null; }
}

async function fetchAllStudents(q = '') {
  const items = [];
  let page = 1;
  while (true) {
    const params = ['role=student', `page=${page}`, 'limit=100'];
    if (q) params.push(`search=${encodeURIComponent(q)}`);
    const result = await api.get(`/users?${params.join('&')}`);
    const batch = result.users || (Array.isArray(result) ? result : []);
    items.push(...batch);
    if (!result.total || items.length >= result.total || batch.length === 0) break;
    page += 1;
  }
  return items;
}

export const list = async ({ q = '', halaqaId = '' } = {}) => {
  const role = getRole();

  // Mushrif can query the users endpoint directly, enriched with halaqa enrollment
  if (role === 'mushrif') {
    const [users, halaqatList] = await Promise.all([
      fetchAllStudents(q),
      halaqatService.list(),
    ]);

    // Build map of studentId -> { id, name } of their enrolled halaqa
    const studentHalaqa = new Map();
    await Promise.all(
      halaqatList.map(async (h) => {
        if ((h.student_count ?? 1) === 0) return;
        const students = await api.get(`/halaqat/${h.id}/students`);
        for (const s of (students || [])) {
          studentHalaqa.set(s.id, { id: h.id, name: h.name });
        }
      })
    );

    let mapped = users.map((u) => {
      const h = studentHalaqa.get(u.id);
      return {
        ...u,
        name: u.full_name,
        active: u.is_active,
        halaqaId: h?.id || null,
        halaqaName: h?.name || null,
      };
    });
    if (halaqaId) {
      mapped = mapped.filter((s) => s.halaqaId === halaqaId);
    }
    return mapped;
  }

  // Teacher: gather students from assigned halaqat
  const halaqat = await halaqatService.list();

  const seen = new Map();
  for (const h of halaqat) {
    const students = await api.get(`/halaqat/${h.id}/students`);
    for (const s of students) {
      if (!seen.has(s.id)) {
        seen.set(s.id, {
          ...s,
          name: s.full_name,
          active: s.is_active ?? true,
          halaqaId: h.id,
          halaqaName: h.name,
        });
      }
    }
  }

  let result = [...seen.values()];
  if (halaqaId) {
    result = result.filter((s) => s.halaqaId === halaqaId);
  }
  if (q) {
    const lower = q.toLowerCase();
    result = result.filter((s) => (s.name || '').toLowerCase().includes(lower) || (s.full_name || '').toLowerCase().includes(lower));
  }
  return result;
};

export const get = async (id) => {
  const user = await api.get(`/users/${id}`);
  return { ...user, name: user.full_name, active: user.is_active };
};

export const progress = async (id) => {
  const overview = await api.get(`/dashboard/student/${id}`);
  return {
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
};

export const create = async (payload) => {
  const body = {
    full_name: payload.name,
    role: 'student',
    date_of_birth: payload.date_of_birth,
  };
  const result = await api.post('/users', body);
  // Backend returns { user: {...}, default_password: '...' }
  const student = {
    ...result.user,
    name: result.user.full_name,
    active: result.user.is_active,
    halaqaId: null,
    halaqaName: null,
  };
  const credentials = { username: result.user.username, password: result.default_password };

  // If a halaqaId was provided, enroll the student
  if (payload.halaqaId) {
    try {
      await api.post(`/halaqat/${payload.halaqaId}/students`, { student_id: result.user.id });
      student.halaqaId = payload.halaqaId;
    } catch (e) {
      const err = new Error(
        `تم إنشاء الحساب (${result.user.username}) لكن تعذّر تسجيل الطالب في الحلقة: ${e.message}`,
      );
      err.credentials = credentials;
      err.student = student;
      throw err;
    }
  }

  return {
    student,
    credentials,
  };
};

export const setActive = async (id, active) => {
  const result = await api.put(`/users/${id}`, { is_active: active });
  return { ...result, name: result.full_name, active: result.is_active };
};
