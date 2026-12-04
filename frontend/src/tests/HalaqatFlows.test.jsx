import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import { AuthProvider } from '../api/AuthContext.jsx';
import { setToken } from '../api/client.js';
import { AppRoutes } from '../App.jsx';

function LocationSpy() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function makeFakeJwt(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.sig`;
}

describe('Halaqat Create, Edit Routing, Detail & Membership (S1-04, S1-05)', () => {
  test('Halaqat list shows teacher names, editing routes to HalaqaDetail, and displays updated details', async () => {
    const token = makeFakeJwt({ id: 'm1', role: 'mushrif', must_change_password: false });
    setToken(token);

    let halaqa = {
      id: 'h1',
      name: 'حلقة الإيمان',
      description: 'صباحية',
      created_at: '2026-12-01T10:00:00.000Z',
      updated_at: '2026-12-01T10:00:00.000Z',
      teachers: [{ id: 't1', username: 'ahmed.k', full_name: 'أحمد كريم', is_active: true, assigned_at: '2026-12-01T10:00:00.000Z' }],
      students: [{ id: 's1', username: 'omar.s', full_name: 'عمر سعيد', is_active: true, enrolled_at: '2026-12-01T10:00:00.000Z' }],
    };

    const teachers = [
      { id: 't1', username: 'ahmed.k', full_name: 'أحمد كريم', is_active: true },
      { id: 't2', username: 'khaled.m', full_name: 'خالد محمود', is_active: true },
    ];
    const students = [
      { id: 's1', username: 'omar.s', full_name: 'عمر سعيد', is_active: true },
      { id: 's2', username: 'zaid.a', full_name: 'زيد علي', is_active: true },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input).replace(/^\/api/, '');
      const method = (init.method || 'GET').toUpperCase();
      const body = init.body ? JSON.parse(init.body) : undefined;

      if (method === 'GET' && url === '/auth/me') {
        return new Response(
          JSON.stringify({
            data: { id: 'm1', username: 'mushrif', full_name: 'المشرف', role: 'mushrif', must_change_password: false, is_active: true },
          }),
          { status: 200 },
        );
      }
      if (method === 'GET' && url.startsWith('/halaqat?page=1')) {
        return new Response(
          JSON.stringify({
            data: {
              halaqat: [{
                ...halaqa,
                teacher_count: halaqa.teachers.length,
                student_count: halaqa.students.length,
              }],
              total: 1,
              page: 1,
              limit: 100,
            },
          }),
          { status: 200 },
        );
      }
      if (method === 'GET' && url === '/halaqat/h1') {
        return new Response(JSON.stringify({ data: halaqa }), { status: 200 });
      }
      if (method === 'GET' && url === '/halaqat/h1/teachers') {
        return new Response(JSON.stringify({ data: halaqa.teachers }), { status: 200 });
      }
      if (method === 'GET' && url === '/halaqat/h1/students') {
        return new Response(JSON.stringify({ data: halaqa.students }), { status: 200 });
      }
      if (method === 'GET' && url.startsWith('/users?role=teacher')) {
        return new Response(JSON.stringify({ data: { users: teachers, total: 2, page: 1, limit: 100 } }), { status: 200 });
      }
      if (method === 'GET' && url.startsWith('/users?role=student')) {
        return new Response(JSON.stringify({ data: { users: students, total: 2, page: 1, limit: 100 } }), { status: 200 });
      }
      if (method === 'PUT' && url === '/halaqat/h1') {
        halaqa = { ...halaqa, name: body.name, description: body.description };
        return new Response(JSON.stringify({ data: halaqa }), { status: 200 });
      }
      if (method === 'POST' && url === '/halaqat/h1/teachers') {
        const t = teachers.find((x) => x.id === body.teacher_id);
        halaqa = { ...halaqa, teachers: [...halaqa.teachers, { ...t, assigned_at: '2026-12-04T10:00:00.000Z' }] };
        return new Response(JSON.stringify({ data: { id: 'a1' } }), { status: 201 });
      }
      if (method === 'POST' && url === '/halaqat/h1/students/bulk') {
        const added = students.filter((s) => body.student_ids.includes(s.id)).map((s) => ({ ...s, enrolled_at: '2026-12-04T10:00:00.000Z' }));
        halaqa = { ...halaqa, students: [...halaqa.students, ...added] };
        return new Response(JSON.stringify({ data: { enrolled: added, errors: [] } }), { status: 201 });
      }
      return new Response(JSON.stringify({ error: `Unexpected ${method} ${url}` }), { status: 404 });
    });

    render(
      <MemoryRouter initialEntries={['/mushrif/halaqat']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    // List renders teacher names (not 'غير معيّن')
    await waitFor(() => {
      expect(screen.getByText('أحمد كريم')).toBeInTheDocument();
    });

    // Click 'تعديل' -> goes to /mushrif/halaqat/h1/edit (HalaqaForm)
    fireEvent.click(screen.getByRole('link', { name: 'تعديل' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'تعديل الحلقة' })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('اسم الحلقة'), { target: { value: 'حلقة الإيمان المحدّثة' } });
    fireEvent.change(screen.getByLabelText('وصف الحلقة (اختياري)'), { target: { value: 'مسائية' } });
    fireEvent.click(screen.getByLabelText('خالد محمود'));
    fireEvent.click(screen.getByLabelText('زيد علي'));
    fireEvent.click(screen.getByRole('button', { name: 'حفظ الحلقة' }));

    // Save routes to HalaqaDetail (/mushrif/halaqat/h1), NOT back into the edit form!
    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/mushrif/halaqat/h1');
      expect(screen.getByRole('heading', { name: 'حلقة الإيمان المحدّثة' })).toBeInTheDocument();
    });
    expect(screen.getByText('مسائية')).toBeInTheDocument();
    expect(screen.getByText('خالد محمود')).toBeInTheDocument();
    expect(screen.getByText('زيد علي')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'تعديل الحلقة' })).toBeInTheDocument();

    // Returning to Halaqat list shows updated name & teachers
    fireEvent.click(screen.getByRole('link', { name: 'العودة إلى الحلقات' }));
    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/mushrif/halaqat');
      expect(screen.getByText('أحمد كريم، خالد محمود')).toBeInTheDocument();
    });
  });

  test('New Halaqa creation routes to HalaqaDetail, and Cancel goes cleanly to /mushrif/halaqat', async () => {
    const token = makeFakeJwt({ id: 'm1', role: 'mushrif', must_change_password: false });
    setToken(token);

    let createdHalaqa = null;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input).replace(/^\/api/, '');
      const method = (init.method || 'GET').toUpperCase();
      const body = init.body ? JSON.parse(init.body) : undefined;

      if (method === 'GET' && url === '/auth/me') {
        return new Response(
          JSON.stringify({
            data: { id: 'm1', username: 'mushrif', full_name: 'المشرف', role: 'mushrif', must_change_password: false, is_active: true },
          }),
          { status: 200 },
        );
      }
      if (method === 'GET' && url.startsWith('/users?role=')) {
        return new Response(JSON.stringify({ data: { users: [], total: 0, page: 1, limit: 100 } }), { status: 200 });
      }
      if (method === 'GET' && url.startsWith('/halaqat?page=1')) {
        return new Response(JSON.stringify({ data: { halaqat: createdHalaqa ? [createdHalaqa] : [], total: createdHalaqa ? 1 : 0, page: 1, limit: 100 } }), { status: 200 });
      }
      if (method === 'POST' && url === '/halaqat') {
        createdHalaqa = {
          id: 'h-new',
          name: body.name,
          description: body.description,
          teachers: [],
          students: [],
          created_at: '2026-12-04T10:00:00.000Z',
          updated_at: '2026-12-04T10:00:00.000Z',
        };
        return new Response(JSON.stringify({ data: createdHalaqa }), { status: 201 });
      }
      if (method === 'GET' && url === '/halaqat/h-new') {
        return new Response(JSON.stringify({ data: createdHalaqa }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: `Unexpected ${method} ${url}` }), { status: 404 });
    });

    render(
      <MemoryRouter initialEntries={['/mushrif/halaqat/new']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'حلقة جديدة' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/mushrif/halaqat');
    });

    fireEvent.click(screen.getByRole('link', { name: 'حلقة جديدة' }));
    await waitFor(() => {
      expect(screen.getByLabelText('اسم الحلقة')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText('اسم الحلقة'), { target: { value: 'حلقة الفجر' } });
    fireEvent.change(screen.getByLabelText('وصف الحلقة (اختياري)'), { target: { value: 'حلقة مسائية' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ الحلقة' }));

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/mushrif/halaqat/h-new');
      expect(screen.getByRole('heading', { name: 'حلقة الفجر' })).toBeInTheDocument();
    });
    expect(screen.getByText('حلقة مسائية')).toBeInTheDocument();
  });

  test('HalaqaForm shows localized 409 error on duplicate halaqa name and HalaqaDetail deletes cleanly', async () => {
    const token = makeFakeJwt({ id: 'm1', role: 'mushrif', must_change_password: false });
    setToken(token);

    const halaqa = {
      id: 'h1',
      name: 'حلقة الإيمان',
      description: 'وصف',
      created_at: '2026-12-01T10:00:00.000Z',
      updated_at: '2026-12-01T10:00:00.000Z',
      teachers: [],
      students: [],
    };
    let deleted = false;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input).replace(/^\/api/, '');
      const method = (init.method || 'GET').toUpperCase();

      if (method === 'GET' && url === '/auth/me') {
        return new Response(
          JSON.stringify({
            data: { id: 'm1', username: 'mushrif', full_name: 'المشرف', role: 'mushrif', must_change_password: false, is_active: true },
          }),
          { status: 200 },
        );
      }
      if (method === 'GET' && url === '/halaqat/h1') {
        return new Response(JSON.stringify({ data: halaqa }), { status: 200 });
      }
      if (method === 'GET' && url.startsWith('/users?role=')) {
        return new Response(JSON.stringify({ data: { users: [], total: 0, page: 1, limit: 100 } }), { status: 200 });
      }
      if (method === 'GET' && url.startsWith('/halaqat?page=1')) {
        return new Response(
          JSON.stringify({
            data: {
              halaqat: deleted ? [] : [{ ...halaqa, student_count: 0, teacher_count: 0 }],
              total: deleted ? 0 : 1,
              page: 1,
              limit: 100,
            },
          }),
          { status: 200 },
        );
      }
      if (method === 'PUT' && url === '/halaqat/h1') {
        return new Response(JSON.stringify({ error: 'Halaqa name already exists' }), { status: 409 });
      }
      if (method === 'DELETE' && url === '/halaqat/h1') {
        deleted = true;
        return new Response(JSON.stringify({ data: { message: 'Halaqa deleted', id: 'h1', name: 'حلقة الإيمان' } }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: `Unexpected ${method} ${url}` }), { status: 404 });
    });

    render(
      <MemoryRouter initialEntries={['/mushrif/halaqat/h1/edit']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText('اسم الحلقة')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ الحلقة' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('اسم الحلقة موجود بالفعل');
    });

    // Cancel routes back to HalaqaDetail, then delete redirects to Halaqat list
    fireEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/mushrif/halaqat/h1');
    });

    fireEvent.click(screen.getByRole('button', { name: 'حذف' }));
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد الحذف' }));
    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/mushrif/halaqat');
    });
  });
});
