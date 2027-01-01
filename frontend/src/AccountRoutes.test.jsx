import React from 'react';

import { ThemeProvider } from '@mui/material';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';
import i18n from './i18n';
import theme from './theme';

// The signed-in person the current-user question answers with; null answers 401 (a visitor).
const { axiosInstance, session } = vi.hoisted(() => ({
  axiosInstance: {
    delete: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
  session: { user: null },
}));

// Only the network is mocked; the shared pages and the app's routes are real.
vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => axiosInstance),
  },
}));

// The header has its own tests; here only the routes matter.
vi.mock('./components/Header', () => ({ default: () => null }));

const baseUser = {
  id: 7,
  username: 'mira',
  email: 'mira@example.test',
  first_name: 'Mira',
  last_name: 'Example',
  language: 'de',
  is_new: false,
  is_superuser: false,
  role: 'none',
  ui_permissions: {},
};

const collaborator = { ...baseUser, id: 13, role: 'collaborator' };

// Reads about other people: the list of users, the sign-in rules and the support requests.
const peopleReads = () => axiosInstance.get.mock.calls
  .map(([url]) => String(url))
  .filter((url) => /\/users\/?(\?|$)/.test(url) || /auth-policy|\/support\//.test(url));

function renderAt(entry, user) {
  session.user = user;
  window.history.pushState({}, '', entry);
  return render(
    <ThemeProvider theme={theme}>
      <App />
    </ThemeProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  axiosInstance.get.mockImplementation((url) => {
    if (/\/users\/current\/?(\?|$)/.test(String(url))) {
      return session.user
        ? Promise.resolve({ data: session.user })
        : Promise.reject(Object.assign(new Error('Unauthorized'), { response: { status: 401 } }));
    }
    return Promise.resolve({ data: {} });
  });
  await i18n.changeLanguage('de');
});

describe('account addresses for a visitor', () => {
  it.each([
    ['/account'],
    ['/user-management'],
    ['/user-management?tab=people'],
  ])('leads a visitor from %s to the sign-in page, and loads nothing about people', async (entry) => {
    const { container } = renderAt(entry, null);
    await waitFor(() => expect(window.location.pathname).toBe('/login'));
    await waitFor(() => expect(container.querySelector('input[type="password"]')).not.toBeNull());
    expect(peopleReads()).toEqual([]);
  });
});

describe('account addresses for a person', () => {
  it('leads a person without a right from Verwaltung to Mein Konto, and loads nothing about people', async () => {
    renderAt('/user-management?tab=people', collaborator);
    expect(await screen.findByRole('heading', { level: 1, name: i18n.t('MyAccount.TITLE') })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/account');
    expect(peopleReads()).toEqual([]);
  });

  it('leads the former profile address to Mein Konto', async () => {
    renderAt('/profile', baseUser);
    expect(await screen.findByRole('heading', { level: 1, name: i18n.t('MyAccount.TITLE') })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/account');
  });

  it('leads the former password address to the password row of Mein Konto', async () => {
    renderAt('/change-password', baseUser);
    expect(await screen.findByRole('region', { name: i18n.t('MyAccount.ROW_PASSWORD') })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/account');
    expect(window.location.search).toBe('?row=password');
  });
});
