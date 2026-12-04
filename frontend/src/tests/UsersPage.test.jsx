import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import { AuthProvider } from '../api/AuthContext.jsx';
import { setToken } from '../api/client.js';
import { AppRoutes } from '../App.jsx';

function makeFakeJwt(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.sig`;
}

describe('Mushrif Users Page (S1-03)', () => {
  test('Creates Teacher & Student, displays exact DD-MM-YYYY without UTC shift, and keeps credentials on enrollment warning', async () => {
    const token = makeFakeJwt({ id: 'm1', role: 'mushrif', must_change_password: false });
    setToken(token);

    const teachers = [
      {
        id: 't1',
        username: 'sprint1',
        full_name: 'SPRINT1',
        role: 'teacher',
        is_active: true,
        date_of_birth: '2026-12-01',
        must_change_password: true,
      },
    ];
    const students = [];
    const halaqat = [{ id: 'h1', name: 'حلقة الإيمان', student_count: 0, teacher_count: 0, teachers: [] }];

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
      if (method === 'GET' && url.startsWith('/users?role=teacher')) {
        return new Response(JSON.stringify({ data: { users: teachers, total: teachers.length, page: 1, limit: 100 } }), { status: 200 });
      }
      if (method === 'GET' && url.startsWith('/users?role=student')) {
        return new Response(JSON.stringify({ data: { users: students, total: students.length, page: 1, limit: 100 } }), { status: 200 });
      }
      if (method === 'GET' && url.startsWith('/halaqat?page=1')) {
        return new Response(JSON.stringify({ data: { halaqat, total: halaqat.length, page: 1, limit: 100 } }), { status: 200 });
      }
      if (method === 'POST' && url === '/users') {
        const created = {
          id: 's-new',
          username: 'omar.s',
          full_name: body.full_name,
          role: body.role,
          is_active: true,
          date_of_birth: body.date_of_birth,
          must_change_password: true,
        };
        if (body.role === 'student') students.push(created);
        else teachers.push(created);
        return new Response(
          JSON.stringify({ data: { user: created, default_password: '15-03-2010' } }),
          { status: 201 },
        );
      }
      if (method === 'POST' && url === '/halaqat/h1/students') {
        return new Response(JSON.stringify({ error: 'Halaqa not found' }), { status: 404 });
      }
      return new Response(JSON.stringify({ error: `Unexpected ${method} ${url}` }), { status: 404 });
    });

    render(
      <MemoryRouter initialEntries={['/mushrif/users']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    // Table renders exact DD-MM-YYYY for 2026-12-01 (not 30-11-2026)
    await waitFor(() => {
      expect(screen.getByText('01-12-2026')).toBeInTheDocument();
    });

    // Switch to Students tab and open Add Student modal
    fireEvent.click(screen.getByRole('button', { name: 'الطلاب وأولياء الأمور' }));
    fireEvent.click(screen.getByRole('button', { name: 'إضافة طالب' }));

    // Submit empty -> validation errors under respective fields
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));
    expect(screen.getByText('الاسم مطلوب')).toBeInTheDocument();
    expect(screen.getByText('تاريخ الميلاد مطلوب')).toBeInTheDocument();

    // Fill student + select halaqa whose enrollment fails -> credentials modal STILL shows
    fireEvent.change(screen.getByLabelText('الاسم الكامل'), { target: { value: 'عمر سعيد' } });
    fireEvent.change(screen.getByLabelText('تاريخ الميلاد (كلمة المرور المؤقتة)'), { target: { value: '2010-03-15' } });
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'حلقة الإيمان' })).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText('الحلقة (اختياري)'), { target: { value: 'h1' } });
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('omar.s')).toBeInTheDocument();
    expect(dialog.getByText('15-03-2010')).toBeInTheDocument();
    expect(dialog.getByText(/تم إنشاء الحساب/)).toBeInTheDocument();
    expect(screen.getAllByText('omar.s').length).toBe(2);
    expect(screen.getAllByText('15-03-2010').length).toBe(2);
  });
});
