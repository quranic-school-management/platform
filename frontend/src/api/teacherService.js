import { api } from './client.js';

export const list = async () => {
  const [result, halaqatRes] = await Promise.all([
    api.get('/users?role=teacher'),
    api.get('/halaqat'),
  ]);

  const users = result.users || result;
  const halaqatList = halaqatRes.halaqat || (Array.isArray(halaqatRes) ? halaqatRes : []);

  // Map each teacher to the halaqat they teach
  const teacherHalaqat = new Map();
  await Promise.all(
    halaqatList.map(async (h) => {
      const details = await api.get(`/halaqat/${h.id}`);
      for (const t of (details.teachers || [])) {
        if (!teacherHalaqat.has(t.id)) teacherHalaqat.set(t.id, []);
        teacherHalaqat.get(t.id).push(h.name);
      }
    })
  );

  return users.map((u) => ({
    ...u,
    name: u.full_name,
    active: u.is_active,
    halaqat: teacherHalaqat.get(u.id) || [],
  }));
};

export const create = async (payload) => {
  const body = {
    full_name: payload.name,
    role: 'teacher',
    date_of_birth: payload.date_of_birth,
  };
  const result = await api.post('/users', body);
  // Backend returns { user: {...}, default_password: '...' }
  return {
    user: { ...result.user, name: result.user.full_name, active: result.user.is_active },
    credentials: { username: result.user.username, password: result.default_password },
  };
};

export const setActive = async (id, active) => {
  const result = await api.put(`/users/${id}`, { is_active: active });
  return { ...result, name: result.full_name, active: result.is_active };
};
