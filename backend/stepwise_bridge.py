"""Bridge connecting Leave Tracker to the Stepwise CLI runtime (with built-in Python fallback).

When `stepwise` is installed on PATH, this bridge launches `flows/leave-approval.flow.yaml`
and fulfills its external `manager-approval` gate via subprocess without `shell=True`.
When `stepwise` is not installed (e.g. cloud preview without pip), it executes the same
stepwise_tasks.py handlers directly and records every step in SQLite `workflow_steps`.
"""

from __future__ import annotations

import json
import pathlib
import re
import shutil
import subprocess
from typing import Any

try:
    import db
    import stepwise_tasks
except ImportError:
    from backend import db, stepwise_tasks  # type: ignore[no-redef]

FLOW_FILE = pathlib.Path(__file__).resolve().parent.parent / "flows" / "leave-approval.flow.yaml"
JOB_ID_RE = re.compile(r"^job-[A-Za-z0-9-]+$")


def get_runtime_status() -> dict[str, Any]:
    binary = shutil.which("stepwise")
    return {
        "mode": "cli" if binary else "embedded",
        "cliAvailable": bool(binary),
        "flowFile": "flows/leave-approval.flow.yaml",
        "releaseFlowFile": "flows/verify-and-release.flow.yaml",
    }


def _try_start_cli(request_id: str) -> str | None:
    binary = shutil.which("stepwise")
    if not binary or not FLOW_FILE.is_file():
        return None
    try:
        proc = subprocess.run(
            [binary, "run", str(FLOW_FILE), "--input", f"request_id={request_id}", "--json"],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
        if proc.returncode in (0, 5) and proc.stdout.strip():
            parsed = json.loads(proc.stdout.strip())
            job_id = parsed.get("job_id") or parsed.get("id")
            if isinstance(job_id, str) and JOB_ID_RE.match(job_id):
                return job_id
    except (OSError, subprocess.SubprocessError, json.JSONDecodeError):
        return None
    return None


def _try_fulfill_cli(job_id: str | None, decision: str, remark: str | None) -> bool:
    if not job_id or not JOB_ID_RE.match(job_id):
        return False
    binary = shutil.which("stepwise")
    if not binary:
        return False
    payload = json.dumps({"decision": decision, "remark": (remark or "").strip()})
    try:
        proc = subprocess.run(
            [binary, "fulfill", job_id, payload],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
        return proc.returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def start_leave_workflow(request_id: str) -> None:
    """Runs validate-balance and check-overlap, then suspends at manager-approval."""
    val_out = stepwise_tasks.run_validate(request_id)
    ov_out = stepwise_tasks.run_overlap(request_id)
    cli_job_id = _try_start_cli(request_id)
    job_id = cli_job_id or f"local-{request_id.lower()}"

    db.save_workflow_step(
        request_id,
        "validate-balance",
        "script",
        "completed" if val_out["valid"] else "failed",
        val_out["summary"],
    )
    db.save_workflow_step(
        request_id,
        "check-overlap",
        "script",
        "completed",
        ov_out["summary"],
    )
    db.save_workflow_step(
        request_id,
        "manager-approval",
        "external",
        "suspended",
        "Paused at external human gate awaiting manager decision.",
    )
    db.save_workflow_step(
        request_id,
        "apply-decision",
        "script",
        "waiting",
        "Waiting for manager-approval gate output.",
    )
    db.save_workflow_step(
        request_id,
        "record-summary",
        "script",
        "waiting",
        "Waiting for decision to be applied.",
    )
    db.update_workflow_meta(request_id, job_id, "suspended", "manager-approval")


def refresh_leave_workflow(request_id: str) -> None:
    """Re-runs validation and overlap steps after a pending request is edited."""
    val_out = stepwise_tasks.run_validate(request_id)
    ov_out = stepwise_tasks.run_overlap(request_id)
    db.save_workflow_step(
        request_id,
        "validate-balance",
        "script",
        "completed" if val_out["valid"] else "failed",
        val_out["summary"],
    )
    db.save_workflow_step(
        request_id,
        "check-overlap",
        "script",
        "completed",
        ov_out["summary"],
    )
    db.save_workflow_step(
        request_id,
        "manager-approval",
        "external",
        "suspended",
        "Updated request re-validated and paused awaiting manager decision.",
    )
    db.update_workflow_step_only(request_id, "suspended", "manager-approval")


def cancel_leave_workflow(request_id: str) -> None:
    db.save_workflow_step(
        request_id,
        "manager-approval",
        "external",
        "cancelled",
        "Cancelled by employee before manager review.",
    )
    db.save_workflow_step(
        request_id,
        "apply-decision",
        "script",
        "skipped",
        "Skipped because request was cancelled.",
    )
    db.save_workflow_step(
        request_id,
        "record-summary",
        "script",
        "skipped",
        "Skipped because request was cancelled.",
    )
    db.update_workflow_step_only(request_id, "cancelled", "manager-approval")


def resume_leave_workflow(
    request_id: str,
    decision: str,
    remark: str | None,
    reviewer_id: str = db.ACTIVE_MANAGER_ID,
) -> dict[str, Any]:
    """Fulfills the suspended manager-approval gate and finishes remaining steps."""
    meta = db.get_workflow_meta(request_id)
    _try_fulfill_cli(meta.get("workflowJobId"), decision, remark)

    # Apply decision to SQLite via the same domain logic
    updated = db.review_request(request_id, decision, remark, reviewer_id=reviewer_id)
    sum_out = stepwise_tasks.run_summary(request_id)

    remark_note = f" Remark: {remark.strip()}" if remark and remark.strip() else ""
    db.save_workflow_step(
        request_id,
        "manager-approval",
        "external",
        "completed",
        f"Manager fulfilled gate with '{decision}'.{remark_note}",
    )
    apply_summary = (
        f"Marked {request_id} as Approved and deducted {updated['days']} "
        f"{'day' if updated['days'] == 1 else 'days'} from balance."
        if updated["status"] == "Approved"
        else f"Marked {request_id} as Rejected and released pending balance hold."
    )
    db.save_workflow_step(
        request_id,
        "apply-decision",
        "script",
        "completed",
        apply_summary,
    )
    db.save_workflow_step(
        request_id,
        "record-summary",
        "script",
        "completed",
        sum_out["message"],
    )
    db.update_workflow_step_only(request_id, "completed", "record-summary")
    return updated
