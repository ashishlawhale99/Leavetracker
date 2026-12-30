import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { fetchWorkflowTrace } from '../api/leaveApi';
import { WorkflowStep, WorkflowTrace } from '../types/leave';

interface WorkflowModalProps {
  requestId: string | null;
  onClose: () => void;
}

const STEP_LABELS: Record<string, string> = {
  'validate-balance': '1. Validate Balance',
  'check-overlap': '2. Check Team Overlaps',
  'manager-approval': '3. Manager Approval Gate',
  'apply-decision': '4. Apply Decision to SQLite',
  'record-summary': '5. Record Summary',
};

const STEP_STATUS_CLASS: Record<WorkflowStep['status'], string> = {
  completed: 'text-emerald-700',
  suspended: 'text-amber-700',
  running: 'text-teal-700',
  waiting: 'text-slate-500',
  failed: 'text-rose-700',
  cancelled: 'text-slate-500',
  skipped: 'text-slate-400',
};

const STEP_STATUS_LABEL: Record<WorkflowStep['status'], string> = {
  completed: 'Completed',
  suspended: 'Paused (Awaiting Human)',
  running: 'Running',
  waiting: 'Waiting',
  failed: 'Failed',
  cancelled: 'Cancelled',
  skipped: 'Skipped',
};

export function WorkflowModal({ requestId, onClose }: WorkflowModalProps) {
  const [trace, setTrace] = useState<WorkflowTrace | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!requestId) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchWorkflowTrace(requestId)
      .then((data) => {
        if (active) setTrace(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load workflow trace.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestId]);

  useEffect(() => {
    if (!requestId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [requestId, onClose]);

  if (!requestId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workflow-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl bg-white border border-slate-200 shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="workflow-modal-title" className="text-lg font-semibold text-slate-900">
              Workflow Trace · {requestId}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              {trace ? `${trace.flowFile} · ${trace.jobId ?? 'local'}` : 'flows/leave-approval.flow.yaml'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workflow trace"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="space-y-2 py-2 border-b border-slate-100 last:border-b-0">
                  <div className="h-4 w-48 bg-slate-200 rounded" />
                  <div className="h-3 w-full bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : error ? (
            <p className="text-sm text-rose-700" role="alert">
              {error}
            </p>
          ) : trace ? (
            <ol className="divide-y divide-slate-200">
              {trace.steps.map((step) => (
                <li key={step.stepName} className="py-4 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-slate-900">
                      {STEP_LABELS[step.stepName] ?? step.stepName}
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${STEP_STATUS_CLASS[step.status]}`}
                    >
                      {STEP_STATUS_LABEL[step.status]}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Executor: {step.executor === 'external' ? 'Human gate (external)' : 'Python script'}
                  </div>
                  <p className="text-sm text-slate-700 pt-0.5">{step.summary}</p>
                </li>
              ))}
            </ol>
          ) : null}
        </div>

        <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-200 bg-slate-50/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
