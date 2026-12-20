import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

describe('Sprint 2 Teaching & Learning Flows (S2-01..S2-05)', () => {
  test('Teacher opens assigned halaqa, starts session, saves attendance, adds/deletes Hifz & Murajaa, completes session', async () => {
    const token = makeFakeJwt({ id: 't1', role: 'teacher', must_change_password: false });
    setToken(token);

    let session = null;
    let attendance = [];
    let recitations = [];
    const students = [
      { id: 's1', username: 'omar.s', full_name: 'عمر سعيد', is_active: true, enrolled_at: '2026-12-01T10:00:00.000Z' },
      { id: 's2', username: 'zaid.a', full_name: 'زيد علي', is_active: true, enrolled_at: '2026-12-01T10:00:00.000Z' },
    ];
    const halaqa = {
      id: 'h1',
      name: 'حلقة الإيمان',
      description: 'صباحية',
      created_at: '2026-12-01T10:00:00.000Z',
      updated_at: '2026-12-01T10:00:00.000Z',
      teachers: [{ id: 't1', username: 'ahmed.k', full_name: 'أحمد كريم', is_active: true, assigned_at: '2026-12-01T10:00:00.000Z' }],
      students,
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input).replace(/^\/api/, '');
      const method = (init.method || 'GET').toUpperCase();
      const body = init.body ? JSON.parse(init.body) : undefined;

      if (method === 'GET' && url === '/auth/me') {
        return new Response(JSON.stringify({
          data: { id: 't1', username: 'ahmed.k', full_name: 'أحمد كريم', role: 'teacher', must_change_password: false, is_active: true },
        }), { status: 200 });
      }
      if (method === 'GET' && url.startsWith('/halaqat?page=1')) {
        return new Response(JSON.stringify({
          data: { halaqat: [{ id: 'h1', name: halaqa.name, student_count: 2 }], total: 1, page: 1, limit: 100 },
        }), { status: 200 });
      }
      if (method === 'GET' && url === '/halaqat/h1') {
        return new Response(JSON.stringify({ data: halaqa }), { status: 200 });
      }
      if (method === 'GET' && url === '/halaqat/h1/students') {
        return new Response(JSON.stringify({ data: students }), { status: 200 });
      }
      if (method === 'GET' && url === '/sessions/active/h1') {
        return new Response(JSON.stringify({ data: session?.status === 'active' ? session : null }), { status: 200 });
      }
      if (method === 'GET' && url === '/sessions?halaqa_id=h1') {
        return new Response(JSON.stringify({ data: { sessions: session ? [session] : [], total: session ? 1 : 0, page: 1, limit: 50 } }), { status: 200 });
      }
      if (method === 'POST' && url === '/sessions') {
        session = {
          id: 'sess-1',
          halaqa_id: 'h1',
          teacher_id: 't1',
          halaqa_name: halaqa.name,
          teacher_name: 'أحمد كريم',
          status: 'active',
          started_at: '2026-12-19T09:00:00.000Z',
          ended_at: null,
        };
        attendance = students.map((s) => ({ id: `att-${s.id}`, student_id: s.id, full_name: s.full_name, status: 'not_recorded' }));
        return new Response(JSON.stringify({ data: session }), { status: 201 });
      }
      if (method === 'GET' && url === '/sessions/sess-1') {
        return new Response(JSON.stringify({ data: session }), { status: 200 });
      }
      if (method === 'GET' && url === '/attendance/sessions/sess-1/attendance') {
        return new Response(JSON.stringify({ data: attendance }), { status: 200 });
      }
      if (method === 'POST' && url === '/attendance/sessions/sess-1/attendance/bulk') {
        attendance = attendance.map((a) => {
          const hit = body.entries.find((e) => e.student_id === a.student_id);
          return hit ? { ...a, status: hit.status } : a;
        });
        return new Response(JSON.stringify({ data: { updated: attendance, errors: [] } }), { status: 200 });
      }
      if (method === 'GET' && url === '/recitations/session/sess-1') {
        return new Response(JSON.stringify({ data: { entries: recitations, total: recitations.length, page: 1, limit: 50 } }), { status: 200 });
      }
      if (method === 'POST' && url === '/recitations') {
        const entry = {
          id: `rec-${recitations.length + 1}`,
          ...body,
          recorded_by: 't1',
          created_at: '2026-12-19T09:15:00.000Z',
        };
        recitations = [entry, ...recitations];
        return new Response(JSON.stringify({ data: entry }), { status: 201 });
      }
      if (method === 'DELETE' && url.startsWith('/recitations/rec-')) {
        const id = url.split('/').pop();
        recitations = recitations.filter((r) => r.id !== id);
        return new Response(JSON.stringify({ data: { message: 'تم حذف سجل التلاوة', id } }), { status: 200 });
      }
      if (method === 'POST' && url === '/sessions/sess-1/complete') {
        session = { ...session, status: 'completed', ended_at: '2026-12-19T10:30:00.000Z' };
        return new Response(JSON.stringify({ data: session }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: `Unexpected ${method} ${url}` }), { status: 404 });
    });

    render(
      <MemoryRouter initialEntries={['/teacher/halaqat']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    // S2-01: Teacher sees assigned halaqa and navigates to details
    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'حلقة الإيمان' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('link', { name: 'فتح الحلقة' }));

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/teacher/halaqat/h1');
      expect(screen.getByText('عمر سعيد')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'بدء جلسة جديدة' })).toBeInTheDocument();
    });
    // Teacher must NOT see Mushrif Edit/Delete controls
    expect(screen.queryByRole('link', { name: 'تعديل الحلقة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();

    // S2-02: Start session
    fireEvent.click(screen.getByRole('button', { name: 'بدء جلسة جديدة' }));
    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/teacher/session/sess-1');
      expect(screen.getByRole('heading', { name: 'مساحة الجلسة' })).toBeInTheDocument();
    });

    // S2-03: Mark attendance and save
    const omarGroup = screen.getByRole('group', { name: 'حضور عمر سعيد' });
    fireEvent.click(within(omarGroup).getByRole('button', { name: 'حاضر' }));
    fireEvent.click(screen.getByRole('button', { name: 'حفظ الحضور' }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('تم حفظ الحضور');
    });

    // S2-04: Add Hifz entry (student name should appear immediately without reload!)
    const form = screen.getByRole('form', { name: 'نموذج الحفظ والمراجعة' });
    fireEvent.change(within(form).getByLabelText('الطالب'), { target: { value: 's1' } });
    fireEvent.change(within(form).getByLabelText('السورة'), { target: { value: '2' } });
    fireEvent.change(within(form).getByLabelText('من آية'), { target: { value: '1' } });
    fireEvent.change(within(form).getByLabelText('إلى آية'), { target: { value: '5' } });
    fireEvent.click(within(form).getByRole('button', { name: 'حفظ السجل' }));
    await waitFor(() => {
      expect(within(form).getByRole('status')).toHaveTextContent('تم حفظ السجل');
    });

    // Add Murajaa entry
    fireEvent.click(within(form).getByRole('button', { name: 'مراجعة' }));
    fireEvent.change(within(form).getByLabelText('السورة'), { target: { value: '1' } });
    fireEvent.change(within(form).getByLabelText('من آية'), { target: { value: '1' } });
    fireEvent.change(within(form).getByLabelText('إلى آية'), { target: { value: '7' } });
    fireEvent.click(within(form).getByRole('button', { name: 'حفظ السجل' }));

    await waitFor(() => {
      const table = screen.getByRole('table');
      expect(within(table).getByText('حفظ')).toBeInTheDocument();
      expect(within(table).getByText('مراجعة')).toBeInTheDocument();
      expect(within(table).getByText('البقرة')).toBeInTheDocument();
      expect(within(table).getByText('الفاتحة')).toBeInTheDocument();
      expect(within(table).getAllByText('عمر سعيد')).toHaveLength(2);
    });

    // Delete one entry
    const deleteButtons = within(screen.getByRole('table')).getAllByRole('button', { name: 'حذف' });
    fireEvent.click(deleteButtons[0]);
    await waitFor(() => {
      expect(within(screen.getByRole('table')).getAllByRole('button', { name: 'حذف' })).toHaveLength(1);
    });

    // Complete session -> read-only completed state
    fireEvent.click(screen.getByRole('button', { name: 'إنهاء الجلسة' }));
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد الإنهاء' }));
    await waitFor(() => {
      expect(screen.getByText('منتهية')).toBeInTheDocument();
      expect(screen.queryByRole('form', { name: 'نموذج الحفظ والمراجعة' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'إنهاء الجلسة' })).not.toBeInTheDocument();
    });
  });

  test('Teacher HalaqaDetails shows Continue Session when activeSessionId exists, and 0-student session finishes cleanly', async () => {
    const token = makeFakeJwt({ id: 't1', role: 'teacher', must_change_password: false });
    setToken(token);

    let bulkCalled = false;
    const session = {
      id: 'sess-active',
      halaqa_id: 'h1',
      teacher_id: 't1',
      halaqa_name: 'حلقة الفجر',
      teacher_name: 'أحمد كريم',
      status: 'active',
      started_at: '2026-12-19T08:00:00.000Z',
      ended_at: null,
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input).replace(/^\/api/, '');
      const method = (init.method || 'GET').toUpperCase();
      if (method === 'GET' && url === '/auth/me') {
        return new Response(JSON.stringify({
          data: { id: 't1', username: 'ahmed.k', full_name: 'أحمد كريم', role: 'teacher', must_change_password: false, is_active: true },
        }), { status: 200 });
      }
      if (method === 'GET' && url === '/halaqat/h1') {
        return new Response(JSON.stringify({
          data: { id: 'h1', name: 'حلقة الفجر', description: '', teachers: [], students: [] },
        }), { status: 200 });
      }
      if (method === 'GET' && url === '/sessions/active/h1') {
        return new Response(JSON.stringify({ data: session }), { status: 200 });
      }
      if (method === 'GET' && url === '/sessions?halaqa_id=h1') {
        return new Response(JSON.stringify({ data: { sessions: [session], total: 1, page: 1, limit: 50 } }), { status: 200 });
      }
      if (method === 'GET' && url === '/sessions/sess-active') {
        return new Response(JSON.stringify({ data: session }), { status: 200 });
      }
      if (method === 'GET' && url === '/attendance/sessions/sess-active/attendance') {
        return new Response(JSON.stringify({ data: [] }), { status: 200 });
      }
      if (method === 'GET' && url === '/recitations/session/sess-active') {
        return new Response(JSON.stringify({ data: { entries: [], total: 0, page: 1, limit: 50 } }), { status: 200 });
      }
      if (method === 'GET' && url === '/halaqat/h1/students') {
        return new Response(JSON.stringify({ data: [] }), { status: 200 });
      }
      if (method === 'POST' && url === '/attendance/sessions/sess-active/attendance/bulk') {
        bulkCalled = true;
        return new Response(JSON.stringify({ error: 'entries must be a non-empty array' }), { status: 400 });
      }
      if (method === 'POST' && url === '/sessions/sess-active/complete') {
        return new Response(JSON.stringify({ data: { ...session, status: 'completed', ended_at: '2026-12-19T09:00:00.000Z' } }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: `Unexpected ${method} ${url}` }), { status: 404 });
    });

    render(
      <MemoryRouter initialEntries={['/teacher/halaqat/h1']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'متابعة الجلسة' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('link', { name: 'متابعة الجلسة' }));
    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/teacher/session/sess-active');
    });
    fireEvent.click(screen.getByRole('button', { name: 'إنهاء الجلسة' }));
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد الإنهاء' }));
    await waitFor(() => {
      expect(bulkCalled).toBe(false);
    });
  });

  test('S2-05: Mushrif reviews student and teacher attendance and Teacher is blocked from /mushrif routes', async () => {
    const token = makeFakeJwt({ id: 'm1', role: 'mushrif', must_change_password: false });
    setToken(token);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input).replace(/^\/api/, '');
      const method = (init.method || 'GET').toUpperCase();
      if (method === 'GET' && url === '/auth/me') {
        return new Response(JSON.stringify({
          data: { id: 'm1', username: 'mushrif', full_name: 'المشرف', role: 'mushrif', must_change_password: false, is_active: true },
        }), { status: 200 });
      }
      if (method === 'GET' && url.startsWith('/halaqat?page=1')) {
        return new Response(JSON.stringify({
          data: { halaqat: [{ id: 'h1', name: 'حلقة الإيمان' }], total: 1, page: 1, limit: 100 },
        }), { status: 200 });
      }
      if (method === 'GET' && url === '/sessions') {
        return new Response(JSON.stringify({
          data: { sessions: [{ id: 'sess-1', halaqa_name: 'حلقة الإيمان', started_at: '2026-12-19T09:00:00.000Z' }], total: 1, page: 1, limit: 50 },
        }), { status: 200 });
      }
      if (method === 'GET' && url === '/attendance/sessions/sess-1/attendance') {
        return new Response(JSON.stringify({
          data: [{ id: 'a1', student_id: 's1', full_name: 'عمر سعيد', status: 'present' }],
        }), { status: 200 });
      }
      if (method === 'GET' && url === '/attendance/teacher-attendance') {
        return new Response(JSON.stringify({
          data: {
            attendance: [{ id: 'ta1', teacher_id: 't1', full_name: 'أحمد كريم', attendance_date: '2026-12-19', status: 'present' }],
            total: 1,
            page: 1,
            limit: 50,
          },
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: `Unexpected ${method} ${url}` }), { status: 404 });
    });

    render(
      <MemoryRouter initialEntries={['/mushrif/attendance']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('عمر سعيد')).toBeInTheDocument();
      expect(screen.getByText('حاضر')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'المعلمون' }));
    await waitFor(() => {
      expect(screen.getByText('أحمد كريم')).toBeInTheDocument();
    });
  });

  test('Teacher unknown route shows NotFound and /mushrif route redirects to /unauthorized', async () => {
    const token = makeFakeJwt({ id: 't1', role: 'teacher', must_change_password: false });
    setToken(token);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({
      data: { id: 't1', username: 'ahmed.k', full_name: 'أحمد كريم', role: 'teacher', must_change_password: false, is_active: true },
    }), { status: 200 }));

    const { unmount } = render(
      <MemoryRouter initialEntries={['/teacher/unknown-page']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'الصفحة غير موجودة' })).toBeInTheDocument();
    });
    unmount();

    render(
      <MemoryRouter initialEntries={['/mushrif/attendance']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/unauthorized');
    });
  });
});
