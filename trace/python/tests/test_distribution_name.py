"""The names users install and import follow the product name (decided 2026-12-09).

The Python SDK was declared as ``looptrace-sdk`` and never published; the main SDK of a product
takes the bare product name.
"""

import importlib
import tomllib
from pathlib import Path

SDK_ROOT = Path(__file__).resolve().parents[1]


def test_the_python_sdk_is_distributed_as_looptrace() -> None:
    project = tomllib.loads((SDK_ROOT / "pyproject.toml").read_text())["project"]
    assert project["name"] == "looptrace"


def test_the_python_sdk_is_imported_as_looptrace() -> None:
    packages = sorted(p.name for p in (SDK_ROOT / "src").iterdir() if (p / "__init__.py").is_file())
    assert packages == ["looptrace"]
    package_data = tomllib.loads((SDK_ROOT / "pyproject.toml").read_text())["tool"]["setuptools"][
        "package-data"
    ]
    assert list(package_data) == ["looptrace"]
    assert callable(importlib.import_module("looptrace").record_run)
