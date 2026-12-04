import { api } from './client.js';
import { getToken } from './client.js';

/** Decode JWT to read the role without verification. */
function getRole() {
  const t = getToken();
  if (!t) return null;
  try { return JSON.parse(atob(t.split('.')[1])).role; } catch { return null; }
}

export const list = async ({ q = '', halaqaId = '' } = {}) => {
  const role = getRole();

  // Mushrif can query the users endpoint directly, enriched with halaqa enrollment
  if (role === 'mushrif') {
    const params = ['role=student'];
    if (q) params.push(`search=${encodeURIComponent(q)}`);
    const [result, halaqatRes] = await Promise.all([
      api.get(`/users?${params.join('&')}`),
      api.get('/halaqat'),
    ]);

    const users = result.users || result;
    const halaqatList = halaqatRes.halaqat || (Array.isArray(halaqatRes) ? halaqatRes : []);

    // Build map of studentId -> { id, name } of their enrolled halaqa
    const studentHalaqa = new Map();
    await Promise.all(
      halaqatList.map(async (h) => {
        const details = await api.get(`/halaqat/${h.id}`);
        for (const s of (details.students || [])) {
          studentHalaqa.set(s.id, { id: h.id, name: h.name });
        }
      })
    );

    return users.map((u) => {
      const h = studentHalaqa.get(u.id);
      return {
        ...u,
        name: u.full_name,
        active: u.is_active,
        halaqaId: h?.id || null,
        halaqaName: h?.name || null,
      };
    });
  }

  // Teacher: gather students from assigned halaqat
  const halaqatData = await api.get('/halaqat');
  const halaqat = halaqatData.halaqat || halaqatData;

  const seen = new Map();
  for (const h of halaqat) {
    let students;
    students = await api.get(`/halaqat/${h.id}/students`);
    for (const s of students) {
      if (!seen.has(s.id)) {
        seen.set(s.id, {
          ...s,
          name: s.full_name,
          active: s.is_active,
          halaqaId: h.id,
          halaqaName: h.name,
        });
      }
    }
  }

  let result = [...seen.values()];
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

  // If a halaqaId was provided, enroll the student
  if (payload.halaqaId) {
    try {
      await api.post(`/halaqat/${payload.halaqaId}/students`, { student_id: result.user.id });
      student.halaqaId = payload.halaqaId;
    } catch (e) {
      throw new Error(
        `تم إنشاء الحساب (${result.user.username}) لكن تعذّر تسجيل الطالب في الحلقة: ${e.message}`,
      );
    }
  }

  return {
    student,
    credentials: { username: result.user.username, password: result.default_password },
  };
};

export const setActive = async (id, active) => {
  const result = await api.put(`/users/${id}`, { is_active: active });
  return { ...result, name: result.full_name, active: result.is_active };
};
