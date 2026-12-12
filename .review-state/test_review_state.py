"""Focused regression checks for the review ledger's resolution and commit guards."""

import sys
import tempfile
from argparse import Namespace
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent))
import review_state

ledger = {
    "version": review_state.SCHEMA_VERSION,
    "scope": "review-test",
    "round": 1,
    "findings": [
        {
            "id": "RV-1",
            "file": "example.py",
            "anchor": ["old implementation()"],
            "title": "Example defect",
            "tag": "bug",
            "severity": 2,
            "start_line": 1,
            "end_line": 1,
            "status": review_state.OPEN,
            "seen": 1,
            "thread": "thread-1",
        }
    ],
}
thread = [{"thread": "thread-1", "resolved": True, "resolved_by": "author"}]

with patch.object(review_state, "anchor_present", return_value=False):
    result = review_state.apply_threads(ledger, thread)
assert ledger["findings"][0]["status"] == review_state.OPEN
assert [item["id"] for item in result["needs_review"]] == ["RV-1"]
assert not result["fixed"]

with patch.object(review_state, "anchor_present", return_value=True):
    result = review_state.apply_threads(ledger, thread)
assert ledger["findings"][0]["status"] == review_state.REJECTED
assert [item["id"] for item in result["rejected"]] == ["RV-1"]

legacy = {
    "version": review_state.SCHEMA_VERSION,
    "scope": "review-test",
    "round": 1,
    "findings": [
        {
            "id": "RV-1",
            "file": "example.py",
            "anchor": ["old implementation()"],
            "fingerprint": "legacy-fingerprint",
            "title": "Example defect",
            "details": "The implementation is unsafe.",
            "tag": "bug",
            "severity": 2,
            "proposal": None,
            "status": review_state.REJECTED,
            "seen": 1,
            "thread": None,
        }
    ],
}
finding = {
    "file": "example.py",
    "anchor": ["old implementation()"],
    "fingerprint": review_state.fingerprint(
        "example.py", ["old implementation()"], "Example defect", "The implementation is unsafe."
    ),
    "title": "Example defect",
    "details": "The implementation is unsafe.",
    "tag": "bug",
    "severity": 2,
    "confidence": 9,
    "start_line": 1,
    "end_line": 1,
    "proposal": None,
    "matches": None,
}
result = review_state.record(legacy, [finding], review_state.DEFAULT_MIN_CONFIDENCE, "head")
assert [item["id"] for item in result["suppressed"]] == ["RV-1"]
assert not result["new"]

with tempfile.TemporaryDirectory() as directory:
    path = Path(directory) / "ledger.json"
    args = Namespace(
        scope="review-test",
        command="record",
        allow_dirty=True,
        min_confidence=review_state.DEFAULT_MIN_CONFIDENCE,
        reviewed="reviewed-head",
    )
    with (
        patch.object(review_state, "_ledger_path", return_value=path),
        patch.object(review_state, "_require_clean"),
        patch.object(
            review_state,
            "_reviewed_head",
            side_effect=["reviewed-head", "reviewed-head", review_state.LedgerError("moved")],
        ),
        patch.object(review_state, "_stdin_json", return_value=[]),
        patch.object(review_state, "save") as save,
    ):
        try:
            review_state.run(args)
        except review_state.LedgerError:
            pass
        else:
            raise AssertionError("record saved after HEAD moved before persistence")
        save.assert_not_called()

print("review_state regression checks passed")
