import { useEffect, useState } from 'react';
import {
  CalendarCheck,
  ClipboardList,
  LayoutDashboard,
  Menu,
  PieChart,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { useLeaveStore } from './hooks/useLeaveStore';
import { AppView, LeaveFormInput, LeaveRequest, LeaveStatus, UserRole } from './types/leave';
import { DashboardView } from './components/DashboardView';
import { RequestsView } from './components/RequestsView';
import { ApprovalsView } from './components/ApprovalsView';
import { BalanceView } from './components/BalanceView';
import { RequestModal } from './components/RequestModal';
import { DecisionModal } from './components/DecisionModal';
import { WorkflowModal } from './components/WorkflowModal';

const VIEW_LABELS: Record<AppView, string> = {
  dashboard: 'Dashboard',
  requests: 'My Requests',
  balance: 'Leave Balance',
  approvals: 'Approvals',
};

export function App() {
  const store = useLeaveStore();
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<LeaveRequest | null>(null);

  const [decisionTarget, setDecisionTarget] = useState<{
    request: LeaveRequest;
    decision: LeaveStatus.Approved | LeaveStatus.Rejected;
  } | null>(null);
  const [workflowRequestId, setWorkflowRequestId] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleOpenNewRequest = () => {
    setEditingRequest(null);
    setRequestModalOpen(true);
  };

  const handleEditRequest = (req: LeaveRequest) => {
    setEditingRequest(req);
    setRequestModalOpen(true);
  };

  const handleSubmitRequest = async (input: LeaveFormInput, editingId?: string) => {
    if (editingId) {
      await store.updateRequest(editingId, input);
      setToastMessage(`Updated request ${editingId}.`);
    } else {
      const created = await store.submitRequest(input);
      setToastMessage(`Submitted request ${created.id} for manager approval.`);
    }
  };

  const handleCancelRequest = async (id: string) => {
    try {
      await store.cancelRequest(id);
      setToastMessage(`Cancelled request ${id}. Balance hold released.`);
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Unable to cancel request.');
    }
  };

  const handleConfirmDecision = async (
    id: string,
    decision: LeaveStatus.Approved | LeaveStatus.Rejected,
    remark: string,
  ) => {
    await store.reviewRequest(id, decision, remark);
    setToastMessage(
      decision === LeaveStatus.Approved
        ? `Approved request ${id}. Employee balance updated.`
        : `Rejected request ${id}. Pending days released.`,
    );
  };

  const handleResetData = async () => {
    try {
      await store.resetData();
      setToastMessage('Restored sample leave records in SQLite.');
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Unable to reset records.');
    }
  };

  const handleSwitchRole = (nextRole: UserRole) => {
    store.setRole(nextRole);
    if (nextRole === UserRole.Manager && activeView === 'requests') {
      setActiveView('approvals');
    } else if (nextRole === UserRole.Employee && activeView === 'approvals') {
      setActiveView('dashboard');
    }
  };

  const navItems: Array<{
    id: AppView;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'requests', label: 'My Requests', icon: ClipboardList },
    { id: 'balance', label: 'Leave Balance', icon: PieChart },
    {
      id: 'approvals',
      label: 'Approvals',
      icon: CalendarCheck,
      count: store.pendingApprovalsCount,
    },
  ];

  const handleSelectView = (view: AppView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 shrink-0">
        <a
          href="#dashboard"
          onClick={(e) => {
            e.preventDefault();
            handleSelectView('dashboard');
          }}
          className="text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Leave Tracker
        </a>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 px-3 py-5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectView(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-teal-50 text-teal-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    active ? 'text-teal-800 font-semibold' : 'text-slate-500'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-4 shrink-0">
        <div>
          <div className="text-xs font-medium text-slate-500 mb-2">Active view</div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleSwitchRole(UserRole.Employee)}
              className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                store.role === UserRole.Employee
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Employee
            </button>
            <button
              type="button"
              onClick={() => handleSwitchRole(UserRole.Manager)}
              className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                store.role === UserRole.Manager
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Manager
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold shrink-0">
              {store.currentUser.initials}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-900 truncate">
                {store.currentUser.name}
              </div>
              <div className="text-xs text-slate-500 truncate">{store.currentUser.roleTitle}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void handleResetData();
            }}
            title="Reset sample data"
            aria-label="Reset sample data"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-50">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <span className="text-slate-500 hidden sm:inline">Leave Tracker</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">
                {VIEW_LABELS[activeView]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenNewRequest}
            disabled={store.loading || Boolean(store.error)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Request
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8 max-w-6xl w-full mx-auto">
          {store.loading ? (
            <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Loading leave records">
              <div className="space-y-2">
                <div className="h-7 w-56 bg-slate-200 rounded" />
                <div className="h-4 w-80 bg-slate-200 rounded" />
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 bg-white">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="px-5 py-6 space-y-3 border-r border-slate-100 last:border-r-0">
                    <div className="h-3 w-24 bg-slate-200 rounded" />
                    <div className="h-8 w-16 bg-slate-200 rounded" />
                    <div className="h-3 w-20 bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-lg" />
            </div>
          ) : store.error ? (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-12 text-center max-w-lg mx-auto my-8">
              <h1 className="text-lg font-semibold text-slate-900">Unable to reach server</h1>
              <p className="text-sm text-slate-600 mt-2">{store.error}</p>
              <button
                type="button"
                onClick={() => void store.reload()}
                className="mt-5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {activeView === 'dashboard' && (
                <DashboardView
                  role={store.role}
                  currentUser={store.currentUser}
                  employees={store.employees}
                  employeesById={store.employeesById}
                  allRequests={store.requests}
                  myRequests={store.myRequests}
                  myBalances={store.myBalances}
                  pendingApprovalsCount={store.pendingApprovalsCount}
                  teamOutToday={store.teamOutToday}
                  onNavigate={setActiveView}
                  onOpenNewRequest={handleOpenNewRequest}
                  onOpenDecision={(request, decision) => setDecisionTarget({ request, decision })}
                />
              )}

              {activeView === 'requests' && (
                <RequestsView
                  requests={store.myRequests}
                  onOpenNewRequest={handleOpenNewRequest}
                  onEditRequest={handleEditRequest}
                  onCancelRequest={(id) => {
                    void handleCancelRequest(id);
                  }}
                  onViewWorkflow={setWorkflowRequestId}
                />
              )}

              {activeView === 'balance' && (
                <BalanceView
                  balances={store.myBalances}
                  entitlements={store.entitlements}
                  requests={store.myRequests}
                  employeeName={store.activeEmployee.name}
                  onOpenNewRequest={handleOpenNewRequest}
                />
              )}

              {activeView === 'approvals' && (
                <ApprovalsView
                  requests={store.requests}
                  employees={store.employees}
                  employeesById={store.employeesById}
                  getAvailableDays={store.getAvailableDays}
                  getOverlappingTeamRequests={store.getOverlappingTeamRequests}
                  onOpenDecision={(request, decision) => setDecisionTarget({ request, decision })}
                  onViewWorkflow={setWorkflowRequestId}
                />
              )}
            </>
          )}
        </main>
      </div>

      <RequestModal
        isOpen={requestModalOpen}
        onClose={() => {
          setRequestModalOpen(false);
          setEditingRequest(null);
        }}
        onSubmit={handleSubmitRequest}
        balances={store.myBalances}
        editingRequest={editingRequest}
        getAvailableDays={(type, excludeId) =>
          store.getAvailableDays(store.activeEmployeeId, type, excludeId)
        }
      />

      <DecisionModal
        request={decisionTarget?.request ?? null}
        decision={decisionTarget?.decision ?? null}
        employee={
          decisionTarget ? store.employeesById.get(decisionTarget.request.employeeId) : undefined
        }
        overlaps={
          decisionTarget
            ? store.getOverlappingTeamRequests(decisionTarget.request, decisionTarget.request.id)
            : []
        }
        employeesById={store.employeesById}
        onClose={() => setDecisionTarget(null)}
        onConfirm={handleConfirmDecision}
      />

      <WorkflowModal
        requestId={workflowRequestId}
        onClose={() => setWorkflowRequestId(null)}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-lg bg-slate-900 text-white px-4 py-3 text-sm shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
