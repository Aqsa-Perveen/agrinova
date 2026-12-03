"""Shared setup for the Phase 6 tests.

pytest is run from the ``ml/`` folder::

    python -m pytest

pytest only adds the test file's own folder to ``sys.path``, so this file puts
``ml/`` there as well. That makes ``import service.main`` work without
installing anything or adding a package marker.
"""

import sys
from pathlib import Path

ML_DIR = Path(__file__).resolve().parents[1]

if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))


def pytest_report_header(config):
    """Say which folder the tests are reading their files from."""
    return f"agrinova ml tests, project folder: {ML_DIR}"
