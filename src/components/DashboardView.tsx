import { ArrowRight } from 'lucide-react';
import {
  AppView,
  BalanceBreakdown,
  Employee,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  UserRole,
} from '../types/leave';
import { formatDateRange, formatDaysLabel, offsetTodayISO } from '../utils/dates';
import { StatusText } from './StatusText';
import { TeamCalendar } from './TeamCalendar';

interface DashboardViewProps {
  role: UserRole;
  currentUser: Employee;
  employees: Employee[];
  employeesById: Map<string, Employee>;
  allRequests: LeaveRequest[];
  myRequests: LeaveRequest[];
  myBalances: BalanceBreakdown[];
  pendingApprovalsCount: number;
  teamOutToday: LeaveRequest[];
  onNavigate: (view: AppView) => void;
  onOpenNewRequest: () => void;
  onOpenDecision: (request: LeaveRequest, decision: LeaveStatus.Approved | LeaveStatus.Rejected) => void;
}

export function DashboardView({
  role,
  currentUser,
  employees,
  employeesById,
  allRequests,
  myRequests,
  myBalances,
  pendingApprovalsCount,
  teamOutToday,
  onNavigate,
  onOpenNewRequest,
  onOpenDecision,
}: DashboardViewProps) {
  const today = offsetTodayISO(0);
  const inThirtyDays = offsetTodayISO(30);

  if (role === UserRole.Manager) {
    const pendingQueue = allRequests
      .filter((r) => r.status === LeaveStatus.Pending)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));

    const upcomingTeamLeaves = allRequests.filter(
      (r) =>
        r.status === LeaveStatus.Approved &&
        r.endDate >= today &&
        r.startDate <= inThirtyDays,
    );

    const outTodayIds = new Set(teamOutToday.map((r) => r.employeeId));
    const availableCount = Math.max(0, employees.length - outTodayIds.size);

    return (
      <div className="space-y-10">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Team Leave Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Signed in as {currentUser.name} · Review pending requests and monitor upcoming team coverage.
          </p>
        </div>

        <section
          aria-label="Manager summary"
          className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white"
        >
          <div className="px-5 py-5">
            <div className="text-xs font-medium text-slate-500">Pending Approvals</div>
            <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
              {pendingApprovalsCount}
            </div>
            <div className="text-xs text-slate-500 mt-1">Awaiting review</div>
          </div>
          <div className="px-5 py-5">
            <div className="text-xs font-medium text-slate-500">Out Today</div>
            <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
              {outTodayIds.size}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {outTodayIds.size === 0
                ? 'Full team working'
                : teamOutToday
                    .map((r) => employeesById.get(r.employeeId)?.name.split(' ')[0] ?? 'Member')
                    .join(', ')}
            </div>
          </div>
          <div className="px-5 py-5">
            <div className="text-xs font-medium text-slate-500">Available Today</div>
            <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
              {availableCount}
              <span className="text-base font-normal text-slate-400"> / {employees.length}</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">Active team members</div>
          </div>
          <div className="px-5 py-5">
            <div className="text-xs font-medium text-slate-500">Upcoming (30 Days)</div>
            <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
              {upcomingTeamLeaves.length}
            </div>
            <div className="text-xs text-slate-500 mt-1">Approved absences</div>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-slate-900">Requests Requiring Action</h2>
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Approval Queue
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {pendingQueue.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-900">All caught up</p>
              <p className="text-sm text-slate-500 mt-1">
                There are no pending leave requests waiting for review.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70">
                    <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                      Employee
                    </th>
                    <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                      Type
                    </th>
                    <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                      Dates
                    </th>
                    <th className="text-right text-xs font-medium text-slate-500 px-4 py-3">
                      Days
                    </th>
                    <th className="text-right text-xs font-medium text-slate-500 px-4 py-3">
                      Decision
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingQueue.slice(0, 5).map((req) => {
                    const person = employeesById.get(req.employeeId);
                    return (
                      <tr key={req.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5">
                          <div className="text-sm font-medium text-slate-900">
                            {person?.name ?? 'Employee'}
                          </div>
                          <div className="text-xs text-slate-500">{person?.department}</div>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-slate-700">{req.type}</td>
                        <td className="px-4 py-3.5 text-sm font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatDateRange(req.startDate, req.endDate)}
                        </td>
                        <td className="px-4 py-3.5 text-sm font-mono tabular-nums text-slate-900 text-right">
                          {req.days}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenDecision(req, LeaveStatus.Approved)}
                              className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenDecision(req, LeaveStatus.Rejected)}
                              className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <TeamCalendar employees={employees} requests={allRequests} />
      </div>
    );
  }

  const annual = myBalances.find((b) => b.type === LeaveType.Annual);
  const sick = myBalances.find((b) => b.type === LeaveType.Sick);
  const myPending = myRequests.filter((r) => r.status === LeaveStatus.Pending);
  const upcomingMyDays = myRequests
    .filter(
      (r) =>
        (r.status === LeaveStatus.Approved || r.status === LeaveStatus.Pending) &&
        r.endDate >= today,
    )
    .reduce((sum, r) => sum + r.days, 0);

  const recentOrUpcoming = myRequests.slice(0, 5);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Welcome back, {currentUser.name.split(' ')[0]}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {currentUser.roleTitle} · {currentUser.department} · Check your balances and track recent leave requests.
        </p>
      </div>

      <section
        aria-label="Leave summary"
        className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white"
      >
        <div className="px-5 py-5">
          <div className="text-xs font-medium text-slate-500">Annual Remaining</div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {annual?.remaining ?? 0}
            <span className="text-base font-normal text-slate-400"> / {annual?.allocated ?? 0}</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {formatDaysLabel(annual?.used ?? 0)} used
          </div>
        </div>
        <div className="px-5 py-5">
          <div className="text-xs font-medium text-slate-500">Sick Remaining</div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {sick?.remaining ?? 0}
            <span className="text-base font-normal text-slate-400"> / {sick?.allocated ?? 0}</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {formatDaysLabel(sick?.used ?? 0)} used
          </div>
        </div>
        <div className="px-5 py-5">
          <div className="text-xs font-medium text-slate-500">Pending Requests</div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {myPending.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Awaiting manager review</div>
        </div>
        <div className="px-5 py-5">
          <div className="text-xs font-medium text-slate-500">Upcoming Time Off</div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {upcomingMyDays}
          </div>
          <div className="text-xs text-slate-500 mt-1">Approved or pending days</div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <section className="lg:col-span-7">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent & Upcoming Requests</h2>
            <button
              type="button"
              onClick={() => onNavigate('requests')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {recentOrUpcoming.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-900">No leave requests yet</p>
              <p className="text-sm text-slate-500 mt-1">
                Submit your first request to start tracking approvals and balances.
              </p>
              <button
                type="button"
                onClick={onOpenNewRequest}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                New Request
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
              {recentOrUpcoming.map((req) => (
                <div
                  key={req.id}
                  className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">
                      {req.type}
                      <span className="text-slate-300 mx-2" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-600">
                        {formatDateRange(req.startDate, req.endDate)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 truncate max-w-md">{req.reason}</p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="text-sm font-mono tabular-nums text-slate-600">
                      {formatDaysLabel(req.days)}
                    </span>
                    <StatusText status={req.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-slate-900">Balance Snapshot</h2>
            <button
              type="button"
              onClick={() => onNavigate('balance')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Details
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {myBalances.map((item) => {
              const usedPct = item.allocated > 0 ? (item.used / item.allocated) * 100 : 0;
              const pendingPct = item.allocated > 0 ? (item.pending / item.allocated) * 100 : 0;
              return (
                <div key={item.type} className="px-5 py-4 space-y-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium text-slate-900">{item.type}</span>
                    <span className="text-sm font-mono tabular-nums text-slate-900">
                      {item.remaining}{' '}
                      <span className="text-xs text-slate-500">left of {item.allocated}</span>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      className="h-full bg-teal-700 transition-[width] duration-300"
                      style={{ width: `${Math.min(100, usedPct)}%` }}
                    />
                    <div
                      className="h-full bg-amber-400 transition-[width] duration-300"
                      style={{ width: `${Math.min(100 - usedPct, pendingPct)}%` }}
                    />
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {item.used} used · {item.pending} pending
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <TeamCalendar employees={employees} requests={allRequests} />
    </div>
  );
}
