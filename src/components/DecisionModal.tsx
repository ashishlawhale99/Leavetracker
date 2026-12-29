import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Employee, LeaveRequest, LeaveStatus } from '../types/leave';
import { formatDateRange, formatDaysLabel } from '../utils/dates';

interface DecisionModalProps {
  request: LeaveRequest | null;
  decision: LeaveStatus.Approved | LeaveStatus.Rejected | null;
  employee?: Employee;
  overlaps: LeaveRequest[];
  employeesById: Map<string, Employee>;
  onClose: () => void;
  onConfirm: (
    id: string,
    decision: LeaveStatus.Approved | LeaveStatus.Rejected,
    remark: string,
  ) => Promise<void>;
}

export function DecisionModal({
  request,
  decision,
  employee,
  overlaps,
  employeesById,
  onClose,
  onConfirm,
}: DecisionModalProps) {
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setRemark('');
    setError('');
    setSubmitting(false);
  }, [request, decision]);

  useEffect(() => {
    if (!request || !decision) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [request, decision, onClose, submitting]);

  if (!request || !decision) return null;

  const isApprove = decision === LeaveStatus.Approved;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isApprove && !remark.trim()) {
      setError('Please include a brief reason so the employee understands the rejection.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(request.id, decision, remark);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review decision.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="decision-modal-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="decision-modal-title" className="text-lg font-semibold text-slate-900">
            {isApprove ? 'Approve Request' : 'Reject Request'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-900">
              {employee?.name ?? 'Employee'}
            </div>
            <div className="text-sm text-slate-600">
              {request.type} ·{' '}
              <span className="font-mono tabular-nums">
                {formatDateRange(request.startDate, request.endDate)}
              </span>{' '}
              · <span className="tabular-nums">{formatDaysLabel(request.days)}</span>
            </div>
            <p className="text-sm text-slate-500 pt-1">{request.reason}</p>
          </div>

          {overlaps.length > 0 && (
            <div className="py-3 border-y border-amber-200 text-sm text-amber-900">
              <div className="font-medium">Overlapping team leave</div>
              <ul className="mt-1 space-y-0.5 text-xs text-amber-800">
                {overlaps.map((o) => {
                  const person = employeesById.get(o.employeeId);
                  return (
                    <li key={o.id}>
                      {person?.name ?? 'Colleague'} ({o.status}) ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatDateRange(o.startDate, o.endDate)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div>
            <label
              htmlFor="manager-remark"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              {isApprove ? 'Remarks (optional)' : 'Rejection reason'}
            </label>
            <textarea
              id="manager-remark"
              rows={3}
              value={remark}
              onChange={(e) => {
                setRemark(e.target.value);
                setError('');
              }}
              placeholder={
                isApprove
                  ? 'Add a note about coverage or handover...'
                  : 'Explain why these dates cannot be approved...'
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 resize-none"
            />
          </div>

          {error && (
            <p className="text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 rounded-lg border border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                isApprove
                  ? 'bg-teal-700 hover:bg-teal-800'
                  : 'bg-rose-700 hover:bg-rose-800'
              }`}
            >
              {submitting
                ? 'Saving...'
                : isApprove
                  ? 'Confirm Approval'
                  : 'Confirm Rejection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
