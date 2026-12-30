"""HTTP API server and static file host for Leave Tracker (Python + SQLite)."""

from __future__ import annotations

import argparse
import datetime as dt
import http.server
import json
import mimetypes
import pathlib
import re
import urllib.parse
from typing import Any

import db
import stepwise_bridge

ROOT_DIR = pathlib.Path(__file__).resolve().parent.parent
DIST_DIR = (ROOT_DIR / "dist").resolve()

MAX_BODY_BYTES = 64 * 1024
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
REQUEST_ID_RE = re.compile(r"^LR-\d+$")
EMPLOYEE_ID_RE = re.compile(r"^[a-z0-9-]+$")


def _validate_iso_date(value: Any, field: str) -> str:
    if not isinstance(value, str) or not DATE_RE.match(value):
        raise ValueError(f"{field} must be formatted as YYYY-MM-DD.")
    try:
        dt.date.fromisoformat(value)
    except ValueError as exc:
        raise ValueError(f"{field} is not a valid calendar date.") from exc
    return value


def _validate_leave_payload(payload: dict[str, Any]) -> tuple[str, str, str, str]:
    leave_type = payload.get("type")
    if not isinstance(leave_type, str) or leave_type not in db.VALID_LEAVE_TYPES:
        raise ValueError("Please select a valid leave type.")

    start_date = _validate_iso_date(payload.get("startDate"), "Start date")
    end_date = _validate_iso_date(payload.get("endDate"), "End date")
    if end_date < start_date:
        raise ValueError("End date must be on or after the start date.")

    reason = payload.get("reason")
    if not isinstance(reason, str) or not reason.strip():
        raise ValueError("Please add a brief reason for your leave request.")
    clean_reason = reason.strip()
    if len(clean_reason) > 500:
        raise ValueError("Reason must be 500 characters or fewer.")

    return leave_type, start_date, end_date, clean_reason


