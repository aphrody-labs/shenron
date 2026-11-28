# SPDX-License-Identifier: Apache-2.0
"""In-process Python <-> Rust bridge for Shenron.

Resolution order:
  1. PyO3 native extension `shenron_py` (built from `crates/shenron-py`)
  2. Direct `ctypes` binding against `libshenron_ffi.so` / `shenron_ffi.dll` (ABI 6)

Zero HTTP hops, strict memory cleanup (`shenron_string_free`), and clean degradation
when no native library is present on a development workstation.
"""

from __future__ import annotations

import ctypes
import json
import os
import sys
from pathlib import Path
from typing import Any

EXPECTED_ABI = 6


def _default_ffi_candidates() -> list[Path]:
    ext = "dll" if sys.platform == "win32" else ("dylib" if sys.platform == "darwin" else "so")
    prefix = "" if sys.platform == "win32" else "lib"
    filename = f"{prefix}shenron_ffi.{ext}"

    candidates: list[Path] = []
    env_lib = os.environ.get("SHENRON_FFI_LIB", "").strip()
    if env_lib:
        candidates.append(Path(env_lib))

    candidates.extend(
        [
            Path("/opt/shenron/current/native") / filename,
            Path("/opt/shenron/lanes/rust/current/native") / filename,
        ]
    )

    repo_root = Path(__file__).resolve().parents[3]
    for rel in [
        Path("packages/native/native") / f"{sys.platform}-x64" / filename,
        Path("packages/native/native") / filename,
        Path("target/release") / filename,
        Path("target/x86_64-unknown-linux-gnu/release") / filename,
        Path("target/debug") / filename,
    ]:
        candidates.append(repo_root / rel)

    return candidates


class _CtypesFfiBackend:
    """Direct ctypes wrapper over Shenron C ABI 6 (`libshenron_ffi`)."""

    def __init__(self, lib_path: Path) -> None:
        self.lib_path = lib_path
        self._lib = ctypes.CDLL(str(lib_path))

        self._lib.shenron_abi_version.argtypes = []
        self._lib.shenron_abi_version.restype = ctypes.c_uint32

        abi = int(self._lib.shenron_abi_version())
        if abi != EXPECTED_ABI:
            raise RuntimeError(f"shenron_ffi ABI mismatch: got {abi}, expected {EXPECTED_ABI}")

        self._lib.shenron_string_free.argtypes = [ctypes.c_void_p]
        self._lib.shenron_string_free.restype = None

        self._lib.shenron_last_error.argtypes = []
        self._lib.shenron_last_error.restype = ctypes.c_char_p

        self._lib.shenron_build_info.argtypes = []
        self._lib.shenron_build_info.restype = ctypes.c_void_p

        self._lib.shenron_rag_chunk.argtypes = [ctypes.c_char_p, ctypes.c_int32, ctypes.c_float]
        self._lib.shenron_rag_chunk.restype = ctypes.c_void_p

        self._lib.shenron_local_search.argtypes = [ctypes.c_char_p, ctypes.c_int32, ctypes.c_char_p]
        self._lib.shenron_local_search.restype = ctypes.c_void_p

        self._lib.shenron_job_new.argtypes = []
        self._lib.shenron_job_new.restype = ctypes.c_uint64

        self._lib.shenron_jev_decide_job.argtypes = [ctypes.c_uint64, ctypes.c_char_p]
        self._lib.shenron_jev_decide_job.restype = ctypes.c_void_p

        self._lib.shenron_jev_rerank_job.argtypes = [ctypes.c_uint64, ctypes.c_char_p]
        self._lib.shenron_jev_rerank_job.restype = ctypes.c_void_p

    def _take_owned(self, ptr: int | None, op: str) -> str:
        if not ptr:
            err = self._lib.shenron_last_error()
            detail = err.decode("utf-8", errors="replace") if err else f"{op} returned NULL"
            raise RuntimeError(detail)
        try:
            raw = ctypes.cast(ptr, ctypes.c_char_p).value
            return raw.decode("utf-8") if raw is not None else ""
        finally:
            self._lib.shenron_string_free(ptr)

    def abi_version(self) -> int:
        return int(self._lib.shenron_abi_version())

    def build_info(self) -> dict[str, Any]:
        return json.loads(self._take_owned(self._lib.shenron_build_info(), "shenron_build_info"))

    def rag_chunk(
        self, markdown: str, max_chars: int = 1200, overlap_pct: float = 0.15
    ) -> list[dict[str, Any]]:
        ptr = self._lib.shenron_rag_chunk(
            markdown.encode("utf-8"), int(max_chars), float(overlap_pct)
        )
        return json.loads(self._take_owned(ptr, "shenron_rag_chunk"))

    def local_search(self, query: str, limit: int = 8, kind: str | None = None) -> dict[str, Any]:
        k_bytes = kind.encode("utf-8") if kind else None
        ptr = self._lib.shenron_local_search(query.encode("utf-8"), int(limit), k_bytes)
        return json.loads(self._take_owned(ptr, "shenron_local_search"))

    def jev_decide(self, payload: dict[str, Any]) -> dict[str, Any]:
        job = self._lib.shenron_job_new()
        ptr = self._lib.shenron_jev_decide_job(job, json.dumps(payload).encode("utf-8"))
        outcome = json.loads(self._take_owned(ptr, "shenron_jev_decide_job"))
        if outcome.get("status") != 0:
            raise RuntimeError(
                outcome.get("error") or f"jev_decide failed (status={outcome.get('status')})"
            )
        return outcome["value"]

    def jev_rerank(self, payload: dict[str, Any]) -> dict[str, Any]:
        job = self._lib.shenron_job_new()
        ptr = self._lib.shenron_jev_rerank_job(job, json.dumps(payload).encode("utf-8"))
        outcome = json.loads(self._take_owned(ptr, "shenron_jev_rerank_job"))
        if outcome.get("status") != 0:
            raise RuntimeError(
                outcome.get("error") or f"jev_rerank failed (status={outcome.get('status')})"
            )
        return outcome["value"]


