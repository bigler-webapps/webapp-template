import React, { useContext } from "react";

import { AuthContext, PeoplePage } from "@micha.bigler/ui-core-micha";
import { Navigate, useSearchParams } from "react-router-dom";

import { hasAdministrationRight } from "./administrationRights";

const TABS = ["people", "rules", "support"];

const Administration = () => {
  const { loading, user } = useContext(AuthContext);
  const [searchParams] = useSearchParams();

  if (loading) {
    return null;
  }

  // Redirect before the shared page mounts, so that it loads nothing about others.
  if (!hasAdministrationRight(user)) {
    return <Navigate to="/account" replace />;
  }

  if (user.is_new) {
    return <Navigate to="/welcome" replace />;
  }

  const requestedTab = searchParams.get("tab");
  const tab = TABS.includes(requestedTab) ? requestedTab : null;

  return (
    <PeoplePage
      initialInviteOpen={tab === "people" && searchParams.get("invite") === "1"}
      initialTab={tab}
    />
  );
};

export default Administration;
