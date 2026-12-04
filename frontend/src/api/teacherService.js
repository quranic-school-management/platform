import { api } from './client.js';
import * as halaqatService from './halaqatService.js';

async function fetchAllTeachers() {
  const items = [];
  let page = 1;
  while (true) {
    const result = await api.get(`/users?role=teacher&page=${page}&limit=100`);
    const batch = result.users || (Array.isArray(result) ? result : []);
    items.push(...batch);
    if (!result.total || items.length >= result.total || batch.length === 0) break;
    page += 1;
  }
  return items;
}

export const list = async () => {
  const [users, halaqatList] = await Promise.all([
    fetchAllTeachers(),
    halaqatService.list(),
  ]);

  // Map each teacher to the halaqat they teach directly from GET /api/halaqat
  const teacherHalaqat = new Map();
  for (const h of halaqatList) {
    for (const t of h.teachers || []) {
      if (!teacherHalaqat.has(t.id)) teacherHalaqat.set(t.id, []);
      teacherHalaqat.get(t.id).push(h.name);
    }
  }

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
