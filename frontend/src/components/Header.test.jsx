import React from "react";
import { ThemeProvider } from "@mui/material";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

function renderHeader(user, entry = "/", { login = vi.fn(), logout = vi.fn() } = {}) {
  return render(
    <ThemeProvider theme={theme}>
      <AuthContext.Provider value={{ user, authMethods: {}, login, logout, loading: false }}>
        <MemoryRouter initialEntries={[entry]}>
          <Where />
          <Header />
          <Routes>
            <Route path="/" element={<div>home-page</div>} />
            <Route path="/user-management" element={<div>verwaltung-page</div>} />
            <Route path="/login" element={<div>login-page</div>} />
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

  it("signs out from the user menu and ends on /login", async () => {
    const logout = vi.fn().mockResolvedValue(undefined);
    renderHeader(collaborator, "/", { logout });
    fireEvent.click(userMenuButton());
    fireEvent.click(await screen.findByRole("menuitem", { name: i18n.t("UserMenu.LOGOUT") }));
    expect(await screen.findByText("login-page")).toBeInTheDocument();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(where()).toBe("/login");
  });
});

describe("Header: the language picker", () => {
  const chooseEnglish = async () => {
    fireEvent.mouseDown(screen.getByRole("combobox"));
    fireEvent.click(await screen.findByRole("option", { name: "EN" }));
  };
  const expectEnglish = async () => {
    expect(await screen.findByRole("link", { name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveTextContent("EN");
  };

  it("changes the shown language for a visitor without saving it", async () => {
    renderHeader(null);
    await chooseEnglish();
    await expectEnglish();
    expect(axiosInstance.patch).not.toHaveBeenCalled();
  });

  it("changes the shown language and saves it for a signed-in person", async () => {
    const saved = person({ id: 13, role: "collaborator", language: "en" });
    axiosInstance.patch.mockResolvedValue({ data: saved });
    const login = vi.fn();
    renderHeader(collaborator, "/", { login });
    await chooseEnglish();
    await expectEnglish();
    await waitFor(() => expect(login).toHaveBeenCalledWith(saved));
    expect(axiosInstance.patch).toHaveBeenCalledTimes(1);
    expect(axiosInstance.patch).toHaveBeenCalledWith(expect.stringMatching(/\/users\/current\/$/), { language: "en" });
  });
});
