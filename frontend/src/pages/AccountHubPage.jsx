import React, { useContext } from "react";

import { AuthContext, MyAccountPage } from "@micha.bigler/ui-core-micha";
import { useTranslation } from "react-i18next";
import { Navigate, useSearchParams } from "react-router-dom";

// Former addresses of people management on the account page. The shared page
// reads every other parameter (?tab=security, ?from=..., ?row=...) itself.
const ADMINISTRATION_ADDRESSES = {
  users: "/user-management?tab=people",
  invite: "/user-management?tab=people&invite=1",
  "bulk-invite-csv": "/user-management?tab=people&invite=1",
  access: "/user-management?tab=rules",
  support: "/user-management?tab=support",
};

const AccountHubPage = () => {
  const { t } = useTranslation();
  const { user } = useContext(AuthContext);
  const [searchParams] = useSearchParams();

  if (user?.is_new) {
    return <Navigate to="/welcome" replace />;
  }

  const tab = searchParams.get("tab");
  if (Object.hasOwn(ADMINISTRATION_ADDRESSES, tab)) {
    return <Navigate to={ADMINISTRATION_ADDRESSES[tab]} replace />;
  }

  return <MyAccountPage appName={t("App.NAME")} />;
};

export default AccountHubPage;