class ShenronNativeBridge:
    """Unified Python <-> Rust bridge (PyO3 first, ctypes ABI 6 fallback)."""

    def __init__(self, ffi_path: str | Path | None = None) -> None:
        self.transport: str = "unavailable"
        self.library_path: str | None = None
        self._pyo3: Any = None
        self._ctypes: _CtypesFfiBackend | None = None
        self._init_error: str | None = None

        if ffi_path is None:
            try:
                import shenron_py  # type: ignore[import-not-found]

                self._pyo3 = shenron_py
                self.transport = "pyo3"
                self.library_path = getattr(shenron_py, "__file__", "shenron_py")
                return
            except Exception:
                pass

        candidates = [Path(ffi_path)] if ffi_path else _default_ffi_candidates()
        for candidate in candidates:
            if not candidate.is_file():
                continue
            try:
                self._ctypes = _CtypesFfiBackend(candidate)
                self.transport = "ctypes"
                self.library_path = str(candidate)
                return
            except Exception as exc:
                self._init_error = str(exc)

    @property
    def available(self) -> bool:
        return self.transport in ("pyo3", "ctypes")

    def status(self) -> dict[str, Any]:
        info: dict[str, Any] | None = None
        abi: int | None = None
        if self.available:
            try:
                abi = self.abi_version()
                info = self.build_info()
            except Exception as exc:
                self._init_error = str(exc)
        return {
            "available": self.available,
            "transport": self.transport,
            "abi": abi,
            "libraryPath": self.library_path,
            "buildInfo": info,
            "error": self._init_error,
        }

    def abi_version(self) -> int:
        if self._pyo3 is not None:
            return int(self._pyo3.abi_version())
        if self._ctypes is not None:
            return self._ctypes.abi_version()
        raise RuntimeError(
            "Shenron native library unavailable (neither shenron_py nor libshenron_ffi found)"
        )

    def build_info(self) -> dict[str, Any]:
        if self._pyo3 is not None:
            return json.loads(self._pyo3.build_info_json())
        if self._ctypes is not None:
            return self._ctypes.build_info()
        raise RuntimeError("Shenron native library unavailable")

    def rag_chunk(
        self, markdown: str, max_chars: int = 1200, overlap_pct: float = 0.15
    ) -> list[dict[str, Any]]:
        if self._pyo3 is not None:
            return json.loads(self._pyo3.rag_chunk_json(markdown, max_chars, overlap_pct))
        if self._ctypes is not None:
            return self._ctypes.rag_chunk(markdown, max_chars, overlap_pct)
        raise RuntimeError("Shenron native library unavailable")

    def local_search(self, query: str, limit: int = 8, kind: str | None = None) -> dict[str, Any]:
        if self._pyo3 is not None:
            return json.loads(self._pyo3.local_search_json(query, limit, kind))
        if self._ctypes is not None:
            return self._ctypes.local_search(query, limit, kind)
        raise RuntimeError("Shenron native library unavailable")

    def jev_decide(
        self, request: dict[str, Any], public: bool = True, minimum_confidence: float | None = 0.8
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {"request": request, "public": bool(public)}
        if minimum_confidence is not None:
            payload["minimum_confidence"] = float(minimum_confidence)
        if self._pyo3 is not None:
            return json.loads(self._pyo3.jev_decide_json(json.dumps(payload)))
        if self._ctypes is not None:
            return self._ctypes.jev_decide(payload)
        raise RuntimeError("Shenron native library unavailable")

    def jev_rerank(
        self, query: str, passages: list[dict[str, Any]], limit: int | None = None
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {"query": query, "passages": passages}
        if limit is not None:
            payload["limit"] = int(limit)
        if self._pyo3 is not None:
            return json.loads(self._pyo3.jev_rerank_json(json.dumps(payload)))
        if self._ctypes is not None:
            return self._ctypes.jev_rerank(payload)
        raise RuntimeError("Shenron native library unavailable")


_BRIDGE_SINGLETON: ShenronNativeBridge | None = None


def get_native_bridge() -> ShenronNativeBridge:
    global _BRIDGE_SINGLETON
    if _BRIDGE_SINGLETON is None:
        _BRIDGE_SINGLETON = ShenronNativeBridge()
    return _BRIDGE_SINGLETON
