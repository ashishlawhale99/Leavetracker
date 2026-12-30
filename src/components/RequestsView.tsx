import { useMemo, useState } from 'react';
import { Pencil, Search, XCircle } from 'lucide-react';
import { LeaveRequest, LeaveStatus } from '../types/leave';
import { formatDateRange, formatDateShort } from '../utils/dates';
import { StatusText } from './StatusText';

interface RequestsViewProps {
  requests: LeaveRequest[];
  onOpenNewRequest: () => void;
  onEditRequest: (request: LeaveRequest) => void;
  onCancelRequest: (id: string) => void;
  onViewWorkflow: (requestId: string) => void;
}

const FILTER_OPTIONS: Array<'All' | LeaveStatus> = [
  'All',
  LeaveStatus.Pending,
  LeaveStatus.Approved,
  LeaveStatus.Rejected,
  LeaveStatus.Cancelled,
];

export function RequestsView({
  requests,
  onOpenNewRequest,
  onEditRequest,
  onCancelRequest,
  onViewWorkflow,
}: RequestsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | LeaveStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: requests.length };
    for (const status of Object.values(LeaveStatus)) {
      map[status] = requests.filter((r) => r.status === status).length;
    }
    return map;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter !== 'All' && req.status !== statusFilter) return false;
      if (!q) return true;
      return (
        req.id.toLowerCase().includes(q) ||
        req.type.toLowerCase().includes(q) ||
        req.reason.toLowerCase().includes(q) ||
        (req.managerRemark?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [requests, statusFilter, searchQuery]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Leave Request Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Submit requests, edit or cancel pending items, and search your full leave history.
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

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Filter leave requests by status"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = statusFilter === option;
            return (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(option)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option}{' '}
                <span className="font-mono tabular-nums text-slate-400 ml-1">
                  {counts[option] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by type, ID, or reason..."
            aria-label="Search leave requests"
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>
      </div>

      {filteredRequests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">No matching leave requests</p>
          <p className="text-sm text-slate-500 mt-1">
            {requests.length === 0
              ? 'You have not submitted any leave requests yet.'
              : 'Try adjusting your status filter or search query.'}
          </p>
          {requests.length === 0 && (
            <button
              type="button"
              onClick={onOpenNewRequest}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
            >
              Submit First Request
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70">
                <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                  Request
                </th>
                <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                  Dates
                </th>
                <th className="text-right text-xs font-medium text-slate-500 px-4 py-3">
                  Days
                </th>
                <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                  Status
                </th>
                <th className="text-left text-xs font-medium text-slate-500 px-4 py-3">
                  Notes
                </th>
                <th className="text-right text-xs font-medium text-slate-500 px-4 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRequests.map((req) => {
                const isPending = req.status === LeaveStatus.Pending;
                const confirming = confirmCancelId === req.id;

                return (
                  <tr key={req.id} className="hover:bg-slate-50/60 transition-colors align-top">
                    <td className="px-4 py-4">
                      <div className="text-sm font-medium text-slate-900">{req.type}</div>
                      <div className="text-xs font-mono text-slate-500 mt-0.5">
                        {req.id} · Submitted {formatDateShort(req.submittedAt.slice(0, 10))}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatDateRange(req.startDate, req.endDate)}
                    </td>
                    <td className="px-4 py-4 text-sm font-mono tabular-nums text-slate-900 text-right">
                      {req.days}
                    </td>
                    <td className="px-4 py-4">
                      <StatusText status={req.status} />
                    </td>
                    <td className="px-4 py-4 max-w-xs">
                      <p className="text-sm text-slate-700">{req.reason}</p>
                      {req.managerRemark && (
                        <p className="text-xs text-slate-500 mt-1">
                          Manager remark: {req.managerRemark}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      {isPending ? (
                        confirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onCancelRequest(req.id);
                                setConfirmCancelId(null);
                              }}
                              className="px-2.5 py-1.5 text-xs font-medium text-white bg-rose-700 rounded-md hover:bg-rose-800 transition-colors cursor-pointer"
                            >
                              Confirm Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onViewWorkflow(req.id)}
                              className="px-2.5 py-1.5 text-xs font-medium text-teal-700 rounded-md hover:bg-teal-50 transition-colors cursor-pointer"
                            >
                              Workflow
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditRequest(req)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(req.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 rounded-md hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              Cancel
                            </button>
                          </div>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => onViewWorkflow(req.id)}
                          className="px-2.5 py-1.5 text-xs font-medium text-teal-700 rounded-md hover:bg-teal-50 transition-colors cursor-pointer"
                        >
                          Workflow
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
