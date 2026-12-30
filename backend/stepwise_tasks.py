"""CLI task runner invoked by Stepwise (flows/leave-approval.flow.yaml) or the local bridge.

Maintains strict stdout JSON purity so Stepwise can parse step outputs reliably.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from typing import Any

try:
    import db
except ImportError:
    from backend import db  # type: ignore[no-redef]

REQUEST_ID_RE = re.compile(r"^LR-\d+$")


def _validate_request_id(req_id: str) -> str:
    if not REQUEST_ID_RE.match(req_id):
        raise ValueError("Invalid request ID format.")
    return req_id


def run_validate(req_id: str) -> dict[str, Any]:
    _validate_request_id(req_id)
    conn = db.get_connection()
    try:
        req = conn.execute(
            "SELECT * FROM leave_requests WHERE id = ?",
            (req_id,),
        ).fetchone()
        if req is None:
            raise LookupError(f"Leave request {req_id} not found.")
        available_before = db.get_available_days_conn(
            conn, req["employee_id"], req["type"], exclude_request_id=req_id
        )
        days = int(req["days"])
        remaining_after = available_before - days
        valid = days > 0 and remaining_after >= 0
        summary = (
            f"Verified {days} {'day' if days == 1 else 'days'} against {available_before} available "
            f"({max(0, remaining_after)} remaining after approval)."
            if valid
            else f"Insufficient balance: needs {days} days, {available_before} available."
        )
        return {
            "valid": valid,
            "days": days,
            "available_before": available_before,
            "remaining_after": remaining_after,
            "summary": summary,
        }
    finally:
        conn.close()


def run_overlap(req_id: str) -> dict[str, Any]:
    _validate_request_id(req_id)
    conn = db.get_connection()
    try:
        req = conn.execute(
            "SELECT * FROM leave_requests WHERE id = ?",
            (req_id,),
        ).fetchone()
        if req is None:
            raise LookupError(f"Leave request {req_id} not found.")

        rows = conn.execute(
            """
            SELECT r.id, r.status, r.start_date, r.end_date, e.name
            FROM leave_requests r
            JOIN employees e ON e.id = r.employee_id
            WHERE r.id != ?
              AND r.employee_id != ?
              AND r.status IN ('Approved', 'Pending')
              AND r.start_date <= ?
              AND ? <= r.end_date
            ORDER BY r.start_date ASC
            """,
            (req_id, req["employee_id"], req["end_date"], req["start_date"]),
        ).fetchall()

        overlaps = [
            {
                "id": r["id"],
                "name": r["name"],
                "status": r["status"],
                "startDate": r["start_date"],
                "endDate": r["end_date"],
            }
            for r in rows
        ]
        if overlaps:
            names = ", ".join(f"{o['name']} ({o['status']})" for o in overlaps)
            summary = f"{len(overlaps)} overlapping team {'leave' if len(overlaps) == 1 else 'leaves'}: {names}."
        else:
            summary = "No overlapping team absences found for these dates."

        return {
            "overlap_count": len(overlaps),
            "overlaps": overlaps,
            "summary": summary,
        }
    finally:
        conn.close()


def run_apply(req_id: str, decision: str, remark: str | None) -> dict[str, Any]:
    _validate_request_id(req_id)
    updated = db.review_request(req_id, decision, remark)
    status = updated["status"]
    summary = (
        f"Marked {req_id} as {status} and deducted {updated['days']} "
        f"{'day' if updated['days'] == 1 else 'days'} from balance."
        if status == "Approved"
        else f"Marked {req_id} as {status} and released pending balance hold."
    )
    return {"status": status, "summary": summary}


def run_summary(req_id: str) -> dict[str, Any]:
    _validate_request_id(req_id)
    conn = db.get_connection()
    try:
        row = conn.execute(
            """
            SELECT r.*, e.name AS employee_name
            FROM leave_requests r
            JOIN employees e ON e.id = r.employee_id
            WHERE r.id = ?
            """,
            (req_id,),
        ).fetchone()
        if row is None:
            raise LookupError(f"Leave request {req_id} not found.")
        note = f" Remark: {row['manager_remark']}" if row["manager_remark"] else ""
        message = (
            f"{row['employee_name']}'s {row['type']} request ({row['start_date']} to {row['end_date']}, "
            f"{row['days']} {'day' if row['days'] == 1 else 'days'}) is {row['status']}.{note}"
        )
        return {"message": message, "summary": message}
    finally:
        conn.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Stepwise script executor for Leave Tracker")
    sub = parser.add_subparsers(dest="command", required=True)

    p_val = sub.add_parser("validate")
    p_val.add_argument("--request-id", required=True)

    p_ov = sub.add_parser("overlap")
    p_ov.add_argument("--request-id", required=True)

    p_app = sub.add_parser("apply")
    p_app.add_argument("--request-id", required=True)
    p_app.add_argument("--decision", required=True, choices=["Approved", "Rejected"])
    p_app.add_argument("--remark", default="")

    p_sum = sub.add_parser("summary")
    p_sum.add_argument("--request-id", required=True)

    args = parser.parse_args()
    db.init_db()

    try:
        if args.command == "validate":
            result = run_validate(args.request_id)
        elif args.command == "overlap":
            result = run_overlap(args.request_id)
        elif args.command == "apply":
            result = run_apply(args.request_id, args.decision, args.remark)
        else:
            result = run_summary(args.request_id)
        print(json.dumps(result))
    except Exception as exc:
        print(json.dumps({"error": str(exc)}), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
