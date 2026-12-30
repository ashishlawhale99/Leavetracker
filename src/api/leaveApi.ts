import {
  Employee,
  LeaveEntitlement,
  LeaveFormInput,
  LeaveRequest,
  LeaveStatus,
  WorkflowTrace,
} from '../types/leave';

export interface BootstrapPayload {
  employees: Employee[];
  entitlements: LeaveEntitlement[];
  requests: LeaveRequest[];
  activeEmployeeId: string;
  activeManagerId: string;
}

async function parseResponse<T>(response: Response): Promise<T> {
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response fallback
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${response.status}).`;
    throw new Error(message);
  }

  return data as T;
}

export async function fetchBootstrap(): Promise<BootstrapPayload> {
  const res = await fetch('/api/bootstrap', {
    headers: { Accept: 'application/json' },
  });
  return parseResponse<BootstrapPayload>(res);
}

export async function fetchWorkflowTrace(requestId: string): Promise<WorkflowTrace> {
  const res = await fetch(`/api/requests/${encodeURIComponent(requestId)}/workflow`, {
    headers: { Accept: 'application/json' },
  });
  return parseResponse<WorkflowTrace>(res);
}

export async function createLeaveRequest(
  employeeId: string,
  input: LeaveFormInput,
): Promise<LeaveRequest> {
  const res = await fetch('/api/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      employeeId,
      type: input.type,
      startDate: input.startDate,
      endDate: input.endDate,
      reason: input.reason,
    }),
  });
  const data = await parseResponse<{ request: LeaveRequest }>(res);
  return data.request;
}

export async function updateLeaveRequest(
  id: string,
  input: LeaveFormInput,
): Promise<LeaveRequest> {
  const res = await fetch(`/api/requests/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      type: input.type,
      startDate: input.startDate,
      endDate: input.endDate,
      reason: input.reason,
    }),
  });
  const data = await parseResponse<{ request: LeaveRequest }>(res);
  return data.request;
}

export async function cancelLeaveRequest(id: string): Promise<LeaveRequest> {
  const res = await fetch(`/api/requests/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  const data = await parseResponse<{ request: LeaveRequest }>(res);
  return data.request;
}

export async function reviewLeaveRequest(
  id: string,
  decision: LeaveStatus.Approved | LeaveStatus.Rejected,
  remark: string,
): Promise<LeaveRequest> {
  const res = await fetch(`/api/requests/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ decision, remark }),
  });
  const data = await parseResponse<{ request: LeaveRequest }>(res);
  return data.request;
}

export async function resetDatabase(): Promise<BootstrapPayload> {
  const res = await fetch('/api/reset', {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  return parseResponse<BootstrapPayload>(res);
}
