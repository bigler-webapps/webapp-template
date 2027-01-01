import React from "react";
import { ThemeProvider } from "@mui/material";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { axiosInstance, spy } = vi.hoisted(() => ({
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
  spy: { mounts: 0 },
}));

vi.mock("axios", () => ({
  default: { create: vi.fn(() => axiosInstance) },
}));

// The shared people page is the real one; it is wrapped only to count how often it mounts.
vi.mock("@micha.bigler/ui-core-micha", async () => {
  const actual = await vi.importActual("@micha.bigler/ui-core-micha");
  return {
    ...actual,
    PeoplePage: (props) => {
      spy.mounts += 1;
      return <actual.PeoplePage {...props} />;
    },
  };
});

import { AuthContext } from "@micha.bigler/ui-core-micha";
import i18n from "../../i18n";
import theme from "../theme";
import Administration from "./Administration";
import { hasAdministrationRight } from "./administrationRights";

const ALL_PEOPLE_FLAGS = {
  can_view_users: true,
  can_send_invites: true,
  can_view_auth_policy: true,
  can_view_support: true,
};

const person = (overrides) => ({
  id: 1, username: "u", email: "u@example.test", first_name: "", last_name: "", role: "none", is_active: true, ...overrides,
});

const viewers = {
  supervisor: person({ id: 10, first_name: "Sam", last_name: "Super", email: "sam@example.test", role: "supervisor", ui_permissions: ALL_PEOPLE_FLAGS }),
  admin: person({ id: 11, first_name: "Ada", last_name: "Admin", email: "ada@example.test", role: "admin", ui_permissions: ALL_PEOPLE_FLAGS }),
  superuser: person({ id: 12, first_name: "Sue", last_name: "Root", email: "sue@example.test", role: "none", is_superuser: true }),
  collaborator: person({ id: 13, first_name: "Cora", last_name: "Collab", email: "cora@example.test", role: "collaborator", ui_permissions: {} }),
  none: person({ id: 14, first_name: "Nina", last_name: "None", email: "nina@example.test", role: "none" }),
};

const withRights = (ui_permissions) => person({ id: 30, first_name: "Rae", last_name: "Rights", email: "rae@example.test", ui_permissions });

const others = [
  person({ id: 21, first_name: "Lena", last_name: "Lower", email: "lena@example.test", role: "collaborator" }),
  person({ id: 22, first_name: "Hugo", last_name: "Higher", email: "hugo@example.test", role: "admin" }),
];

// A list the shared page reads as a page of results; other reads get the same neutral body.
const listBody = (users) => Object.assign([...users], { results: users, count: users.length, next: null, previous: null });

const POLICY = { allow_admin_invite: true, allow_self_signup_access_code: false, allow_self_signup_qr: false };

function answerReads(viewer) {
  axiosInstance.get.mockImplementation((url) => {
    const path = String(url);
    if (/\/users\/current\/?(\?|$)/.test(path)) return Promise.resolve({ data: viewer });
    if (/\/users\/?(\?|$)/.test(path)) return Promise.resolve({ data: listBody([viewer, ...others]) });
    if (/auth-policy/.test(path)) return Promise.resolve({ data: POLICY });
    return Promise.resolve({ data: listBody([]) });
  });
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname}{location.search}</output>;
}

