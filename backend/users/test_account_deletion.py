"""A person deletes the own account: what goes, what stays, and that the last administration cannot leave."""

import re
import sys
import threading

import pytest
from allauth.socialaccount.models import SocialAccount
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.db import connection
from django.test import override_settings
from django.utils import timezone
from django_core_micha.auth.account_deletion import OpenMattersError
from rest_framework.test import APIClient

from users import account_deletion
from users.account_deletion import AppAccountDeletionPolicy, is_last_administration
from users.models import UserProfile

User = get_user_model()
pytestmark = pytest.mark.django_db

URL = "/api/users/current/account-deletion/"
CODE_URL = f"{URL}code/"
PASSWORD = "test-password-123"


@pytest.fixture(autouse=True)
def fresh_limits():
    cache.clear()


def make_user(name, *, role="none", superuser=False, active=True, language="de"):
    user = User.objects.create_user(
        username=name, email=f"{name}@example.test", password=PASSWORD, is_superuser=superuser, is_active=active
    )
    user.profile.role = role
    user.profile.language = language
    user.profile.save(update_fields=["role", "language"])
    return user


def _client(user):
    client = APIClient()
    client.force_authenticate(user)
    return client


def _read(user):
    response = _client(user).get(URL)
    assert response.status_code == 200
    return response.json()


def _send_code(client):
    mail.outbox.clear()
    with override_settings(ENV_TYPE="test"):
        assert client.post(CODE_URL, {}, format="json").status_code == 200
    return re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)


def _delete(user, capture, *, password=PASSWORD, extra=None):
    client = _client(user)
    code = _send_code(client)
    with override_settings(ENV_TYPE="test"), capture(execute=True):
        return client.post(URL, {**(extra or {}), "password": password, "code": code}, format="json")


def test_only_the_own_account_and_its_data_go(django_capture_on_commit_callbacks):
    admin = make_user("keeper", role="admin")
    person = make_user("leaving")
    other = make_user("staying")
    profile_pk = person.profile.pk
    own_link = SocialAccount.objects.create(user=person, provider="google", uid="leaving-uid")
    other_link = SocialAccount.objects.create(user=other, provider="google", uid="staying-uid")

    # Ids of somebody else in the body change nothing: the route deletes the signed-in account only.
    answer = _delete(person, django_capture_on_commit_callbacks, extra={"user": other.pk, "id": other.pk})

    assert answer.status_code == 200
    assert answer.json()["code"] == "Auth.ACCOUNT_DELETED"
    assert not User.objects.filter(pk=person.pk).exists()
    assert not UserProfile.objects.filter(pk=profile_pk).exists()
    assert not SocialAccount.objects.filter(pk=own_link.pk).exists()
    assert SocialAccount.objects.filter(pk=other_link.pk).exists()
    assert User.objects.filter(pk__in=[admin.pk, other.pk]).count() == 2
    assert UserProfile.objects.filter(user__in=[admin, other]).count() == 2


def test_without_the_confirmation_nothing_is_deleted(django_capture_on_commit_callbacks):
    person = make_user("leaving")

    wrong_password = _delete(person, django_capture_on_commit_callbacks, password="wrong-password")
    no_code = _client(person).post(URL, {"password": PASSWORD}, format="json")
    nothing = _client(person).post(URL, {}, format="json")

    assert wrong_password.json()["code"] == "Auth.ACCOUNT_DELETION_PASSWORD_INVALID"
    assert no_code.json()["code"] == "Auth.ACCOUNT_DELETION_CODE_REQUIRED"
    assert nothing.json()["code"] == "Auth.ACCOUNT_DELETION_PASSWORD_REQUIRED"
    assert User.objects.filter(pk=person.pk).exists()


def test_an_anonymous_request_is_refused_and_changes_nothing():
    person = make_user("leaving")
    mail.outbox.clear()
    anonymous = APIClient()

    answers = [
        anonymous.get(URL),
        anonymous.post(URL, {"password": PASSWORD, "code": "123456"}, format="json"),
        anonymous.post(CODE_URL, {}, format="json"),
        anonymous.post(f"{URL}prepare/", {}, format="json"),
    ]

    assert all(answer.status_code in (401, 403) for answer in answers)
    assert mail.outbox == []
    assert User.objects.filter(pk=person.pk).exists()


def test_the_current_user_says_that_the_deletion_is_offered():
    response = _client(make_user("leaving")).get("/api/users/current/")

    assert response.status_code == 200
    assert response.json()["account_deletion_offered"] is True


