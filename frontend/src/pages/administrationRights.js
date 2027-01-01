import { peopleRights } from "@micha.bigler/ui-core-micha";

// One right per tab of the shared page: Personen, Anmelderegeln, Support.
export const hasAdministrationRight = (user) => {
  const rights = peopleRights(user);
  return rights.canViewUsers || rights.canViewAuthPolicy || rights.canViewSupport;
};
