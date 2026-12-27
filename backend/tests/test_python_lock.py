"""The backend image installs exactly the packages of the generated `python-lock.txt`.

Three checks: (a) every entry of the list is an exact pin with sha256 checksums, each package is in
it once and nothing else is, (b) every direct pin of the requirement files is in the list at the same
version, (c) the Dockerfile installs Python packages only with the one allowed command, limited to
the list. Each check is shown to fail on a broken copy. CI runs these tests inside the image, so
`.dockerignore` must not exclude `backend/Dockerfile`.
"""
import re
import shlex
from pathlib import Path

from packaging.requirements import InvalidRequirement, Requirement
from packaging.utils import canonicalize_name
from packaging.version import Version

BACKEND = Path(__file__).resolve().parents[1]
LOCK = BACKEND / "python-lock.txt"
DOCKERFILE = BACKEND / "Dockerfile"
REQUIREMENTS = (BACKEND / "requirements.txt", BACKEND / "requirements-test.txt")
RENEW = "Run the command in the header of backend/python-lock.txt to renew the list."

_HASH = re.compile(r"--hash=sha256:[0-9a-f]{64}")
_INCLUDE = re.compile(r"(?:-r|--requirement)[\s=]+(\S+)")
# A command that names pip or uv must be exactly the allowed one, so no other subcommand, option or
# wrapper can install around the list.
_TOOL = re.compile(r"(?<![\w.-])(?:pip3?(?:\.\d+)?|uv)(?![\w.-])")
_INSTALL = re.compile(
    r"uv pip install(?: \$\{UV_FLAGS\})? --require-hashes --only-binary :all: "
    r"-r requirements(?:-test)?\.txt -c python-lock\.txt"
)
ALLOWED = "uv pip install ${UV_FLAGS} --require-hashes --only-binary :all: -r <requirement file> -c python-lock.txt"
# The only settings of uv or pip the Dockerfile may hold; any other could widen or replace the source.
_SETTINGS = {"UV_SYSTEM_PYTHON=1", "UV_FLAGS="}


def _exact_pin(text):
    """(canonical name, version) of an exact `==` requirement, otherwise None."""
    try:
        requirement = Requirement(text)
    except InvalidRequirement:
        return None
    specs = list(requirement.specifier)
    if requirement.url or len(specs) != 1 or specs[0].operator != "==" or specs[0].version.endswith(".*"):
        return None
    return canonicalize_name(requirement.name), Version(specs[0].version)


def _list_entries(text):
    """Logical lines of the list: continuations joined, blank and comment lines dropped. A comment
    never continues, so it cannot swallow the line after it."""
    pending = []
    for raw in [*text.splitlines(), ""]:
        line = raw.strip()
        comment = line.startswith("#")
        if line.endswith("\\") and not comment:
            pending.append(line[:-1])
            continue
        if not comment:
            pending.append(line)
        if entry := " ".join(pending).strip():
            yield entry
        pending = []


def _read_list(text):
    """({name: versions}, problems). Every entry that is not a hashed exact pin is a problem."""
    locked, problems = {}, []
    for entry in _list_entries(text):
        requirement, separator, options = entry.partition(" --")
        pin = _exact_pin(requirement.strip())
        hashes = (separator + options).split()
        if (
            pin is None
            or Requirement(requirement.strip()).marker
            or not hashes
            or not all(_HASH.fullmatch(item) for item in hashes)
        ):
            problems.append(f"not an exact `==` pin with sha256 checksums and no marker: {entry[:120]}")
        elif pin[0] in locked:
            problems.append(f"listed twice: {pin[0]}")
        else:
            locked[pin[0]] = {pin[1]}
    return locked, problems


def _direct_pins(path):
    """(file name, line, pin) for every requirement line of `path` and of what it includes with `-r`."""
    for raw in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw.split("#", 1)[0].strip()
        if include := _INCLUDE.fullmatch(line):
            yield from _direct_pins(path.parent / include.group(1))
        elif line:
            yield path.name, line, _exact_pin(line)


def _pin_problems(requirement_files, list_text):
    locked, _ = _read_list(list_text)
    problems = []
    for path in requirement_files:
        for file_name, line, pin in _direct_pins(path):
            if pin is None:
                problems.append(f"{file_name}: not an exact `==` pin: {line}")
            elif locked.get(pin[0]) != {pin[1]}:
                listed = ", ".join(map(str, locked.get(pin[0], ()))) or "no entry"
                problems.append(f"{file_name}: {line}, but the list has {listed}")
    return list(dict.fromkeys(problems))


