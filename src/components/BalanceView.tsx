import { BalanceBreakdown, LeaveEntitlement, LeaveRequest, LeaveStatus } from '../types/leave';
import { formatDateRange } from '../utils/dates';
import { StatusText } from './StatusText';

interface BalanceViewProps {
  balances: BalanceBreakdown[];
  entitlements: LeaveEntitlement[];
  requests: LeaveRequest[];
  employeeName: string;
  onOpenNewRequest: () => void;
}

export function BalanceView({
  balances,
  entitlements,
  requests,
  employeeName,
  onOpenNewRequest,
}: BalanceViewProps) {
  const entitlementMap = new Map(entitlements.map((e) => [e.type, e]));
  const totalAllocated = balances.reduce((sum, b) => sum + b.allocated, 0);
  const totalUsed = balances.reduce((sum, b) => sum + b.used, 0);
  const totalPending = balances.reduce((sum, b) => sum + b.pending, 0);
  const totalRemaining = balances.reduce((sum, b) => sum + b.remaining, 0);

  const ledgerRequests = requests.filter(
    (r) => r.status === LeaveStatus.Approved || r.status === LeaveStatus.Pending,
  );

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Leave Balance</h1>
          <p className="text-sm text-slate-500 mt-1">
            Annual entitlements, used days, pending holds, and remaining balances for {employeeName}.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewRequest}
          className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          New Request
        </button>
      </div>

      <section
        aria-label="Annual leave totals"
        className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white"
      >
        <div className="px-5 py-5">
          <div className="text-xs font-medium text-slate-500">Total Allocation</div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {totalAllocated}
          </div>
          <div className="text-xs text-slate-500 mt-1">Days per year</div>
        </div>
        <div className="px-5 py-5">
          <div className="text-xs font-medium text-slate-500">Approved & Used</div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {totalUsed}
          </div>
          <div className="text-xs text-slate-500 mt-1">Deducted from balance</div>
        </div>
        <div className="px-5 py-5">
          <div className="text-xs font-medium text-slate-500">Pending Hold</div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {totalPending}
          </div>
          <div className="text-xs text-slate-500 mt-1">Awaiting approval</div>
        </div>
        <div className="px-5 py-5">
          <div className="text-xs font-medium text-slate-500">Available Remaining</div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-teal-800 mt-2">
            {totalRemaining}
          </div>
          <div className="text-xs text-slate-500 mt-1">Ready to request</div>
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <h2 className="text-base font-semibold text-slate-900">Breakdown by Leave Type</h2>
          <div className="flex items-center gap-5 text-xs text-slate-600">
            <span className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-sm bg-teal-700" aria-hidden="true" />
              Used
            </span>
            <span className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-400" aria-hidden="true" />
              Pending
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {balances.map((item) => {
            const policy = entitlementMap.get(item.type);
            const usedPct = item.allocated > 0 ? (item.used / item.allocated) * 100 : 0;
            const pendingPct = item.allocated > 0 ? (item.pending / item.allocated) * 100 : 0;

            return (
              <div key={item.type} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{item.type}</h3>
                    {policy && (
                      <p className="text-xs text-slate-500 mt-1">
                        {policy.carryOverPolicy} · {policy.noticeRule}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-5 text-right shrink-0">
                    <div>
                      <div className="text-xs text-slate-500">Allocated</div>
                      <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                        {item.allocated}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Used</div>
                      <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                        {item.used}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Pending</div>
                      <div className="text-sm font-mono font-semibold tabular-nums text-amber-700 mt-0.5">
                        {item.pending}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Remaining</div>
                      <div className="text-sm font-mono font-semibold tabular-nums text-teal-800 mt-0.5">
                        {item.remaining}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                  <div
                    className="h-full bg-teal-700 transition-[width] duration-300"
                    style={{ width: `${Math.min(100, usedPct)}%` }}
                  />
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-300"
                    style={{ width: `${Math.min(100 - usedPct, pendingPct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-slate-200 pt-8">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Balance Impact Ledger</h2>
        {ledgerRequests.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg px-6 py-10 text-center">
            <p className="text-sm text-slate-500">
              No approved or pending leave entries are currently affecting your balance.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                    Request
                  </th>
                  <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                    Leave Type
                  </th>
                  <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                    Dates
                  </th>
                  <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                    Status
                  </th>
                  <th className="text-right text-xs font-medium text-slate-500 px-4 py-3">
                    Impact
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgerRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 text-sm font-mono text-slate-600">{req.id}</td>
                    <td className="px-4 py-3 text-sm text-slate-900">{req.type}</td>
                    <td className="px-4 py-3 text-sm font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateRange(req.startDate, req.endDate)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusText status={req.status} />
                    </td>
                    <td className="px-4 py-3 text-sm font-mono tabular-nums font-medium text-right text-slate-900">
                      -{req.days} {req.days === 1 ? 'day' : 'days'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
