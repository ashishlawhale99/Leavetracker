# Leave Tracker

A full-stack web application built with **Python**, **React**, and **SQLite** to help organizations manage employee leave requests, approvals, balances, and team availability in one centralized place.

## Problem Statement

Many organizations still rely on emails and spreadsheets to handle leave requests. This fragmented approach makes it difficult to:

- Track each employee's remaining leave balance accurately
- Monitor approval statuses in real time
- Gain visibility into upcoming team availability
- Maintain a reliable history of past leave requests

## Tech Stack

- **Backend:** Python 3.11+ standard library HTTP server (`backend/server.py`) with server-side validation and REST API endpoints under `/api/*`
- **Database:** SQLite (`backend/leavetracker.db`) with normalized tables (`employees`, `leave_entitlements`, `leave_requests`, `app_meta`), foreign keys, `CHECK` constraints, WAL mode, and parameterized queries
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4

No third-party Python packages are required (`requirements.txt` uses Python's built-in `sqlite3` and `http.server` modules).

## Application Scope

### 1. Leave Request Management
- Submit new leave requests with leave type, start date, end date, and reason
- View all submitted requests with their current status (`Pending`, `Approved`, `Rejected`, `Cancelled`)
- Edit or cancel pending requests before they are reviewed
- Searchable history of past and upcoming leave requests

### 2. Leave Approval
- Dedicated queue for managers to review pending leave requests
- Approve or reject requests with remarks (required for rejections)
- Automatic server-side updates to request status and employee leave balance upon approval
- Overlap detection highlighting colleagues with approved or pending leave on overlapping dates

### 3. Leave Balance
- Track annual allocations, days used, pending holds, and remaining balance per leave type
- Server-side balance validation preventing requests that exceed available balances
- Balance impact ledger showing every approved and pending entry

### 4. Dashboard
- **Employee view:** Remaining leave balances, pending requests, upcoming time off, and team availability
- **Manager view:** Pending approvals, team members out today, available headcount, and 10-weekday team availability calendar

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check confirming SQLite backend availability |
| `GET` | `/api/bootstrap` | Returns employees, leave entitlements, requests, and active personas |
| `GET` | `/api/requests` | Lists leave requests (optional `?employeeId=` and `?status=` filters) |
| `POST` | `/api/requests` | Validates dates/balance and creates a new `Pending` request |
| `PUT` | `/api/requests/:id` | Updates a `Pending` request with server-side re-validation |
| `POST` | `/api/requests/:id/cancel` | Cancels a `Pending` request and releases its balance hold |
| `POST` | `/api/requests/:id/review` | Fulfills the Stepwise `manager-approval` gate and updates SQLite |
| `GET` | `/api/requests/:id/workflow` | Returns the persisted Stepwise workflow steps for a leave request |
| `GET` | `/api/workflow/status` | Reports whether the `stepwise` CLI binary or embedded runner is active |
| `POST` | `/api/reset` | Resets SQLite database tables to initial sample records |

## Stepwise Integration

This project includes declarative **Stepwise** (`.flow.yaml`) workflows and a Python bridge:

- **`flows/leave-approval.flow.yaml`**: Runs `validate-balance` → `check-overlap` → pauses at the `manager-approval` (`executor: external`) human gate → `apply-decision` → `record-summary`.
- **`flows/verify-and-release.flow.yaml`**: Repo verification pipeline (`npm run lint` → Python syntax checks → `npm run build` → human release approval gate).
- **`backend/stepwise_tasks.py`**: CLI script called by Stepwise `executor: script` steps (`validate`, `overlap`, `apply`, `summary`) with strict JSON stdout output.
- **`backend/stepwise_bridge.py`**: Automatically invokes the local `stepwise` CLI (`run` / `fulfill`) when installed on `PATH`, and falls back seamlessly to running the exact same Python step handlers in-process and recording every step in SQLite (`workflow_steps`).

### Running Flows Locally with Stepwise CLI
```bash
# Run the leave approval flow directly
stepwise run flows/leave-approval.flow.yaml --input request_id=LR-1044

# Fulfill the paused manager-approval gate
stepwise fulfill <job-id> '{"decision": "Approved", "remark": "Coverage confirmed"}'

# Run the verification & release pipeline
stepwise run flows/verify-and-release.flow.yaml
```

## Project Structure

```text
flows/
  leave-approval.flow.yaml      # Stepwise leave approval DAG with human gate
  verify-and-release.flow.yaml  # Stepwise build & release verification DAG
backend/
  db.py                         # SQLite schema, migrations, seeding, and workflow queries
  server.py                     # Python HTTP REST API and static dist/ server
  stepwise_tasks.py             # JSON CLI executor invoked by Stepwise steps
  stepwise_bridge.py            # Stepwise CLI integration with embedded Python fallback
scripts/
  dev.mjs                       # Starts Python API (127.0.0.1:3001) + Vite dev server (0.0.0.0:3000)
src/
  api/leaveApi.ts               # Typed fetch client for /api/*
  components/                   # Dashboard, Requests, Approvals, Balance, Calendar, and Modals
  hooks/                        # useLeaveStore state hook backed by the Python API
  types/                        # Shared TypeScript interfaces and enums
  utils/                        # Working-day calculation and date formatting helpers
```

## Running Locally

### Development
Runs both the Python + SQLite API (`127.0.0.1:3001`) and Vite React dev server (`0.0.0.0:3000`) with `/api` proxying:

```bash
npm install
npm run dev
```

### Production Build & Start
Builds the React frontend into `dist/` and serves both `/api/*` and the compiled SPA from Python on port `3000`:

```bash
npm run build
npm run start
```