function renderAt(entry, viewer, { loading = false } = {}) {
  answerReads(viewer);
  return render(
    <ThemeProvider theme={theme}>
      <AuthContext.Provider value={{ user: viewer, loading, login: vi.fn(), logout: vi.fn() }}>
        <MemoryRouter initialEntries={[entry]}>
          <Where />
          <Routes>
            <Route path="/user-management" element={<Administration />} />
            <Route path="/account" element={<div>mein-konto-page</div>} />
            <Route path="/welcome" element={<div>welcome-page</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  );
}

const where = () => screen.getByTestId("where").textContent;
const tabNames = () => screen.queryAllByRole("tab").map((tab) => tab.textContent);
const inviteFieldLabel = () => i18n.t("PeopleAdmin.ADDRESSES_LABEL");

beforeEach(async () => {
  vi.clearAllMocks();
  spy.mounts = 0;
  await i18n.changeLanguage("de");
});

describe("Verwaltung: who has a right", () => {
  it.each([
    ["a supervisor", viewers.supervisor, true],
    ["an admin", viewers.admin, true],
    ["a superuser", viewers.superuser, true],
    ["a person with only the right to view support", withRights({ can_view_support: true }), true],
    ["a collaborator", viewers.collaborator, false],
    ["a person without a role", viewers.none, false],
    ["nobody", null, false],
  ])("hasAdministrationRight for %s is %s", (_name, viewer, expected) => {
    expect(hasAdministrationRight(viewer)).toBe(expected);
  });

  it("shows Personen, Anmelderegeln and Support to a supervisor, in that order", async () => {
    renderAt("/user-management", viewers.supervisor);
    await screen.findByRole("tab", { name: "Personen" });
    expect(tabNames()).toEqual(["Personen", "Anmelderegeln", "Support"]);
    expect(where()).toBe("/user-management");
  });

  it.each([
    ["the right to view people", { can_view_users: true }, ["Personen"]],
    ["the right to view sign-in rules", { can_view_auth_policy: true }, ["Anmelderegeln"]],
    ["the right to view support", { can_view_support: true }, ["Support"]],
  ])("shows only the tab for %s", async (_name, flags, expected) => {
    renderAt("/user-management", withRights(flags));
    await screen.findAllByRole("tab");
    expect(tabNames()).toEqual(expected);
  });

  it.each([
    ["a collaborator", viewers.collaborator],
    ["a person without a role", viewers.none],
    ["a visitor as the component sees it", null],
  ])("leads %s to Mein Konto, mounts no page and reads nothing", async (_name, viewer) => {
    renderAt("/user-management?tab=people", viewer);
    expect(await screen.findByText("mein-konto-page")).toBeInTheDocument();
    expect(where()).toBe("/account");
    expect(spy.mounts).toBe(0);
    expect(axiosInstance.get).not.toHaveBeenCalled();
  });

  it("leads a person who has not finished the welcome to it, before the page mounts", async () => {
    renderAt("/user-management", { ...viewers.admin, is_new: true });
    expect(await screen.findByText("welcome-page")).toBeInTheDocument();
    expect(where()).toBe("/welcome");
    expect(spy.mounts).toBe(0);
    expect(axiosInstance.get).not.toHaveBeenCalled();
  });

  it("shows nothing, and does not redirect, while the account is still being read", () => {
    renderAt("/user-management", viewers.none, { loading: true });
    expect(where()).toBe("/user-management");
    expect(screen.queryByText("mein-konto-page")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(spy.mounts).toBe(0);
    expect(axiosInstance.get).not.toHaveBeenCalled();
  });
});

describe("Verwaltung: own row and higher rank", () => {
  const deleteButton = () => screen.queryByRole("button", { name: i18n.t("PeopleAdmin.DELETE_PERSON") });
  const saveButton = () => screen.queryByRole("button", { name: i18n.t("Common.SAVE") });

  // Only the opened person's panel has a close button ("Schliessen", or "Abbrechen" where the person can be edited),
  // so the checks for missing actions run on an open panel.
  async function openPerson(name, email) {
    fireEvent.click(await screen.findByText(name));
    const closing = new RegExp(`^(${i18n.t("Common.CANCEL")}|${i18n.t("PeopleAdmin.CLOSE")})$`);
    expect((await screen.findAllByRole("button", { name: closing })).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getAllByText(email).length).toBeGreaterThan(0));
  }

  it("lets an admin delete a person of lower rank", async () => {
    renderAt("/user-management", viewers.admin);
    await openPerson("Lena Lower", "lena@example.test");
    expect(deleteButton()).not.toBeNull();
  });

  it.each([
    ["an admin", viewers.admin, "Ada Admin", "ada@example.test"],
    ["a supervisor", viewers.supervisor, "Sam Super", "sam@example.test"],
  ])("offers %s no deletion of the own row", async (_name, viewer, ownName, ownEmail) => {
    renderAt("/user-management", viewer);
    await openPerson(ownName, ownEmail);
    expect(deleteButton()).toBeNull();
  });

  it("offers a supervisor no action on a person above their rank", async () => {
    renderAt("/user-management", viewers.supervisor);
    await openPerson("Hugo Higher", "hugo@example.test");
    expect(deleteButton()).toBeNull();
    expect(saveButton()).toBeNull();
  });

  it("offers a supervisor no action on a person below their rank either", async () => {
    renderAt("/user-management", viewers.supervisor);
    await openPerson("Lena Lower", "lena@example.test");
    expect(deleteButton()).toBeNull();
    expect(saveButton()).toBeNull();
  });
});

describe("Verwaltung: former tabs of the old page", () => {
  it.each([
    ["/user-management", "Personen"],
    ["/user-management?tab=people", "Personen"],
    ["/user-management?tab=rules", "Anmelderegeln"],
    ["/user-management?tab=support", "Support"],
    ["/user-management?tab=unknown", "Personen"],
  ])("opens %s on the tab %s", async (entry, name) => {
    renderAt(entry, viewers.admin);
    expect(await screen.findByRole("tab", { name, selected: true })).toBeInTheDocument();
  });

  it.each([
    ["/user-management?tab=people&invite=1", true],
    ["/user-management?tab=people", false],
    ["/user-management?tab=rules&invite=1", false],
  ])("opens the invitation for %s: %s", async (entry, open) => {
    renderAt(entry, viewers.admin);
    await screen.findAllByRole("tab");
    if (open) {
      expect((await screen.findAllByText(inviteFieldLabel())).length).toBeGreaterThan(0);
    } else {
      expect(screen.queryAllByText(inviteFieldLabel())).toHaveLength(0);
    }
  });
});
