import { useMemo, useState } from 'react';
import { Employee, LeaveRequest, LeaveStatus, LeaveType } from '../types/leave';
import { formatDateRange, formatDateShort, formatDaysLabel } from '../utils/dates';
import { StatusText } from './StatusText';
import { TeamCalendar } from './TeamCalendar';

interface ApprovalsViewProps {
  requests: LeaveRequest[];
  employees: Employee[];
  employeesById: Map<string, Employee>;
  getAvailableDays: (employeeId: string, type: LeaveType, excludeId?: string) => number;
  getOverlappingTeamRequests: (
    request: Pick<LeaveRequest, 'startDate' | 'endDate' | 'employeeId'>,
    excludeId?: string,
  ) => LeaveRequest[];
  onOpenDecision: (request: LeaveRequest, decision: LeaveStatus.Approved | LeaveStatus.Rejected) => void;
  onViewWorkflow: (requestId: string) => void;
}

type QueueTab = 'pending' | 'reviewed' | 'all';

export function ApprovalsView({
  requests,
  employees,
  employeesById,
  getAvailableDays,
  getOverlappingTeamRequests,
  onOpenDecision,
  onViewWorkflow,
}: ApprovalsViewProps) {
  const [tab, setTab] = useState<QueueTab>('pending');

  const pendingList = useMemo(
    () =>
      requests
        .filter((r) => r.status === LeaveStatus.Pending)
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [requests],
  );

  const reviewedList = useMemo(
    () =>
      requests
        .filter((r) => r.status === LeaveStatus.Approved || r.status === LeaveStatus.Rejected)
        .sort((a, b) => (b.reviewedAt ?? b.submittedAt).localeCompare(a.reviewedAt ?? a.submittedAt)),
    [requests],
  );

  const visibleList = useMemo(() => {
    if (tab === 'pending') return pendingList;
    if (tab === 'reviewed') return reviewedList;
    return [...pendingList, ...reviewedList];
  }, [tab, pendingList, reviewedList]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Leave Approval Queue
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review employee leave requests alongside remaining balances and overlapping team absences.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
          role="tablist"
          aria-label="Approval queue filter"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pending'}
            onClick={() => setTab('pending')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'pending'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pending <span className="font-mono tabular-nums text-slate-400 ml-1">{pendingList.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'reviewed'}
            onClick={() => setTab('reviewed')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'reviewed'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Reviewed <span className="font-mono tabular-nums text-slate-400 ml-1">{reviewedList.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            onClick={() => setTab('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All <span className="font-mono tabular-nums text-slate-400 ml-1">{pendingList.length + reviewedList.length}</span>
          </button>
        </div>
      </div>

      {visibleList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">No requests in this queue</p>
          <p className="text-sm text-slate-500 mt-1">
            {tab === 'pending'
              ? 'Every leave request has already been reviewed.'
              : 'Approved and rejected requests will appear here.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {visibleList.map((req) => {
            const employee = employeesById.get(req.employeeId);
            const remainingExcl = getAvailableDays(req.employeeId, req.type, req.id);
            const overlaps =
              req.status === LeaveStatus.Pending
                ? getOverlappingTeamRequests(req, req.id)
                : [];

            return (
              <div
                key={req.id}
                className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-5"
              >
                <div className="space-y-2.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold shrink-0">
                      {employee?.initials ?? 'EM'}
                    </span>
                    <span className="text-base font-semibold text-slate-900">
                      {employee?.name ?? 'Employee'}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-sm text-slate-500">{employee?.department}</span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <StatusText status={req.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-700">
                    <span className="font-medium">{req.type}</span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatDateRange(req.startDate, req.endDate)}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">{formatDaysLabel(req.days)}</span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-500">
                      {req.id} · Submitted {formatDateShort(req.submittedAt.slice(0, 10))}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 max-w-2xl">{req.reason}</p>

                  {req.status === LeaveStatus.Pending && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1">
                      <span className="text-slate-600 tabular-nums">
                        Balance check:{' '}
                        <span className="font-medium text-slate-900">
                          {formatDaysLabel(Math.max(0, remainingExcl - req.days))} remaining
                        </span>{' '}
                        after approval ({formatDaysLabel(remainingExcl)} available)
                      </span>

                      {overlaps.length > 0 && (
                        <span className="text-amber-800 font-medium">
                          Overlaps with{' '}
                          {overlaps
                            .map((o) => {
                              const other = employeesById.get(o.employeeId);
                              return `${other?.name.split(' ')[0] ?? 'Colleague'} (${o.status})`;
                            })
                            .join(', ')}
                        </span>
                      )}
                    </div>
                  )}

                  {req.status !== LeaveStatus.Pending && (
                    <div className="text-xs text-slate-500 pt-1">
                      Reviewed by {req.reviewedBy ?? 'Manager'}
                      {req.reviewedAt ? ` on ${formatDateShort(req.reviewedAt.slice(0, 10))}` : ''}
                      {req.managerRemark ? ` — “${req.managerRemark}”` : ''}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0 lg:pt-1">
                  <button
                    type="button"
                    onClick={() => onViewWorkflow(req.id)}
                    className="px-3 py-2 text-sm font-medium text-teal-700 rounded-lg hover:bg-teal-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Workflow
                  </button>
                  {req.status === LeaveStatus.Pending && (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenDecision(req, LeaveStatus.Approved)}
                        className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDecision(req, LeaveStatus.Rejected)}
                        className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TeamCalendar
        employees={employees}
        requests={requests}
        title="Team Overlap Calendar (Next 10 Weekdays)"
      />
    </div>
  );
}
