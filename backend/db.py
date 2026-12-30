"""Database schema, seeding, and parameterized SQLite queries for Leave Tracker."""

from __future__ import annotations

import datetime as dt
import pathlib
import sqlite3
import threading
from typing import Any

DB_PATH = pathlib.Path(__file__).resolve().parent / "leavetracker.db"
ACTIVE_EMPLOYEE_ID = "emp-maya"
ACTIVE_MANAGER_ID = "emp-priya"

VALID_LEAVE_TYPES = (
    "Annual Leave",
    "Sick Leave",
    "Personal Leave",
    "Parental Leave",
)

VALID_STATUSES = ("Pending", "Approved", "Rejected", "Cancelled")

_WRITE_LOCK = threading.Lock()

EMPLOYEES_SEED = [
    (
        "emp-maya",
        "Maya Patel",
        "MP",
        "Senior Software Engineer",
        "Product Engineering",
        "maya.patel@company.com",
    ),
    (
        "emp-priya",
        "Priya Nair",
        "PN",
        "Engineering Manager",
        "Product Engineering",
        "priya.nair@company.com",
    ),
    (
        "emp-daniel",
        "Daniel Brooks",
        "DB",
        "Backend Engineer",
        "Product Engineering",
        "daniel.brooks@company.com",
    ),
    (
        "emp-lucas",
        "Lucas Meyer",
        "LM",
        "Product Designer",
        "Design",
        "lucas.meyer@company.com",
    ),
    (
        "emp-hannah",
        "Hannah Kim",
        "HK",
        "QA Automation Lead",
        "Quality Engineering",
        "hannah.kim@company.com",
    ),
    (
        "emp-omar",
        "Omar Hassan",
        "OH",
        "Frontend Engineer",
        "Product Engineering",
        "omar.hassan@company.com",
    ),
]

ENTITLEMENTS_SEED = [
    (
        "Annual Leave",
        20,
        "Up to 5 unused days carry over into Q1.",
        "Submit at least 5 business days ahead for trips over 3 days.",
    ),
    (
        "Sick Leave",
        10,
        "Resets annually with no carry-over.",
        "No advance notice required. Medical note after 3 consecutive days.",
    ),
    (
        "Personal Leave",
        5,
        "Resets annually with no carry-over.",
        "Submit at least 2 business days in advance when possible.",
    ),
    (
        "Parental Leave",
        10,
        "Available within 12 months of qualifying event.",
        "Coordinate dates with your manager 2 weeks before leave starts.",
    ),
]


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


def ensure_weekday(date_val: dt.date) -> dt.date:
    if date_val.weekday() == 5:
        return date_val + dt.timedelta(days=2)
    if date_val.weekday() == 6:
        return date_val + dt.timedelta(days=1)
    return date_val


def add_business_days(start: dt.date, count: int) -> dt.date:
    cursor = start
    added = 0
    while added < count:
        cursor += dt.timedelta(days=1)
        if cursor.weekday() < 5:
            added += 1
    return cursor


def count_business_days(start_iso: str, end_iso: str) -> int:
    start = dt.date.fromisoformat(start_iso)
    end = dt.date.fromisoformat(end_iso)
    if end < start:
        return 0
    total = 0
    cursor = start
    while cursor <= end:
        if cursor.weekday() < 5:
            total += 1
        cursor += dt.timedelta(days=1)
    return total


def _make_seed_request(
    req_id: str,
    employee_id: str,
    leave_type: str,
    start_offset_days: int,
    business_duration: int,
    reason: str,
    status: str,
    submitted_offset_days: int,
    reviewed_by: str | None = None,
    reviewed_offset_days: int | None = None,
    manager_remark: str | None = None,
) -> tuple[Any, ...]:
    today = dt.date.today()
    start_date = ensure_weekday(today + dt.timedelta(days=start_offset_days))
    end_date = (
        start_date
        if business_duration <= 1
        else add_business_days(start_date, business_duration - 1)
    )
    days = count_business_days(start_date.isoformat(), end_date.isoformat())
    now = dt.datetime.now(dt.timezone.utc)
    submitted_at = (now + dt.timedelta(days=submitted_offset_days)).isoformat()
    reviewed_at = (
        (now + dt.timedelta(days=reviewed_offset_days)).isoformat()
        if reviewed_offset_days is not None
        else None
    )
    return (
        req_id,
        employee_id,
        leave_type,
        start_date.isoformat(),
        end_date.isoformat(),
        days,
        reason,
        status,
        submitted_at,
        reviewed_by,
        reviewed_at,
        manager_remark,
    )


