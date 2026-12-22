"""The image takes uv from a fixed source and bakes in no local mode.

1. uv is copied from an exact version with its digest. A moving tag such as `latest` changes the
   installer of every build, unreviewed. The scan covers image references and the `COPY` of `/uv`,
   not an installer fetched by a `RUN` or `ADD` instruction.
2. No `ENV` instruction sets `ENV_TYPE`. A persistent `ENV_TYPE=local` would start a container without
   a runtime value in local mode, where the guards for missing secrets are off. A build step that needs
   local mode sets it in its own `RUN` command.

The mutation proofs run the same two scans against broken copies of the Dockerfile text.
"""
import re
import shlex
from pathlib import Path

import pytest

_UV_REFERENCE = re.compile(r"[^\s=,]*astral-sh/uv[^\s,]*")
_PINNED_UV = re.compile(r"ghcr\.io/astral-sh/uv:\d+\.\d+\.\d+@sha256:[0-9a-f]{64}")


def _dockerfile() -> str:
    """Read per test, not at import: a missing file fails these tests, not the collection of the session."""
    backend = next(p for p in Path(__file__).resolve().parents if (p / "manage.py").exists())
    return (backend / "Dockerfile").read_text(encoding="utf-8-sig")


def _instructions(text: str) -> list[tuple[str, str]]:
    """(KEYWORD, arguments) per instruction. Comment and blank lines are dropped first, as Docker does
    also inside a continuation, then `\\` continuations are joined."""
    lines = [line for line in text.splitlines() if line.strip() and not line.lstrip().startswith("#")]
    joined = re.sub(r"\\[ \t]*\n", "", "\n".join(lines))
    parts = (line.split(maxsplit=1) for line in joined.splitlines())
    return [(words[0].upper(), words[1] if len(words) > 1 else "") for words in parts if words]


def _uv_offenders(text: str) -> list[str]:
    """Why uv does not come from a pinned image; empty when it does."""
    instructions = _instructions(text)
    offenders = [
        ref for _, args in instructions for ref in _UV_REFERENCE.findall(args) if not _PINNED_UV.fullmatch(ref)
    ]
    sources = [
        next((word.removeprefix("--from=") for word in args.split() if word.startswith("--from=")), args)
        for keyword, args in instructions
        if keyword == "COPY" and "/uv" in args.split()[:-1]
    ]
    if not sources:
        offenders.append("no `COPY --from=<pinned uv image> /uv` instruction")
    return offenders + [source for source in sources if not _PINNED_UV.fullmatch(source)]


def _baked_env_type(text: str) -> list[str]:
    """Arguments of every `ENV` instruction that sets ENV_TYPE, whatever the value."""
    offenders = []
    for keyword, args in _instructions(text):
        if keyword == "ONBUILD":  # `ONBUILD ENV` would bake the value into every child image
            keyword, _, args = args.partition(" ")
            keyword = keyword.upper()
        if keyword != "ENV":
            continue
        words = shlex.split(args)
        # Either `ENV key=value [key=value ...]` or the legacy `ENV key value` (one variable).
        names = [word.split("=", 1)[0] for word in words] if "=" in words[0] else words[:1]
        if "ENV_TYPE" in names:
            offenders.append(args)
    return offenders


def test_uv_comes_from_a_pinned_image():
    assert _uv_offenders(_dockerfile()) == []


def test_image_bakes_in_no_env_type():
    assert _baked_env_type(_dockerfile()) == []


@pytest.mark.parametrize("source", [
    "ghcr.io/astral-sh/uv:latest",
    "ghcr.io/astral-sh/uv:0.14.0",
    "ghcr.io/astral-sh/uv@sha256:" + "a" * 64,
    "ghcr.io/astral-sh/uv:latest@sha256:" + "a" * 64,
    "uv",
])
def test_scan_flags_an_unpinned_uv_source(source):
    mutated, replaced = _PINNED_UV.subn(source, _dockerfile())
    assert replaced == 1
    assert _uv_offenders(mutated)


def test_scan_flags_an_unpinned_uv_stage_and_a_missing_uv_copy():
    text = _dockerfile()
    assert _uv_offenders(f"FROM ghcr.io/astral-sh/uv:latest AS uv_source\n{text}")
    without_copy = "\n".join(line for line in text.splitlines() if "astral-sh/uv:" not in line)
    assert without_copy != text.rstrip("\n")
    assert _uv_offenders(without_copy)


@pytest.mark.parametrize("instruction", [
    "ENV ENV_TYPE=local",
    "ENV ENV_TYPE local",
    'env ENV_TYPE="local"',
    "ENV GUNICORN_WORKERS=2 ENV_TYPE=local",
    "ENV GUNICORN_WORKERS=2 \\\n    # why\n    ENV_TYPE=local",
    "ENV \\\n    ENV_TYPE local",
    "ONBUILD ENV ENV_TYPE=local",
])
def test_scan_flags_a_persistent_env_type(instruction):
    text = _dockerfile()
    mutated = text.replace("\nEXPOSE ", f"\n{instruction}\nEXPOSE ")
    assert mutated != text
    assert _baked_env_type(mutated)
