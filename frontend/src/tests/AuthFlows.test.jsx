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

function mockFetchRoutes(routes) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
    const url = String(input).replace(/^\/api/, '');
    const method = (init.method || 'GET').toUpperCase();
    const key = `${method} ${url}`;
    const handler = routes[key] || routes[url];
    if (!handler) {
      return new Response(JSON.stringify({ error: `Unmocked: ${key}` }), { status: 404 });
    }
    const body = init.body ? JSON.parse(init.body) : undefined;
    const res = typeof handler === 'function' ? await handler(body) : handler;
    return new Response(JSON.stringify(res.body ?? {}), {
      status: res.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('Auth & Routing Flows (S1-01, S1-02)', () => {
  test('S1-01: Mushrif signs in with valid credentials and reaches Halaqa administration', async () => {
    const token = makeFakeJwt({ id: 'u1', role: 'mushrif', must_change_password: false });
    mockFetchRoutes({
      'POST /auth/login': () => ({
        status: 200,
        body: {
          data: {
            token,
            user: {
              id: 'u1',
              username: 'mushrif',
              full_name: 'المشرف العام',
              role: 'mushrif',
              must_change_password: false,
            },
          },
        },
      }),
      'GET /halaqat?page=1&limit=100': {
        status: 200,
        body: { data: { halaqat: [], total: 0, page: 1, limit: 100 } },
      },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('اسم المستخدم'), { target: { value: 'mushrif' } });
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: 'AdminPass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/mushrif/halaqat');
    });
    expect(screen.getByRole('heading', { name: 'إدارة الحلقات' })).toBeInTheDocument();
  });

  test('S1-02: Invalid credentials show clear localized authentication error', async () => {
    mockFetchRoutes({
      'POST /auth/login': {
        status: 401,
        body: { error: 'Invalid username or password' },
      },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));
    expect(screen.getByText('أدخل اسم المستخدم')).toBeInTheDocument();
    expect(screen.getByText('أدخل كلمة المرور')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('اسم المستخدم'), { target: { value: 'mushrif' } });
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('اسم المستخدم أو كلمة المرور غير صحيحة');
    });
  });

  test('401 on protected page clears stale session and redirects to /login without looping', async () => {
    const token = makeFakeJwt({ id: 'u1', role: 'mushrif', must_change_password: false });
    setToken(token);
    mockFetchRoutes({
      'GET /auth/me': {
        status: 200,
        body: {
          data: {
            id: 'u1',
            username: 'mushrif',
            full_name: 'المشرف',
            role: 'mushrif',
            must_change_password: false,
            is_active: true,
          },
        },
      },
      'GET /halaqat?page=1&limit=100': {
        status: 401,
        body: { error: 'Invalid or expired token' },
      },
    });

    render(
      <MemoryRouter initialEntries={['/mushrif/halaqat']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/login');
    });
    expect(screen.getByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
  });

  test('Teacher with must_change_password can change password or log out cleanly without 404 loop', async () => {
    const token = makeFakeJwt({ id: 't1', role: 'teacher', must_change_password: true });
    const freshToken = makeFakeJwt({ id: 't1', role: 'teacher', must_change_password: false });
    setToken(token);
    let changed = false;

    mockFetchRoutes({
      'GET /auth/me': () => ({
        status: 200,
        body: {
          data: {
            id: 't1',
            username: 'teacher1',
            full_name: 'أحمد',
            role: 'teacher',
            must_change_password: !changed,
            is_active: true,
          },
        },
      }),
      'POST /auth/change-password': () => {
        changed = true;
        return {
          status: 200,
          body: { data: { message: 'Password changed successfully', token: freshToken } },
        };
      },
      'GET /halaqat?page=1&limit=100': {
        status: 200,
        body: { data: { halaqat: [], total: 0, page: 1, limit: 100 } },
      },
    });

    render(
      <MemoryRouter initialEntries={['/change-password']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'تغيير كلمة المرور' })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'تسجيل الخروج' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('كلمة المرور الحالية'), { target: { value: '01-12-2026' } });
    fireEvent.change(screen.getByLabelText('كلمة المرور الجديدة'), { target: { value: 'NewPass123!' } });
    fireEvent.change(screen.getByLabelText('تأكيد كلمة المرور الجديدة'), { target: { value: 'NewPass123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'تغيير كلمة المرور' }));

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/teacher/halaqat');
    });
    expect(screen.getByRole('button', { name: 'تسجيل الخروج' })).toBeInTheDocument();
  });

  test('403 must_change_password from protected API updates user state and redirects to /change-password without looping', async () => {
    const token = makeFakeJwt({ id: 'u1', role: 'mushrif', must_change_password: false });
    setToken(token);
    mockFetchRoutes({
      'GET /auth/me': {
        status: 200,
        body: {
          data: {
            id: 'u1',
            username: 'mushrif',
            full_name: 'المشرف',
            role: 'mushrif',
            must_change_password: false,
            is_active: true,
          },
        },
      },
      'GET /halaqat?page=1&limit=100': {
        status: 403,
        body: { error: 'You must change your default password before accessing this resource' },
      },
    });

    render(
      <MemoryRouter initialEntries={['/mushrif/halaqat']}>
        <AuthProvider>
          <AppRoutes />
          <LocationSpy />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('/change-password');
    });
    expect(screen.getByRole('heading', { name: 'تغيير كلمة المرور' })).toBeInTheDocument();
  });
});
