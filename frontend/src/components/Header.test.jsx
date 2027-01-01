import React from "react";
import { ThemeProvider } from "@mui/material";
import { fireEvent, render, screen } from "@testing-library/react";
import { AuthContext } from "@micha.bigler/ui-core-micha";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import Header from "./Header";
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

vi.mock("axios", () => ({
  default: { create: vi.fn(() => axiosInstance) },
}));

const person = (overrides) => ({
  id: 1, username: "u", email: "u@example.test", first_name: "Mira", last_name: "Example", role: "none",
  is_new: false, is_superuser: false, ui_permissions: {}, ...overrides,
});

const collaborator = person({ id: 13, role: "collaborator" });
const admin = person({ id: 11, role: "admin", ui_permissions: { can_view_users: true } });

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname}{location.search}</output>;
}

function renderHeader(user, entry = "/") {
  return render(
    <ThemeProvider theme={theme}>
      <AuthContext.Provider value={{ user, authMethods: {}, login: vi.fn(), logout: vi.fn(), loading: false }}>
        <MemoryRouter initialEntries={[entry]}>
          <Where />
          <Header />
          <Routes>
            <Route path="/" element={<div>home-page</div>} />
            <Route path="/user-management" element={<div>verwaltung-page</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  );
}

const where = () => screen.getByTestId("where").textContent;
const userMenuButton = () => screen.queryByRole("button", { name: new RegExp(i18n.t("UserMenu.TITLE")) });

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage("de");
});

describe("Header: the shared user menu", () => {
  it("shows Home, Login and the language picker to a visitor, and no user menu", () => {
    // A missing translation makes i18n return the key itself, which would pass the queries below.
    expect(i18n.t("UserMenu.TITLE")).not.toBe("UserMenu.TITLE");
    renderHeader(null);
    expect(screen.getByRole("link", { name: i18n.t("Header.HOME") })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: i18n.t("Header.LOGIN") })).toBeInTheDocument();
    expect(screen.getByLabelText(i18n.t("Header.LANGUAGE"))).toBeInTheDocument();
    expect(userMenuButton()).toBeNull();
  });

  it("replaces the account and sign-out buttons by the user menu, and offers no Verwaltung without a right", () => {
    renderHeader(collaborator);
    expect(screen.getByRole("link", { name: i18n.t("Header.HOME") })).toBeInTheDocument();
    expect(screen.getByLabelText(i18n.t("Header.LANGUAGE"))).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: i18n.t("Header.LOGIN") })).toBeNull();
    expect(screen.queryByRole("button", { name: i18n.t("UserMenu.LOGOUT") })).toBeNull();
    expect(screen.queryByRole("button", { name: i18n.t("MyAccount.TITLE") })).toBeNull();

    fireEvent.click(userMenuButton());
    expect(screen.getByRole("menuitem", { name: i18n.t("UserMenu.LOGOUT") })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: i18n.t("PeopleAdmin.TITLE") })).toBeNull();
  });

  it("leads a person with a right for Verwaltung there from the user menu", async () => {
    renderHeader(admin, "/");
    fireEvent.click(userMenuButton());
    fireEvent.click(await screen.findByRole("menuitem", { name: i18n.t("PeopleAdmin.TITLE") }));
    expect(await screen.findByText("verwaltung-page")).toBeInTheDocument();
    expect(where()).toBe("/user-management");
  });
});