def _instructions(text):
    """Each Dockerfile instruction as its shell commands, each a list of words. Comment lines go first
    (Docker drops them inside a continuation too), then continuations are joined; shlex drops
    trailing shell comments."""
    lines = [line.rstrip() for line in text.splitlines() if line.strip() and not line.lstrip().startswith("#")]
    for instruction in "\n".join(lines).replace("\\\n", " ").split("\n"):
        lexer = shlex.shlex(instruction, posix=True, punctuation_chars=True)
        lexer.whitespace_split = True
        commands = [[]]
        for token in lexer:
            if token and set(token) <= set(";|&()"):
                commands.append([])
            else:
                commands[-1].append(token.strip("[],"))  # also reads the JSON form
        yield [command for command in commands if command]


def _dockerfile_problems(text):
    """Install steps other than the allowed one, steps before their stage chain has the list, and
    anything else that could put another list or package source in its place."""
    stages, stage, has_list, installs, problems = {}, None, False, 0, []
    for commands in _instructions(text):
        words = commands[0] if commands else []
        keyword = words[0].upper() if words else ""
        arguments = [word for word in words[1:] if not word.startswith("--")]
        if keyword == "FROM":
            stages[stage] = has_list
            has_list = stages.get(arguments[0].lower(), False)
            stage = arguments[2].lower() if len(arguments) == 3 else None
        elif keyword == "COPY":
            from_elsewhere = any(word.startswith("--from") for word in words)
            if not from_elsewhere and "backend/python-lock.txt" in arguments[:-1] and arguments[-1] == "./":
                has_list = True
            elif any(word.endswith(LOCK.name) for word in arguments):
                problems.append(f"the list comes from another place or goes to another: {' '.join(words)}")
        elif keyword in ("ENV", "ARG"):
            for word in words[1:]:
                if word.startswith(("UV_", "PIP_")) and word not in _SETTINGS:
                    problems.append(f"setting of uv or pip that is not allowed: {word}")
        else:
            for index, parts in enumerate(commands):
                if index == 0 and keyword == "RUN":
                    parts = parts[1:]
                    while parts and parts[0].startswith("--"):
                        parts = parts[1:]
                command = " ".join(parts)
                if not (_TOOL.search(command) or LOCK.name in command):
                    continue
                installs += 1
                if not _INSTALL.fullmatch(command):
                    problems.append(f"not the allowed install command: {command}")
                elif not has_list:
                    problems.append(f"{LOCK.name} is not copied before the install step: {command}")
    if not installs:
        problems.append("no Python install step found")
    return problems


def _list_text():
    assert LOCK.is_file(), f"{LOCK} is missing. Restore it from git, then renew it with the command in its header."
    return LOCK.read_text(encoding="utf-8")


def test_list_holds_only_hashed_exact_pins():
    locked, problems = _read_list(_list_text())
    assert problems == [], f"{problems}. {RENEW}"
    assert locked, f"the list has no entry. {RENEW}"


def test_list_matches_the_direct_pins():
    problems = _pin_problems(REQUIREMENTS, _list_text())
    assert problems == [], f"requirement files and list differ: {problems}. {RENEW}"


def test_dockerfile_installs_only_from_the_list():
    assert DOCKERFILE.is_file(), f"{DOCKERFILE} is missing: .dockerignore must not exclude backend/Dockerfile"
    problems = _dockerfile_problems(DOCKERFILE.read_text(encoding="utf-8"))
    assert problems == [], (
        f"{problems}. Copy backend/python-lock.txt to ./ before the first install and install only with "
        f"`{ALLOWED}`. {RENEW}"
    )


_SUM = "--hash=sha256:" + "a" * 64
CLEAN_LIST = f"""# header
alpha-pkg==1.2.0 \\
    {_SUM} \\
    {_SUM}
    # via beta
beta==2.0 \\
    {_SUM}
"""


