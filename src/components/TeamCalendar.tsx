import { useMemo } from 'react';
import { Employee, LeaveRequest, LeaveStatus } from '../types/leave';
import { getUpcomingWeekdays, isDateInRange, toISODate } from '../utils/dates';

interface TeamCalendarProps {
  employees: Employee[];
  requests: LeaveRequest[];
  title?: string;
}

export function TeamCalendar({
  employees,
  requests,
  title = 'Team Availability (Next 10 Weekdays)',
}: TeamCalendarProps) {
  const days = useMemo(() => getUpcomingWeekdays(10), []);
  const todayIso = useMemo(() => toISODate(new Date()), []);

  const activeLeaves = useMemo(
    () =>
      requests.filter(
        (r) => r.status === LeaveStatus.Approved || r.status === LeaveStatus.Pending,
      ),
    [requests],
  );

  return (
    <section className="border-t border-slate-200 pt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500 mt-1">
            Solid teal marks approved leave; hatched amber marks pending requests.
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs text-slate-600">
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="inline-block w-3 h-3 rounded-sm bg-teal-700" aria-hidden="true" />
            Approved
          </span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span
              className="inline-block w-3 h-3 rounded-sm border border-amber-500 bg-amber-100"
              aria-hidden="true"
            />
            Pending
          </span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span
              className="inline-block w-3 h-3 rounded-sm border border-slate-200 bg-slate-100"
              aria-hidden="true"
            />
            Available
          </span>
        </div>
      </div>

      <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70">
              <th className="text-left text-xs font-medium text-slate-500 px-4 py-3 w-52">
                Team Member
              </th>
              {days.map((date) => {
                const iso = toISODate(date);
                const isToday = iso === todayIso;
                const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
                const dayNum = date.getDate();
                const month = date.toLocaleDateString('en-US', { month: 'short' });
                return (
                  <th
                    key={iso}
                    className={`text-center px-1.5 py-2.5 font-normal ${
                      isToday ? 'bg-teal-50/80' : ''
                    }`}
                  >
                    <div
                      className={`text-xs ${
                        isToday ? 'font-semibold text-teal-800' : 'text-slate-500'
                      }`}
                    >
                      {weekday}
                    </div>
                    <div
                      className={`text-xs font-mono tabular-nums mt-0.5 ${
                        isToday ? 'font-semibold text-teal-900' : 'text-slate-700'
                      }`}
                    >
                      {month} {dayNum}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employees.map((employee) => {
              const empLeaves = activeLeaves.filter((r) => r.employeeId === employee.id);
              return (
                <tr key={employee.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold shrink-0">
                        {employee.initials}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {employee.name}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {employee.department}
                        </div>
                      </div>
                    </div>
                  </td>
                  {days.map((date) => {
                    const iso = toISODate(date);
                    const isToday = iso === todayIso;
                    const match = empLeaves.find((r) =>
                      isDateInRange(iso, r.startDate, r.endDate),
                    );
                    const label = match
                      ? `${employee.name}: ${match.type} (${match.status})`
                      : `${employee.name}: Available`;
                    return (
                      <td
                        key={iso}
                        className={`px-1.5 py-2.5 text-center ${
                          isToday ? 'bg-teal-50/40' : ''
                        }`}
                      >
                        <div
                          title={label}
                          aria-label={label}
                          className={`mx-auto h-7 w-full max-w-[48px] rounded-md transition-colors ${
                            match?.status === LeaveStatus.Approved
                              ? 'bg-teal-700'
                              : match?.status === LeaveStatus.Pending
                                ? 'bg-amber-100 border border-amber-400'
                                : 'bg-slate-100/80'
                          }`}
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
