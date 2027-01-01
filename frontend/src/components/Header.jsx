import React, { useContext, useMemo } from "react";

import {
  AppBar,
  Button,
  FormControl,
  MenuItem,
  Select,
  Toolbar,
  Typography,
} from "@mui/material";
import {
  AuthContext,
  UserMenu,
  useAccountLanguage,
} from "@micha.bigler/ui-core-micha";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useNavigate } from "react-router-dom";

import { hasAdministrationRight } from "../pages/administrationRights";

const LANGUAGE_OPTIONS = [
  { code: "de", label: "DE" },
  { code: "en", label: "EN" },
  { code: "fr", label: "FR" },
];

const Header = () => {
  const { t } = useTranslation();
  const auth = useContext(AuthContext);
  const { logout, user } = auth;
  const navigate = useNavigate();
  const { language, changeLanguage } = useAccountLanguage();

  // The shared menu signs out without leaving the page; a sign-out from it ends on /login.
  const menuAuth = useMemo(
    () => ({
      ...auth,
      logout: async () => {
        await logout();
        navigate("/login");
      },
    }),
    [auth, logout, navigate],
  );

  const menuItems = hasAdministrationRight(user)
    ? [{ id: "administration", label: t("PeopleAdmin.TITLE"), onSelect: () => navigate("/user-management") }]
    : [];

  return (
    <AppBar position="static">
      <Toolbar sx={{ gap: 1.5 }}>
        <Typography
          component={RouterLink}
          sx={{ color: "inherit", flexGrow: 1, textDecoration: "none" }}
          to="/"
          variant="h6"
        >
          {t("App.NAME")}
        </Typography>

        <Button color="inherit" component={RouterLink} to="/">
          {t("Header.HOME")}
        </Button>

        {user?.is_new && (
          <Button color="inherit" component={RouterLink} to="/welcome">
            {t("Header.WELCOME")}
          </Button>
        )}

        {!user && (
          <Button color="inherit" component={RouterLink} to="/login">
            {t("Header.LOGIN")}
          </Button>
        )}

        <FormControl size="small" sx={{ minWidth: 84 }}>
          <Select
            aria-label={t("Header.LANGUAGE")}
            onChange={(event) => changeLanguage(event.target.value)}
            sx={{
              color: "inherit",
              ".MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.35)" },
              ".MuiSvgIcon-root": { color: "inherit" },
            }}
            value={language || "de"}
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <MenuItem key={option.code} value={option.code}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {user && (
          <AuthContext.Provider value={menuAuth}>
            <UserMenu items={menuItems} profileLink="/account" resolveLink={navigate} />
          </AuthContext.Provider>
        )}
      </Toolbar>
    </AppBar>
  );
};

export default Header;
