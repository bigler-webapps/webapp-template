import React from "react";
import { ThemeProvider } from "@mui/material";
import { render, screen } from "@testing-library/react";
import { AuthContext } from "@micha.bigler/ui-core-micha";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AccountHubPage from "./AccountHubPage";
import i18n from "../../i18n";
import theme from "../theme";

const { axiosInstance } = vi.hoisted(() => ({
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
}));

// Only the network is mocked; the shared account page is the real one.
vi.mock("axios", () => ({
  default: { create: vi.fn(() => axiosInstance) },
}));

// The authentication methods the shared AuthProvider starts from (its defaults, as the server answers them).
const AUTH_METHODS = {
  password_change: true,
  social_login: true,
  social_providers: ["google", "microsoft"],
  passkeys_manage: true,
  mfa_enabled: true,
  mfa_totp: true,
};

const baseUser = {
  id: 7,
  username: "mira",
  email: "mira@example.test",
  first_name: "Mira",
  last_name: "Example",
  language: "de",
  role: "none",
  is_new: false,
  is_superuser: false,
  ui_permissions: {},
};

const supervisor = {
  ...baseUser,
  role: "supervisor",
  ui_permissions: {
    can_view_users: true,
    can_send_invites: true,
    can_view_auth_policy: true,
    can_view_support: true,
  },
};

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname}{location.search}</output>;
}

function renderAt(entry, user = baseUser) {
  return render(
    <ThemeProvider theme={theme}>
      <AuthContext.Provider
        value={{ user, authMethods: AUTH_METHODS, login: vi.fn(), logout: vi.fn(), loading: false }}
      >
        <MemoryRouter initialEntries={[entry]}>
          <Where />
          <Routes>
            <Route path="/account" element={<AccountHubPage />} />
            <Route path="/welcome" element={<div>welcome-page</div>} />
            <Route path="/user-management" element={<div>verwaltung-page</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  );
}

const where = () => screen.getByTestId("where").textContent;

// Reads about other people: the list of users, the sign-in rules and the support requests.
const peopleReads = () => axiosInstance.get.mock.calls
  .map(([url]) => String(url))
  .filter((url) => /\/users\/?(\?|$)/.test(url) || /auth-policy|\/support\//.test(url));

beforeEach(async () => {
  vi.clearAllMocks();
  axiosInstance.get.mockResolvedValue({ data: {} });
  await i18n.changeLanguage("de");
});

describe("Mein Konto: shows only what a person sets for themself", () => {
  it.each([
    ["a person", baseUser],
    ["a supervisor", supervisor],
  ])("shows no people management to %s, and requests no data about other people", async (_name, user) => {
    renderAt("/account", user);
    expect(await screen.findByRole("heading", { level: 1, name: i18n.t("MyAccount.TITLE") })).toBeInTheDocument();
    for (const key of ["PeopleAdmin.TITLE", "PeopleAdmin.TAB_PEOPLE", "Rules.TAB_RULES"]) {
      // A missing translation makes i18n return the key itself, which would pass the check below.
      expect(i18n.t(key)).not.toBe(key);
      expect(screen.queryByText(i18n.t(key))).toBeNull();
    }
    expect(screen.queryByRole("tab")).toBeNull();
    expect(peopleReads()).toEqual([]);
    expect(where()).toBe("/account");
  });

  it("leads a new person to the welcome page first, whatever the query says", () => {
    renderAt("/account?tab=users", { ...baseUser, is_new: true });
    expect(screen.getByText("welcome-page")).toBeInTheDocument();
    expect(where()).toBe("/welcome");
  });
});

describe("Mein Konto: the row a link asks for is open", () => {
  it.each([
    ["/account?tab=security", "MyAccount.ROW_PASSWORD"],
    ["/account?from=recovery", "MyAccount.ROW_TWO_FACTOR"],
    ["/account?from=weak_login", "MyAccount.ROW_TWO_FACTOR"],
  ])("opens the row of %s", async (entry, rowKey) => {
    renderAt(entry);
    expect(await screen.findByRole("region", { name: i18n.t(rowKey) })).toBeInTheDocument();
    // The page stays on the address it was given; the shared page opens the row from the query.
    expect(where()).toBe(entry);
  });

  it.each([
    ["recovery", "MyAccount.RECOVERY_WARNING"],
    ["weak_login", "MyAccount.WEAK_LOGIN_WARNING"],
  ])("says why the person was sent here for ?from=%s", async (from, key) => {
    renderAt(`/account?from=${from}`);
    expect(await screen.findByText(i18n.t(key))).toBeInTheDocument();
    // A missing translation makes i18n return the key itself, which would pass the check above.
    expect(i18n.t(key)).not.toBe(key);
  });
});

describe("Mein Konto: former addresses of the old page lead on", () => {
  it.each([
    ["/account?tab=users", "/user-management?tab=people"],
    ["/account?tab=invite", "/user-management?tab=people&invite=1"],
    ["/account?tab=bulk-invite-csv", "/user-management?tab=people&invite=1"],
    ["/account?tab=access", "/user-management?tab=rules"],
    ["/account?tab=support", "/user-management?tab=support"],
  ])("leads %s to %s", async (entry, target) => {
    renderAt(entry);
    expect(await screen.findByText("verwaltung-page")).toBeInTheDocument();
    expect(where()).toBe(target);
  });
});
