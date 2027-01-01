"""Rules of this app for a person deleting the own account.

The plug-in of ``django_core_micha.auth.account_deletion``. The template has no data of its own, so the
profile and rights go with the account through the foreign keys. A new app names its own data here
(docs/ONBOARDING.md, Phase 2).

The one rule: the last active person of the administration cannot delete the own account. Administration
means active accounts whose profile role is ``admin`` or that are superuser. An invited account that never
signed in and has no usable password does not count, because nobody can use it yet.
"""

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import UNUSABLE_PASSWORD_PREFIX
from django.db import connection
from django.db.models import Q
from django_core_micha.auth.account_deletion import (
    AccountDeletionPolicy,
    Description,
    OpenMatter,
    OpenMattersError,
)
from django_core_micha.emails.email_texts import get_preferred_language

ADMINISTRATION_PATH = "/user-management"
# Key of the lock that the transactions of two last administrators take before they check again.
_ADMINISTRATION_LOCK_KEY = 0x4144_4D49_4E44_454C  # "ADMINDEL"

_TEXTS = {
    "de": {
        "title": "Letzte Administration",
        "summary": "Gib zuerst einer anderen Person die Rolle Administration.",
        "action": "Zur Verwaltung",
        "deleted": "Dein Profil, deine Rechte und deine Einstellungen werden gelöscht.",
    },
    "en": {
        "title": "Last administration",
        "summary": "First give another person the role Administration.",
        "action": "Go to Administration",
        "deleted": "Your profile, your rights and your settings are deleted.",
    },
    "fr": {
        "title": "Dernière administration",
        "summary": "Donnez d'abord le rôle Administration à une autre personne.",
        "action": "Vers l'administration",
        "deleted": "Votre profil, vos droits et vos paramètres sont supprimés.",
    },
}


def _texts(language) -> dict:
    return _TEXTS.get(language, _TEXTS["de"])


def _administration():
    """Usable active accounts that administer the app; a superuser without a profile counts."""
    never_usable = Q(last_login__isnull=True) & (Q(password="") | Q(password__startswith=UNUSABLE_PASSWORD_PREFIX))
    return (
        get_user_model()._default_manager.filter(is_active=True)
        .filter(Q(is_superuser=True) | Q(profile__role="admin"))
        .exclude(never_usable)
    )


def is_last_administration(user) -> bool:
    """True when this account is active administration and no other active administration exists."""
    if not _administration().filter(pk=user.pk).exists():
        return False
    return not _administration().exclude(pk=user.pk).exists()


def _last_administration_matters(language) -> list[OpenMatter]:
    texts = _texts(language)
    return [
        OpenMatter(
            code="last_administration",
            title=texts["title"],
            summary=texts["summary"],
            path=ADMINISTRATION_PATH,
            action_label=texts["action"],
        )
    ]


def _serialise_administration_deletions() -> None:
    """Make two last administrators who delete at the same moment go one after the other.

    The core locks only the own row of the deleting person. Each transaction takes this lock before it
    checks again, so the second one sees the commit of the first and finds itself alone. The lock ends
    with the transaction.
    """
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_advisory_xact_lock(%s)", [_ADMINISTRATION_LOCK_KEY])


class AppAccountDeletionPolicy(AccountDeletionPolicy):
    def open_matters(self, *, user, language):
        return _last_administration_matters(language) if is_last_administration(user) else []

    def describe(self, *, user, language):
        return Description(deleted=(_texts(language)["deleted"],), kept=())

    def is_impersonating(self, *, request):
        return False

    def delete_own_data(self, *, user):
        _serialise_administration_deletions()
        if is_last_administration(user):
            raise OpenMattersError(_last_administration_matters(get_preferred_language(user)))