@pytest.mark.parametrize("superuser", [False, True])
def test_the_last_active_administration_is_refused(superuser):
    only = make_user("only-admin", role="none" if superuser else "admin", superuser=superuser)
    make_user("supervisor", role="supervisor")
    make_user("gone-admin", role="admin", active=False)
    staff = make_user("staff-only")
    User.objects.filter(pk=staff.pk).update(is_staff=True)

    body = _read(only)
    refused = _client(only).post(URL, {"password": PASSWORD, "code": "123456"}, format="json")

    assert body["can_delete"] is False
    assert [matter["code"] for matter in body["open_matters"]] == ["last_administration"]
    assert refused.status_code == 409
    assert refused.json()["code"] == "Auth.ACCOUNT_DELETION_OPEN_MATTERS"
    assert User.objects.filter(pk=only.pk).exists()


def test_a_superuser_without_a_profile_counts():
    root = make_user("root", superuser=True)
    UserProfile.objects.filter(user=root).delete()

    assert is_last_administration(root) is True


@pytest.mark.parametrize("superuser", [False, True])
def test_a_second_usable_administration_lets_the_first_one_go(superuser):
    first = make_user("admin-one", role="admin")
    make_user("admin-two", role="none" if superuser else "admin", superuser=superuser)

    assert _read(first)["can_delete"] is True


@pytest.mark.parametrize("password", ["!unusable", ""])
def test_an_invited_administrator_counts_only_after_signing_in(password):
    only = make_user("only-admin", role="admin")
    invited = make_user("invited", role="admin")
    User.objects.filter(pk=invited.pk).update(password=password)

    assert is_last_administration(only) is True

    User.objects.filter(pk=invited.pk).update(last_login=timezone.now())

    assert is_last_administration(only) is False


def test_the_check_inside_the_deletion_refuses_the_last_administration():
    only = make_user("only-admin", role="admin")

    with pytest.raises(OpenMattersError):
        AppAccountDeletionPolicy().delete_own_data(user=only)


@pytest.mark.django_db(transaction=True)
def test_two_last_administrators_deleting_at_the_same_moment_leave_one(monkeypatch):
    users = [make_user("race-one", role="admin"), make_user("race-two", role="admin")]
    clients = {user.pk: _client(user) for user in users}
    codes = {user.pk: _send_code(clients[user.pk]) for user in users}
    start = threading.Barrier(len(users))
    after_check = threading.Barrier(len(users))
    answers = {}
    real_check = account_deletion.is_last_administration

    def holding_check(user):
        result = real_check(user)
        if sys._getframe(1).f_code.co_name == "delete_own_data":
            # Without the lock both transactions meet here and both pass; with it the second cannot arrive
            # before the first has committed, so the barrier times out.
            try:
                after_check.wait(timeout=5)
            except threading.BrokenBarrierError:
                pass
        return result

    monkeypatch.setattr(account_deletion, "is_last_administration", holding_check)

    def run(user):
        try:
            start.wait(timeout=10)
            answers[user.pk] = clients[user.pk].post(
                URL, {"password": PASSWORD, "code": codes[user.pk]}, format="json"
            ).status_code
        finally:
            connection.close()

    # Overridden around both threads: settings are global and must not be swapped from inside them.
    with override_settings(ENV_TYPE="test"):
        threads = [threading.Thread(target=run, args=(user,)) for user in users]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=60)

    assert sorted(answers.values()) == [200, 409]
    assert User.objects.filter(pk__in=[user.pk for user in users]).count() == 1


@pytest.mark.parametrize(
    "language, deleted, title, summary, action",
    [
        (
            "de", "Dein Profil, deine Rechte und deine Einstellungen werden gelöscht.",
            "Letzte Administration", "Gib zuerst einer anderen Person die Rolle Administration.", "Zur Verwaltung",
        ),
        (
            "en", "Your profile, your rights and your settings are deleted.",
            "Last administration", "First give another person the role Administration.", "Go to Administration",
        ),
        (
            "fr", "Votre profil, vos droits et vos paramètres sont supprimés.",
            "Dernière administration", "Donnez d'abord le rôle Administration à une autre personne.",
            "Vers l'administration",
        ),
    ],
)
def test_the_texts_exist_in_three_languages(language, deleted, title, summary, action):
    only = make_user("only-admin", role="admin", language=language)

    body = _read(only)

    assert body["deleted"] == [deleted]
    assert body["kept"] == []
    assert body["open_matters"] == [
        {
            "code": "last_administration", "title": title, "summary": summary,
            "path": "/user-management", "action_label": action,
        }
    ]
