import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BalanceBreakdown,
  Employee,
  LeaveEntitlement,
  LeaveFormInput,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  UserRole,
} from '../types/leave';
import {
  cancelLeaveRequest,
  createLeaveRequest,
  fetchBootstrap,
  resetDatabase,
  reviewLeaveRequest,
  updateLeaveRequest,
} from '../api/leaveApi';
import { isDateInRange, offsetTodayISO, rangesOverlap } from '../utils/dates';

const ROLE_STORAGE_KEY = 'leavetracker_active_role';

function loadRole(): UserRole {
  try {
    const saved = window.localStorage.getItem(ROLE_STORAGE_KEY);
    return saved === UserRole.Manager ? UserRole.Manager : UserRole.Employee;
  } catch {
    return UserRole.Employee;
  }
}

export function useLeaveStore() {
  const [role, setRoleState] = useState<UserRole>(loadRole);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [entitlements, setEntitlements] = useState<LeaveEntitlement[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [activeEmployeeId, setActiveEmployeeId] = useState<string>('emp-maya');
  const [activeManagerId, setActiveManagerId] = useState<string>('emp-priya');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBootstrap();
      setEmployees(data.employees);
      setEntitlements(data.entitlements);
      setRequests(data.requests);
      setActiveEmployeeId(data.activeEmployeeId);
      setActiveManagerId(data.activeManagerId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load leave records from the Python API.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const setRole = useCallback((nextRole: UserRole) => {
    setRoleState(nextRole);
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    } catch {
      // Ignore restricted storage errors.
    }
  }, []);

  const employeesById = useMemo(() => {
    const map = new Map<string, Employee>();
    for (const emp of employees) {
      map.set(emp.id, emp);
    }
    return map;
  }, [employees]);

  const activeEmployee = useMemo<Employee>(
    () =>
      employeesById.get(activeEmployeeId) ?? {
        id: activeEmployeeId,
        name: 'Employee',
        initials: 'EM',
        roleTitle: 'Team Member',
        department: '',
        email: '',
      },
    [employeesById, activeEmployeeId],
  );

  const activeManager = useMemo<Employee>(
    () =>
      employeesById.get(activeManagerId) ?? {
        id: activeManagerId,
        name: 'Manager',
        initials: 'MG',
        roleTitle: 'Engineering Manager',
        department: '',
        email: '',
      },
    [employeesById, activeManagerId],
  );

  const currentUser = role === UserRole.Manager ? activeManager : activeEmployee;

  const getEmployeeBalances = useCallback(
    (employeeId: string, excludeRequestId?: string): BalanceBreakdown[] => {
      const empRequests = requests.filter(
        (req) => req.employeeId === employeeId && req.id !== excludeRequestId,
      );

      return entitlements.map((ent) => {
        const used = empRequests
          .filter((r) => r.type === ent.type && r.status === LeaveStatus.Approved)
          .reduce((sum, r) => sum + r.days, 0);

        const pending = empRequests
          .filter((r) => r.type === ent.type && r.status === LeaveStatus.Pending)
          .reduce((sum, r) => sum + r.days, 0);

        return {
          type: ent.type,
          allocated: ent.annualAllowance,
          used,
          pending,
          remaining: Math.max(0, ent.annualAllowance - used - pending),
        };
      });
    },
    [requests, entitlements],
  );

  const getAvailableDays = useCallback(
    (employeeId: string, type: LeaveType, excludeRequestId?: string): number => {
      const item = getEmployeeBalances(employeeId, excludeRequestId).find((b) => b.type === type);
      return item ? item.remaining : 0;
    },
    [getEmployeeBalances],
  );

  const getOverlappingTeamRequests = useCallback(
    (request: Pick<LeaveRequest, 'startDate' | 'endDate' | 'employeeId'>, excludeId?: string) => {
      return requests.filter(
        (other) =>
          other.id !== excludeId &&
          other.employeeId !== request.employeeId &&
          (other.status === LeaveStatus.Approved || other.status === LeaveStatus.Pending) &&
          rangesOverlap(request.startDate, request.endDate, other.startDate, other.endDate),
      );
    },
    [requests],
  );

  const myRequests = useMemo(() => {
    return requests
      .filter((r) => r.employeeId === activeEmployeeId)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [requests, activeEmployeeId]);

  const myBalances = useMemo(
    () => getEmployeeBalances(activeEmployeeId),
    [getEmployeeBalances, activeEmployeeId],
  );

  const pendingApprovalsCount = useMemo(
    () => requests.filter((r) => r.status === LeaveStatus.Pending).length,
    [requests],
  );

  const teamOutToday = useMemo(() => {
    const today = offsetTodayISO(0);
    return requests.filter(
      (r) => r.status === LeaveStatus.Approved && isDateInRange(today, r.startDate, r.endDate),
    );
  }, [requests]);

  const submitRequest = useCallback(
    async (input: LeaveFormInput): Promise<LeaveRequest> => {
      const created = await createLeaveRequest(activeEmployeeId, input);
      setRequests((prev) => [created, ...prev]);
      return created;
    },
    [activeEmployeeId],
  );

  const updateRequest = useCallback(async (id: string, input: LeaveFormInput) => {
    const updated = await updateLeaveRequest(id, input);
    setRequests((prev) => prev.map((req) => (req.id === id ? updated : req)));
    return updated;
  }, []);

  const cancelRequest = useCallback(async (id: string) => {
    const updated = await cancelLeaveRequest(id);
    setRequests((prev) => prev.map((req) => (req.id === id ? updated : req)));
    return updated;
  }, []);

  const reviewRequest = useCallback(
    async (id: string, decision: LeaveStatus.Approved | LeaveStatus.Rejected, remark: string) => {
      const updated = await reviewLeaveRequest(id, decision, remark);
      setRequests((prev) => prev.map((req) => (req.id === id ? updated : req)));
      return updated;
    },
    [],
  );

  const resetData = useCallback(async () => {
    const data = await resetDatabase();
    setEmployees(data.employees);
    setEntitlements(data.entitlements);
    setRequests(data.requests);
    setActiveEmployeeId(data.activeEmployeeId);
    setActiveManagerId(data.activeManagerId);
  }, []);

  return {
    role,
    setRole,
    loading,
    error,
    reload: loadData,
    currentUser,
    activeEmployee,
    activeEmployeeId,
    activeManager,
    employees,
    employeesById,
    entitlements,
    requests,
    myRequests,
    myBalances,
    pendingApprovalsCount,
    teamOutToday,
    getEmployeeBalances,
    getAvailableDays,
    getOverlappingTeamRequests,
    submitRequest,
    updateRequest,
    cancelRequest,
    reviewRequest,
    resetData,
  };
}
