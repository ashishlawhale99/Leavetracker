export enum LeaveType {
  Annual = 'Annual Leave',
  Sick = 'Sick Leave',
  Personal = 'Personal Leave',
  Parental = 'Parental Leave',
}

export enum LeaveStatus {
  Pending = 'Pending',
  Approved = 'Approved',
  Rejected = 'Rejected',
  Cancelled = 'Cancelled',
}

export enum UserRole {
  Employee = 'employee',
  Manager = 'manager',
}

export type AppView = 'dashboard' | 'requests' | 'balance' | 'approvals';

export interface Employee {
  id: string;
  name: string;
  initials: string;
  roleTitle: string;
  department: string;
  email: string;
}

export interface LeaveEntitlement {
  type: LeaveType;
  annualAllowance: number;
  carryOverPolicy: string;
  noticeRule: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  days: number;
  reason: string;
  status: LeaveStatus;
  submittedAt: string; // ISO string
  reviewedBy?: string;
  reviewedAt?: string; // ISO string
  managerRemark?: string;
  workflowJobId?: string;
  workflowState?: 'running' | 'suspended' | 'completed' | 'cancelled' | 'failed';
  workflowStep?: string;
}

export interface WorkflowStep {
  stepName: string;
  executor: 'script' | 'external';
  status: 'waiting' | 'running' | 'suspended' | 'completed' | 'failed' | 'cancelled' | 'skipped';
  summary: string;
  updatedAt: string;
}

export interface WorkflowTrace {
  requestId: string;
  flowName: string;
  flowFile: string;
  jobId: string | null;
  state: string;
  currentStep: string;
  steps: WorkflowStep[];
}

export interface BalanceBreakdown {
  type: LeaveType;
  allocated: number;
  used: number;
  pending: number;
  remaining: number;
}

export interface LeaveFormInput {
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}
