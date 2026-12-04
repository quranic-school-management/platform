import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { setToken } from '../api/client.js';

afterEach(() => {
  cleanup();
  setToken(null);
  sessionStorage.clear();
  vi.restoreAllMocks();
});
