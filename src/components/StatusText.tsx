import { LeaveStatus } from '../types/leave';

interface StatusTextProps {
  status: LeaveStatus;
}

const STATUS_CLASS: Record<LeaveStatus, string> = {
  [LeaveStatus.Approved]: 'text-emerald-700',
  [LeaveStatus.Pending]: 'text-amber-700',
  [LeaveStatus.Rejected]: 'text-rose-700',
  [LeaveStatus.Cancelled]: 'text-slate-500',
};

export function StatusText({ status }: StatusTextProps) {
  return (
    <span className={`text-sm font-medium whitespace-nowrap ${STATUS_CLASS[status]}`}>
      {status}
    </span>
  );
}
