# SPDX-License-Identifier: Apache-2.0
from __future__ import annotations

import importlib.util
import json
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


def test_native_bridge_uses_pyo3_when_injected() -> None:
    bridge = ShenronNativeBridge(ffi_path="/nonexistent/lib.so")

    class FakePyo3:
        @staticmethod
        def abi_version() -> int:
            return 6

        @staticmethod
        def build_info_json() -> str:
            return json.dumps({"bridge": "pyo3", "abi": 6})

        @staticmethod
        def rag_chunk_json(md: str, max_chars: int, overlap: float) -> str:
            return json.dumps([{"text": md[:max_chars], "overlap": overlap}])

        @staticmethod
        def local_search_json(query: str, limit: int, kind: str | None) -> str:
            return json.dumps({"q": query, "limit": limit, "kind": kind, "results": []})

        @staticmethod
        def jev_decide_json(payload_json: str) -> str:
            data = json.loads(payload_json)
            assert data["public"] is True
            return json.dumps({"served_by": "pyo3-test", "selections": {"action": "crawl_deep"}})

    bridge._pyo3 = FakePyo3()
    bridge.transport = "pyo3"
    assert bridge.available is True
    assert bridge.abi_version() == 6
    assert bridge.rag_chunk("Son Goku", 100, 0.1)[0]["text"] == "Son Goku"
    out = bridge.jev_decide({"state": "Goku", "questions": {}})
    assert out["selections"]["action"] == "crawl_deep"