def _seed_requests_rows() -> list[tuple[Any, ...]]:
    return [
        _make_seed_request(
            "LR-1041",
            "emp-maya",
            "Annual Leave",
            -42,
            4,
            "Autumn family trip out of state.",
            "Approved",
            -55,
            "Priya Nair",
            -53,
            "Enjoy the trip. Handover notes look complete.",
        ),
        _make_seed_request(
            "LR-1042",
            "emp-maya",
            "Sick Leave",
            -18,
            2,
            "Recovery from flu and follow-up clinic visit.",
            "Approved",
            -19,
            "Priya Nair",
            -18,
            "Approved. Hope you feel better soon.",
        ),
        _make_seed_request(
            "LR-1043",
            "emp-maya",
            "Personal Leave",
            -9,
            1,
            "Home utility installation and inspection appointment.",
            "Approved",
            -14,
            "Priya Nair",
            -13,
        ),
        _make_seed_request(
            "LR-1044",
            "emp-maya",
            "Annual Leave",
            6,
            3,
            "Extended weekend visit for a cousin's wedding.",
            "Pending",
            -2,
        ),
        _make_seed_request(
            "LR-1045",
            "emp-maya",
            "Personal Leave",
            -26,
            1,
            "Errand request conflicting with quarterly release cut.",
            "Rejected",
            -30,
            "Priya Nair",
            -29,
            "Please move this one day later after the release freeze lifts.",
        ),
        _make_seed_request(
            "LR-1046",
            "emp-daniel",
            "Annual Leave",
            0,
            3,
            "Short mountain cabin break with family.",
            "Approved",
            -10,
            "Priya Nair",
            -9,
            "Coverage confirmed with Omar.",
        ),
        _make_seed_request(
            "LR-1047",
            "emp-lucas",
            "Annual Leave",
            7,
            4,
            "Annual winter break traveling home.",
            "Approved",
            -12,
            "Priya Nair",
            -11,
            "Approved — please share Figma handoff links beforehand.",
        ),
        _make_seed_request(
            "LR-1048",
            "emp-hannah",
            "Annual Leave",
            6,
            2,
            "Visiting parents and attending local family gathering.",
            "Pending",
            -1,
        ),
        _make_seed_request(
            "LR-1049",
            "emp-omar",
            "Sick Leave",
            3,
            1,
            "Scheduled dental surgery and afternoon recovery.",
            "Pending",
            -1,
        ),
        _make_seed_request(
            "LR-1050",
            "emp-daniel",
            "Personal Leave",
            14,
            2,
            "Moving into a new apartment.",
            "Pending",
            0,
        ),
        _make_seed_request(
            "LR-1051",
            "emp-hannah",
            "Sick Leave",
            -11,
            1,
            "Migraine recovery day.",
            "Approved",
            -11,
            "Priya Nair",
            -10,
        ),
    ]


