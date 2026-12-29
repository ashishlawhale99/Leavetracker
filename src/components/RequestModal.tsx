import { FormEvent, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { BalanceBreakdown, LeaveFormInput, LeaveRequest, LeaveType } from '../types/leave';
import { countBusinessDays, ensureWeekdayISO, formatDaysLabel, offsetTodayISO } from '../utils/dates';

interface RequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: LeaveFormInput, editingId?: string) => Promise<void>;
  balances: BalanceBreakdown[];
  editingRequest?: LeaveRequest | null;
  getAvailableDays: (type: LeaveType, excludeId?: string) => number;
}

export function RequestModal({
  isOpen,
  onClose,
  onSubmit,
  balances,
  editingRequest,
  getAvailableDays,
}: RequestModalProps) {
  const defaultDate = useMemo(() => ensureWeekdayISO(offsetTodayISO(1)), []);

  const [type, setType] = useState<LeaveType>(LeaveType.Annual);
  const [startDate, setStartDate] = useState(defaultDate);
  const [endDate, setEndDate] = useState(defaultDate);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingRequest) {
      setType(editingRequest.type);
      setStartDate(editingRequest.startDate);
      setEndDate(editingRequest.endDate);
      setReason(editingRequest.reason);
    } else {
      setType(LeaveType.Annual);
      setStartDate(defaultDate);
      setEndDate(defaultDate);
      setReason('');
    }
    setError('');
    setSubmitting(false);
  }, [isOpen, editingRequest, defaultDate]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  const businessDays = countBusinessDays(startDate, endDate);
  const availableDays = getAvailableDays(type, editingRequest?.id);
  const remainingAfter = availableDays - businessDays;
  const exceedsBalance = businessDays > 0 && businessDays > availableDays;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!startDate || !endDate) {
      setError('Please select both a start date and an end date.');
      return;
    }
    if (endDate < startDate) {
      setError('End date must be on or after the start date.');
      return;
    }
    if (businessDays === 0) {
      setError('Selected dates fall only on a weekend. Choose at least one working day.');
      return;
    }
    if (exceedsBalance) {
      setError(
        `This request needs ${formatDaysLabel(businessDays)}, but only ${formatDaysLabel(availableDays)} of ${type} remain available.`,
      );
      return;
    }
    if (!reason.trim()) {
      setError('Please add a brief reason for your leave request.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({ type, startDate, endDate, reason }, editingRequest?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save leave request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="request-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="request-modal-title" className="text-lg font-semibold text-slate-900">
              {editingRequest ? 'Edit Leave Request' : 'New Leave Request'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {editingRequest
                ? `Updating ${editingRequest.id}`
                : 'Weekends are excluded automatically from working-day counts.'}
            </p>
          </div>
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
          <div>
            <label htmlFor="leave-type" className="block text-sm font-medium text-slate-700 mb-1.5">
              Leave type
            </label>
            <select
              id="leave-type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as LeaveType);
                setError('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {balances.map((item) => {
                const avail = getAvailableDays(item.type, editingRequest?.id);
                return (
                  <option key={item.type} value={item.type}>
                    {item.type} ({formatDaysLabel(avail)} available)
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="start-date"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Start date
              </label>
              <input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setStartDate(next);
                  if (endDate < next) {
                    setEndDate(next);
                  }
                  setError('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="end-date" className="block text-sm font-medium text-slate-700 mb-1.5">
                End date
              </label>
              <input
                id="end-date"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setError('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-slate-100 text-sm">
            <div className="flex items-center gap-2 text-slate-600">
              <span>Working days requested:</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {businessDays}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-600">
              <span>Balance after request:</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  exceedsBalance ? 'text-rose-700' : 'text-teal-800'
                }`}
              >
                {remainingAfter} {Math.abs(remainingAfter) === 1 ? 'day' : 'days'}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="leave-reason" className="block text-sm font-medium text-slate-700 mb-1.5">
              Reason
            </label>
            <textarea
              id="leave-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              placeholder="Briefly describe your time off or handover plan..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 resize-none"
            />
          </div>

          {error && (
            <p className="text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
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
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? 'Saving...'
                : editingRequest
                  ? 'Save Changes'
                  : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