def test_list_check_fails_on_broken_copies():
    assert _read_list(CLEAN_LIST)[1] == []
    for broken in (
        "gamma==1.0",
        "gamma==1.0 --hash=sha256:" + "a" * 63,
        f"gamma>=1.0 {_SUM}",
        f"gamma==1.* {_SUM}",
        f"gamma {_SUM}",
        f"gamma @ https://example.invalid/gamma.whl {_SUM}",
        "https://example.invalid/gamma.whl",
        "--index-url https://example.invalid/simple",
        "-r requirements.txt",
        "# a comment does not continue \\\n--no-binary :all:",
        f'gamma==1.0; sys_platform == "win32" {_SUM}',
        f"beta==2.0 {_SUM}",
        f"Alpha_Pkg==1.1.0 {_SUM}",
    ):
        assert len(_read_list(CLEAN_LIST + broken + "\n")[1]) == 1, broken


def test_pin_check_fails_on_broken_copies(tmp_path):
    (tmp_path / "requirements.txt").write_text("Alpha_Pkg[extra]==1.2.0  # why\n")
    (tmp_path / "requirements-test.txt").write_text("-r requirements.txt\nbeta==2.0\n")
    files = [tmp_path / "requirements-test.txt"]
    assert _pin_problems(files, CLEAN_LIST) == []
    other_version = _pin_problems(files, CLEAN_LIST.replace("beta==2.0", "beta==2.1"))
    assert other_version == ["requirements-test.txt: beta==2.0, but the list has 2.1"]
    absent = _pin_problems(files, CLEAN_LIST.replace("alpha-pkg", "other"))
    assert absent == ["requirements.txt: Alpha_Pkg[extra]==1.2.0, but the list has no entry"]


_COPY = "COPY backend/requirements.txt backend/python-lock.txt ./\n"
CLEAN_DOCKERFILE = f"""FROM python:3.15-slim AS base
{_COPY}# pip install in a comment is no step
RUN --mount=type=cache,target=/root/.cache/uv \\
    # a comment inside a continuation
    uv pip install ${{UV_FLAGS}} --require-hashes \\
    --only-binary :all: -r requirements.txt -c python-lock.txt

FROM base AS test
RUN uv pip install --require-hashes --only-binary :all: -r requirements-test.txt -c python-lock.txt
"""


def test_dockerfile_check_fails_on_broken_copies():
    assert _dockerfile_problems(CLEAN_DOCKERFILE) == []
    broken_copies = [
        CLEAN_DOCKERFILE.replace(old, new, 1)
        for old, new in (
            ("--require-hashes ", ""),
            ("--only-binary :all: ", ""),
            (" -c python-lock.txt", ""),
            (" -c python-lock.txt", " # -c python-lock.txt"),
            (" backend/python-lock.txt", ""),
            ("backend/python-lock.txt ./", "backend/python-lock.txt /tmp/"),
            ("backend/python-lock.txt ./", "other/python-lock.txt ./"),
            ("COPY backend/", "COPY --from=other backend/"),
            ("FROM base AS test", "FROM python:3.15-slim AS test"),
        )
    ]
    broken_copies.append(CLEAN_DOCKERFILE.replace(_COPY, "").replace("FROM base", _COPY + "FROM base"))
    broken_copies += [
        CLEAN_DOCKERFILE + step + "\n"
        for step in (
            "RUN pip install gunicorn",
            "RUN true && python -m pip --no-cache-dir install gunicorn",
            "RUN uv sync",
            "RUN uv pip sync other.txt",
            "RUN uv add gunicorn",
            'RUN ["pip", "install", "gunicorn"]',
            "RUN pip --timeout 30 install gunicorn",
            "RUN uv --project /app sync",
            "RUN uv tool install gunicorn",
            "RUN uv run --with gunicorn gunicorn",
            'RUN sh -c "pip install gunicorn"',
            "RUN uv pip install --require-hashes --only-binary :all: --no-binary gunicorn -r requirements.txt "
            "-c python-lock.txt",
            "RUN cp other.txt python-lock.txt",
            "COPY other/python-lock.txt ./",
            "ENV UV_EXTRA_INDEX_URL=https://example.invalid/simple",
            "ENV PIP_INDEX_URL https://example.invalid/simple",
        )
    ]
    broken_copies.append(f"FROM python:3.15-slim\n{_COPY}")
    for broken in broken_copies:
        assert broken != CLEAN_DOCKERFILE
        assert _dockerfile_problems(broken), broken