def init_db() -> None:
    with _WRITE_LOCK:
        conn = get_connection()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS employees (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    initials TEXT NOT NULL,
                    role_title TEXT NOT NULL,
                    department TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE
                );

                CREATE TABLE IF NOT EXISTS leave_entitlements (
                    type TEXT PRIMARY KEY,
                    annual_allowance INTEGER NOT NULL CHECK (annual_allowance >= 0),
                    carry_over_policy TEXT NOT NULL,
                    notice_rule TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS leave_requests (
                    id TEXT PRIMARY KEY,
                    employee_id TEXT NOT NULL,
                    type TEXT NOT NULL,
                    start_date TEXT NOT NULL,
                    end_date TEXT NOT NULL,
                    days INTEGER NOT NULL CHECK (days > 0),
                    reason TEXT NOT NULL,
                    status TEXT NOT NULL CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Cancelled')),
                    submitted_at TEXT NOT NULL,
                    reviewed_by TEXT,
                    reviewed_at TEXT,
                    manager_remark TEXT,
                    workflow_job_id TEXT,
                    workflow_state TEXT NOT NULL DEFAULT 'suspended',
                    workflow_step TEXT NOT NULL DEFAULT 'manager-approval',
                    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
                    FOREIGN KEY (type) REFERENCES leave_entitlements(type) ON DELETE RESTRICT
                );

                CREATE TABLE IF NOT EXISTS workflow_steps (
                    request_id TEXT NOT NULL,
                    step_name TEXT NOT NULL,
                    executor TEXT NOT NULL CHECK (executor IN ('script', 'external')),
                    status TEXT NOT NULL CHECK (status IN ('waiting', 'running', 'suspended', 'completed', 'failed', 'cancelled', 'skipped')),
                    summary TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (request_id, step_name),
                    FOREIGN KEY (request_id) REFERENCES leave_requests(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS app_meta (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
                """
            )
            _migrate_workflow_columns(conn)
            emp_count = conn.execute("SELECT COUNT(*) FROM employees").fetchone()[0]
            if emp_count == 0:
                _populate_seed(conn)
            _backfill_workflow_steps(conn)
            conn.commit()
        finally:
            conn.close()


def _migrate_workflow_columns(conn: sqlite3.Connection) -> None:
    cols = {row["name"] for row in conn.execute("PRAGMA table_info(leave_requests)").fetchall()}
    if "workflow_job_id" not in cols:
        conn.execute("ALTER TABLE leave_requests ADD COLUMN workflow_job_id TEXT")
    if "workflow_state" not in cols:
        conn.execute(
            "ALTER TABLE leave_requests ADD COLUMN workflow_state TEXT NOT NULL DEFAULT 'suspended'"
        )
    if "workflow_step" not in cols:
        conn.execute(
            "ALTER TABLE leave_requests ADD COLUMN workflow_step TEXT NOT NULL DEFAULT 'manager-approval'"
        )


def _backfill_workflow_steps(conn: sqlite3.Connection) -> None:
    rows = conn.execute("SELECT * FROM leave_requests").fetchall()
    for req in rows:
        count = conn.execute(
            "SELECT COUNT(*) FROM workflow_steps WHERE request_id = ?",
            (req["id"],),
        ).fetchone()[0]
        if count > 0:
            continue

        req_id = req["id"]
        status = req["status"]
        days = int(req["days"])
        ts = req["reviewed_at"] or req["submitted_at"]
        job_id = req["workflow_job_id"] or f"local-{req_id.lower()}"
        day_label = "day" if days == 1 else "days"

        if status == "Pending":
            wf_state = "suspended"
            wf_step = "manager-approval"
            steps = [
                (req_id, "validate-balance", "script", "completed", f"Verified {days} {day_label} against available leave balance.", ts),
                (req_id, "check-overlap", "script", "completed", "Checked team availability across overlapping dates.", ts),
                (req_id, "manager-approval", "external", "suspended", "Paused at external human gate awaiting manager decision.", ts),
                (req_id, "apply-decision", "script", "waiting", "Waiting for manager-approval gate output.", ts),
                (req_id, "record-summary", "script", "waiting", "Waiting for decision to be applied.", ts),
            ]
        elif status in ("Approved", "Rejected"):
            wf_state = "completed"
            wf_step = "record-summary"
            remark = f" Remark: {req['manager_remark']}" if req["manager_remark"] else ""
            reviewer = req["reviewed_by"] or "Manager"
            apply_msg = (
                f"Marked {req_id} as Approved and deducted {days} {day_label} from balance."
                if status == "Approved"
                else f"Marked {req_id} as Rejected and released pending balance hold."
            )
            steps = [
                (req_id, "validate-balance", "script", "completed", f"Verified {days} {day_label} against available leave balance.", req["submitted_at"]),
                (req_id, "check-overlap", "script", "completed", "Checked team availability across overlapping dates.", req["submitted_at"]),
                (req_id, "manager-approval", "external", "completed", f"{reviewer} fulfilled gate with '{status}'.{remark}", ts),
                (req_id, "apply-decision", "script", "completed", apply_msg, ts),
                (req_id, "record-summary", "script", "completed", f"Leave request {req_id} finalized as {status}.", ts),
            ]
        else:
            wf_state = "cancelled"
            wf_step = "manager-approval"
            steps = [
                (req_id, "validate-balance", "script", "completed", f"Verified {days} {day_label} against available leave balance.", req["submitted_at"]),
                (req_id, "check-overlap", "script", "completed", "Checked team availability across overlapping dates.", req["submitted_at"]),
                (req_id, "manager-approval", "external", "cancelled", "Cancelled by employee before manager review.", ts),
                (req_id, "apply-decision", "script", "skipped", "Skipped because request was cancelled.", ts),
                (req_id, "record-summary", "script", "skipped", "Skipped because request was cancelled.", ts),
            ]

        conn.executemany(
            """
            INSERT OR REPLACE INTO workflow_steps (
                request_id, step_name, executor, status, summary, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            steps,
        )
        conn.execute(
            """
            UPDATE leave_requests
            SET workflow_job_id = ?, workflow_state = ?, workflow_step = ?
            WHERE id = ?
            """,
            (job_id, wf_state, wf_step, req_id),
        )


def _populate_seed(conn: sqlite3.Connection) -> None:
    conn.executemany(
        """
        INSERT INTO employees (id, name, initials, role_title, department, email)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        EMPLOYEES_SEED,
    )
    conn.executemany(
        """
        INSERT INTO leave_entitlements (type, annual_allowance, carry_over_policy, notice_rule)
        VALUES (?, ?, ?, ?)
        """,
        ENTITLEMENTS_SEED,
    )
    conn.executemany(
        """
        INSERT INTO leave_requests (
            id, employee_id, type, start_date, end_date, days,
            reason, status, submitted_at, reviewed_by, reviewed_at, manager_remark
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        _seed_requests_rows(),
    )
    conn.execute(
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)",
        ("next_request_number", "1052"),
    )


def reset_db() -> None:
    with _WRITE_LOCK:
        conn = get_connection()
        try:
            conn.execute("DELETE FROM workflow_steps")
            conn.execute("DELETE FROM leave_requests")
            conn.execute("DELETE FROM leave_entitlements")
            conn.execute("DELETE FROM employees")
            conn.execute("DELETE FROM app_meta")
            _populate_seed(conn)
            _backfill_workflow_steps(conn)
            conn.commit()
        finally:
            conn.close()


def _row_to_employee(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "initials": row["initials"],
        "roleTitle": row["role_title"],
        "department": row["department"],
        "email": row["email"],
    }


def _row_to_entitlement(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "type": row["type"],
        "annualAllowance": row["annual_allowance"],
        "carryOverPolicy": row["carry_over_policy"],
        "noticeRule": row["notice_rule"],
    }


def _row_to_request(row: sqlite3.Row) -> dict[str, Any]:
    item: dict[str, Any] = {
        "id": row["id"],
        "employeeId": row["employee_id"],
        "type": row["type"],
        "startDate": row["start_date"],
        "endDate": row["end_date"],
        "days": row["days"],
        "reason": row["reason"],
        "status": row["status"],
        "submittedAt": row["submitted_at"],
    }
    if row["reviewed_by"] is not None:
        item["reviewedBy"] = row["reviewed_by"]
    if row["reviewed_at"] is not None:
        item["reviewedAt"] = row["reviewed_at"]
    if row["manager_remark"] is not None:
        item["managerRemark"] = row["manager_remark"]
    keys = row.keys()
    if "workflow_job_id" in keys and row["workflow_job_id"] is not None:
        item["workflowJobId"] = row["workflow_job_id"]
    if "workflow_state" in keys and row["workflow_state"] is not None:
        item["workflowState"] = row["workflow_state"]
    if "workflow_step" in keys and row["workflow_step"] is not None:
        item["workflowStep"] = row["workflow_step"]
    return item


def get_bootstrap_data() -> dict[str, Any]:
    conn = get_connection()
    try:
        employees = [
            _row_to_employee(r)
            for r in conn.execute("SELECT * FROM employees ORDER BY rowid").fetchall()
        ]
        entitlements = [
            _row_to_entitlement(r)
            for r in conn.execute("SELECT * FROM leave_entitlements ORDER BY rowid").fetchall()
        ]
        requests = [
            _row_to_request(r)
            for r in conn.execute(
                "SELECT * FROM leave_requests ORDER BY submitted_at DESC, id DESC"
            ).fetchall()
        ]
        return {
            "employees": employees,
            "entitlements": entitlements,
            "requests": requests,
            "activeEmployeeId": ACTIVE_EMPLOYEE_ID,
            "activeManagerId": ACTIVE_MANAGER_ID,
        }
    finally:
        conn.close()


def list_requests(
    employee_id: str | None = None,
    status: str | None = None,
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []
    if employee_id:
        clauses.append("employee_id = ?")
        params.append(employee_id)
    if status:
        clauses.append("status = ?")
        params.append(status)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    sql = f"SELECT * FROM leave_requests {where_sql} ORDER BY start_date DESC, id DESC"

    conn = get_connection()
    try:
        return [_row_to_request(r) for r in conn.execute(sql, params).fetchall()]
    finally:
        conn.close()


def _available_days_for(
    conn: sqlite3.Connection,
    employee_id: str,
    leave_type: str,
    exclude_request_id: str | None = None,
) -> int:
    ent = conn.execute(
        "SELECT annual_allowance FROM leave_entitlements WHERE type = ?",
        (leave_type,),
    ).fetchone()
    if ent is None:
        raise ValueError("Invalid leave type.")
    allowance = int(ent["annual_allowance"])

    if exclude_request_id:
        row = conn.execute(
            """
            SELECT COALESCE(SUM(days), 0) AS reserved
            FROM leave_requests
            WHERE employee_id = ?
              AND type = ?
              AND status IN ('Approved', 'Pending')
              AND id != ?
            """,
            (employee_id, leave_type, exclude_request_id),
        ).fetchone()
    else:
        row = conn.execute(
            """
            SELECT COALESCE(SUM(days), 0) AS reserved
            FROM leave_requests
            WHERE employee_id = ?
              AND type = ?
              AND status IN ('Approved', 'Pending')
            """,
            (employee_id, leave_type),
        ).fetchone()

    reserved = int(row["reserved"]) if row else 0
    return max(0, allowance - reserved)


def get_available_days_conn(
    conn: sqlite3.Connection,
    employee_id: str,
    leave_type: str,
    exclude_request_id: str | None = None,
) -> int:
    return _available_days_for(conn, employee_id, leave_type, exclude_request_id)


def get_request_by_id(req_id: str) -> dict[str, Any]:
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM leave_requests WHERE id = ?", (req_id,)).fetchone()
        if row is None:
            raise LookupError("Leave request not found.")
        return _row_to_request(row)
    finally:
        conn.close()


def save_workflow_step(
    req_id: str,
    step_name: str,
    executor: str,
    status: str,
    summary: str,
) -> None:
    updated_at = dt.datetime.now(dt.timezone.utc).isoformat()
    with _WRITE_LOCK:
        conn = get_connection()
        try:
            conn.execute(
                """
                INSERT OR REPLACE INTO workflow_steps (
                    request_id, step_name, executor, status, summary, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (req_id, step_name, executor, status, summary, updated_at),
            )
            conn.commit()
        finally:
            conn.close()


def update_workflow_meta(
    req_id: str,
    job_id: str,
    state: str,
    current_step: str,
) -> None:
    with _WRITE_LOCK:
        conn = get_connection()
        try:
            conn.execute(
                """
                UPDATE leave_requests
                SET workflow_job_id = ?, workflow_state = ?, workflow_step = ?
                WHERE id = ?
                """,
                (job_id, state, current_step, req_id),
            )
            conn.commit()
        finally:
            conn.close()


def update_workflow_step_only(req_id: str, state: str, current_step: str) -> None:
    with _WRITE_LOCK:
        conn = get_connection()
        try:
            conn.execute(
                """
                UPDATE leave_requests
                SET workflow_state = ?, workflow_step = ?
                WHERE id = ?
                """,
                (state, current_step, req_id),
            )
            conn.commit()
        finally:
            conn.close()


def get_workflow_meta(req_id: str) -> dict[str, Any]:
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT workflow_job_id, workflow_state, workflow_step FROM leave_requests WHERE id = ?",
            (req_id,),
        ).fetchone()
        if row is None:
            raise LookupError("Leave request not found.")
        return {
            "workflowJobId": row["workflow_job_id"],
            "workflowState": row["workflow_state"],
            "workflowStep": row["workflow_step"],
        }
    finally:
        conn.close()


_STEP_ORDER = (
    "validate-balance",
    "check-overlap",
    "manager-approval",
    "apply-decision",
    "record-summary",
)


def get_workflow_trace(req_id: str) -> dict[str, Any]:
    conn = get_connection()
    try:
        req = conn.execute(
            "SELECT id, workflow_job_id, workflow_state, workflow_step FROM leave_requests WHERE id = ?",
            (req_id,),
        ).fetchone()
        if req is None:
            raise LookupError("Leave request not found.")
        rows = conn.execute(
            "SELECT * FROM workflow_steps WHERE request_id = ?",
            (req_id,),
        ).fetchall()
        order_index = {name: idx for idx, name in enumerate(_STEP_ORDER)}
        steps = sorted(
            [
                {
                    "stepName": r["step_name"],
                    "executor": r["executor"],
                    "status": r["status"],
                    "summary": r["summary"],
                    "updatedAt": r["updated_at"],
                }
                for r in rows
            ],
            key=lambda item: order_index.get(item["stepName"], 99),
        )
        return {
            "requestId": req["id"],
            "flowName": "leave-approval",
            "flowFile": "flows/leave-approval.flow.yaml",
            "jobId": req["workflow_job_id"],
            "state": req["workflow_state"],
            "currentStep": req["workflow_step"],
            "steps": steps,
        }
    finally:
        conn.close()


def create_request(
    employee_id: str,
    leave_type: str,
    start_date: str,
    end_date: str,
    reason: str,
) -> dict[str, Any]:
    days = count_business_days(start_date, end_date)
    if days <= 0:
        raise ValueError("Selected dates must include at least one working day.")

    with _WRITE_LOCK:
        conn = get_connection()
        try:
            emp = conn.execute(
                "SELECT id FROM employees WHERE id = ?",
                (employee_id,),
            ).fetchone()
            if emp is None:
                raise LookupError("Employee not found.")

            available = _available_days_for(conn, employee_id, leave_type)
            if days > available:
                raise ValueError(
                    f"This request needs {days} {'day' if days == 1 else 'days'}, "
                    f"but only {available} {'day' if available == 1 else 'days'} of {leave_type} remain available."
                )

            meta = conn.execute(
                "SELECT value FROM app_meta WHERE key = ?",
                ("next_request_number",),
            ).fetchone()
            next_num = int(meta["value"]) if meta else 1052
            req_id = f"LR-{next_num}"
            submitted_at = dt.datetime.now(dt.timezone.utc).isoformat()

            conn.execute(
                """
                INSERT INTO leave_requests (
                    id, employee_id, type, start_date, end_date, days,
                    reason, status, submitted_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending', ?)
                """,
                (req_id, employee_id, leave_type, start_date, end_date, days, reason, submitted_at),
            )
            conn.execute(
                "INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)",
                ("next_request_number", str(next_num + 1)),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM leave_requests WHERE id = ?",
                (req_id,),
            ).fetchone()
            return _row_to_request(row)
        finally:
            conn.close()


def update_request(
    req_id: str,
    leave_type: str,
    start_date: str,
    end_date: str,
    reason: str,
) -> dict[str, Any]:
    days = count_business_days(start_date, end_date)
    if days <= 0:
        raise ValueError("Selected dates must include at least one working day.")

    with _WRITE_LOCK:
        conn = get_connection()
        try:
            existing = conn.execute(
                "SELECT * FROM leave_requests WHERE id = ?",
                (req_id,),
            ).fetchone()
            if existing is None:
                raise LookupError("Leave request not found.")
            if existing["status"] != "Pending":
                raise ValueError("Only pending leave requests can be edited.")

            available = _available_days_for(
                conn, existing["employee_id"], leave_type, exclude_request_id=req_id
            )
            if days > available:
                raise ValueError(
                    f"This request needs {days} {'day' if days == 1 else 'days'}, "
                    f"but only {available} {'day' if available == 1 else 'days'} of {leave_type} remain available."
                )

            conn.execute(
                """
                UPDATE leave_requests
                SET type = ?, start_date = ?, end_date = ?, days = ?, reason = ?
                WHERE id = ?
                """,
                (leave_type, start_date, end_date, days, reason, req_id),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM leave_requests WHERE id = ?",
                (req_id,),
            ).fetchone()
            return _row_to_request(row)
        finally:
            conn.close()


def cancel_request(req_id: str) -> dict[str, Any]:
    with _WRITE_LOCK:
        conn = get_connection()
        try:
            existing = conn.execute(
                "SELECT * FROM leave_requests WHERE id = ?",
                (req_id,),
            ).fetchone()
            if existing is None:
                raise LookupError("Leave request not found.")
            if existing["status"] != "Pending":
                raise ValueError("Only pending leave requests can be cancelled.")

            conn.execute(
                "UPDATE leave_requests SET status = 'Cancelled' WHERE id = ?",
                (req_id,),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM leave_requests WHERE id = ?",
                (req_id,),
            ).fetchone()
            return _row_to_request(row)
        finally:
            conn.close()


def review_request(
    req_id: str,
    decision: str,
    remark: str | None,
    reviewer_id: str = ACTIVE_MANAGER_ID,
) -> dict[str, Any]:
    if decision not in ("Approved", "Rejected"):
        raise ValueError("Decision must be 'Approved' or 'Rejected'.")
    if decision == "Rejected" and not (remark and remark.strip()):
        raise ValueError("Please include a brief reason when rejecting a leave request.")

    with _WRITE_LOCK:
        conn = get_connection()
        try:
            existing = conn.execute(
                "SELECT * FROM leave_requests WHERE id = ?",
                (req_id,),
            ).fetchone()
            if existing is None:
                raise LookupError("Leave request not found.")
            if existing["status"] != "Pending":
                raise ValueError("Only pending leave requests can be reviewed.")

            if decision == "Approved":
                available = _available_days_for(
                    conn, existing["employee_id"], existing["type"], exclude_request_id=req_id
                )
                if int(existing["days"]) > available:
                    raise ValueError(
                        "Cannot approve request because it exceeds the employee's remaining balance."
                    )

            reviewer = conn.execute(
                "SELECT name FROM employees WHERE id = ?",
                (reviewer_id,),
            ).fetchone()
            reviewer_name = reviewer["name"] if reviewer else "Manager"
            reviewed_at = dt.datetime.now(dt.timezone.utc).isoformat()
            clean_remark = remark.strip() if remark and remark.strip() else None

            conn.execute(
                """
                UPDATE leave_requests
                SET status = ?, reviewed_by = ?, reviewed_at = ?, manager_remark = ?
                WHERE id = ?
                """,
                (decision, reviewer_name, reviewed_at, clean_remark, req_id),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM leave_requests WHERE id = ?",
                (req_id,),
            ).fetchone()
            return _row_to_request(row)
        finally:
            conn.close()