class LeaveTrackerHandler(http.server.BaseHTTPRequestHandler):
    server_version = "LeaveTrackerPython/1.0"

    def log_message(self, fmt: str, *args: Any) -> None:
        # Keep console output clean and concise.
        print(f"[python-api] {self.address_string()} - {fmt % args}", flush=True)

    def _send_json(self, status: int, body: dict[str, Any] | list[Any]) -> None:
        raw = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json_body(self) -> dict[str, Any]:
        length_header = self.headers.get("Content-Length")
        if not length_header:
            return {}
        try:
            length = int(length_header)
        except ValueError as exc:
            raise ValueError("Invalid Content-Length header.") from exc
        if length < 0 or length > MAX_BODY_BYTES:
            raise ValueError("Request payload is too large.")
        raw = self.rfile.read(length)
        if not raw:
            return {}
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ValueError("Request body must be valid JSON.") from exc
        if not isinstance(data, dict):
            raise ValueError("Request body must be a JSON object.")
        return data

    def _serve_static(self, url_path: str) -> None:
        if not DIST_DIR.exists():
            self._send_json(
                503,
                {"error": "Frontend build not found. Run npm run build first."},
            )
            return

        rel = url_path.lstrip("/")
        if not rel:
            rel = "index.html"
        candidate = (DIST_DIR / rel).resolve()
        if not candidate.is_relative_to(DIST_DIR):
            self._send_json(403, {"error": "Forbidden"})
            return

        if not candidate.is_file():
            # SPA fallback for client routes
            if "." in pathlib.Path(rel).name:
                self._send_json(404, {"error": "File not found"})
                return
            candidate = (DIST_DIR / "index.html").resolve()
            if not candidate.is_file():
                self._send_json(404, {"error": "index.html not found"})
                return

        mime_type, _ = mimetypes.guess_type(str(candidate))
        content = candidate.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime_type or "application/octet-stream")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("X-Content-Type-Options", "nosniff")
        if candidate.name == "index.html":
            self.send_header("Cache-Control", "no-store")
        else:
            self.send_header("Cache-Control", "public, max-age=3600")
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        try:
            if path == "/api/health":
                self._send_json(200, {"status": "ok", "database": "sqlite"})
                return

            if path == "/api/bootstrap":
                self._send_json(200, db.get_bootstrap_data())
                return

            if path == "/api/requests":
                qs = urllib.parse.parse_qs(parsed.query)
                emp_id = qs.get("employeeId", [None])[0]
                status = qs.get("status", [None])[0]
                if emp_id and not EMPLOYEE_ID_RE.match(emp_id):
                    self._send_json(400, {"error": "Invalid employeeId parameter."})
                    return
                if status and status not in db.VALID_STATUSES:
                    self._send_json(400, {"error": "Invalid status parameter."})
                    return
                self._send_json(200, {"requests": db.list_requests(emp_id, status)})
                return

            if path == "/api/workflow/status":
                self._send_json(200, stepwise_bridge.get_runtime_status())
                return

            workflow_match = re.match(r"^/api/requests/(LR-\d+)/workflow$", path)
            if workflow_match:
                req_id = workflow_match.group(1)
                self._send_json(200, db.get_workflow_trace(req_id))
                return

            if path.startswith("/api/"):
                self._send_json(404, {"error": "API endpoint not found."})
                return

            self._serve_static(path)
        except LookupError as exc:
            self._send_json(404, {"error": str(exc)})
        except Exception:
            self._send_json(500, {"error": "An unexpected server error occurred."})

    def do_POST(self) -> None:
        path = urllib.parse.urlparse(self.path).path

        try:
            if path == "/api/requests":
                payload = self._read_json_body()
                leave_type, start_date, end_date, reason = _validate_leave_payload(payload)
                employee_id = payload.get("employeeId", db.ACTIVE_EMPLOYEE_ID)
                if not isinstance(employee_id, str) or not EMPLOYEE_ID_RE.match(employee_id):
                    raise ValueError("Invalid employee identifier.")
                created = db.create_request(employee_id, leave_type, start_date, end_date, reason)
                stepwise_bridge.start_leave_workflow(created["id"])
                created = db.get_request_by_id(created["id"])
                self._send_json(201, {"request": created})
                return

            if path == "/api/reset":
                db.reset_db()
                self._send_json(200, db.get_bootstrap_data())
                return

            cancel_match = re.match(r"^/api/requests/(LR-\d+)/cancel$", path)
            if cancel_match:
                req_id = cancel_match.group(1)
                db.cancel_request(req_id)
                stepwise_bridge.cancel_leave_workflow(req_id)
                updated = db.get_request_by_id(req_id)
                self._send_json(200, {"request": updated})
                return

            review_match = re.match(r"^/api/requests/(LR-\d+)/review$", path)
            if review_match:
                req_id = review_match.group(1)
                payload = self._read_json_body()
                decision = payload.get("decision")
                remark = payload.get("remark")
                if not isinstance(decision, str):
                    raise ValueError("Decision is required.")
                if remark is not None and not isinstance(remark, str):
                    raise ValueError("Remark must be a string.")
                if isinstance(remark, str) and len(remark.strip()) > 500:
                    raise ValueError("Remark must be 500 characters or fewer.")
                stepwise_bridge.resume_leave_workflow(req_id, decision, remark)
                updated = db.get_request_by_id(req_id)
                self._send_json(200, {"request": updated})
                return

            self._send_json(404, {"error": "API endpoint not found."})
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except LookupError as exc:
            self._send_json(404, {"error": str(exc)})
        except Exception:
            self._send_json(500, {"error": "An unexpected server error occurred."})

    def do_PUT(self) -> None:
        path = urllib.parse.urlparse(self.path).path

        try:
            match = re.match(r"^/api/requests/(LR-\d+)$", path)
            if match:
                req_id = match.group(1)
                if not REQUEST_ID_RE.match(req_id):
                    raise ValueError("Invalid request ID.")
                payload = self._read_json_body()
                leave_type, start_date, end_date, reason = _validate_leave_payload(payload)
                db.update_request(req_id, leave_type, start_date, end_date, reason)
                stepwise_bridge.refresh_leave_workflow(req_id)
                updated = db.get_request_by_id(req_id)
                self._send_json(200, {"request": updated})
                return

            self._send_json(404, {"error": "API endpoint not found."})
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except LookupError as exc:
            self._send_json(404, {"error": str(exc)})
        except Exception:
            self._send_json(500, {"error": "An unexpected server error occurred."})


class ReusableHTTPServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main() -> None:
    parser = argparse.ArgumentParser(description="Leave Tracker Python + SQLite server")
    parser.add_argument("--host", default="127.0.0.1", help="Host interface to bind")
    parser.add_argument("--port", type=int, default=3001, help="TCP port to listen on")
    args = parser.parse_args()

    db.init_db()
    server = ReusableHTTPServer((args.host, args.port), LeaveTrackerHandler)
    print(f"[python-api] Listening on http://{args.host}:{args.port} (SQLite: {db.DB_PATH})", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
