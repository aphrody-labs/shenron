# SPDX-License-Identifier: Apache-2.0
from __future__ import annotations

import importlib.util
from pathlib import Path

import pytest

_MOD_PATH = Path(__file__).resolve().parents[1] / "shenron_media" / "native_bridge.py"
_SPEC = importlib.util.spec_from_file_location("native_bridge", _MOD_PATH)
assert _SPEC and _SPEC.loader
_MOD = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(_MOD)
ShenronNativeBridge = _MOD.ShenronNativeBridge


def test_native_bridge_degrades_gracefully_when_missing_library(tmp_path) -> None:
    bridge = ShenronNativeBridge(ffi_path=tmp_path / "does-not-exist.so")
    status = bridge.status()
    assert status["available"] is False
    assert status["transport"] == "unavailable"
    with pytest.raises(RuntimeError):
        bridge.abi_version()
