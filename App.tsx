import React, { useMemo, useState } from 'react';
import { ConciergePanel } from './components/ConciergePanel';
import { RubricChart } from './components/RubricChart';
import {
  INITIAL_CHECKPOINT,
  INITIAL_CLAIMS,
  INITIAL_EVIDENCE,
} from './constants';
import { runRevOpsEvalPipeline } from './services/evalPipeline';
import { generateExecutiveAudit } from './services/geminiService';
import {
  AiAuditSummary,
  ApprovalState,
  AuthenticatedCheckpointExport,
  ClaimVerdict,
  DashboardTab,
  EvalGateVerdict,
} from './types';

interface VerdictBadgeProps {
  verdict: ClaimVerdict | EvalGateVerdict | ApprovalState;
}

const VerdictBadge: React.FC<VerdictBadgeProps> = ({ verdict }) => {
  const styles: Record<string, string> = {
    VERIFIED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    PASS_READ_ONLY: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    NO_ACTION_NEEDED: 'bg-slate-800 text-slate-300 border-slate-700',
    STALE_DRIFT: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    PASS_WITH_REVIEW: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    REVIEW_RECOMMENDED: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    UNVERIFIED_EXTERNAL_ABSENCE:
      'bg-sky-500/15 text-sky-300 border-sky-500/30',
    BLOCKED_MANUAL_GATE:
      'bg-purple-500/15 text-purple-300 border-purple-500/30',
    MANUAL_APPROVAL_REQUIRED:
      'bg-purple-500/15 text-purple-300 border-purple-500/30',
    CONTRADICTED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    REJECTED_HARD_FAIL: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    REJECTED_WEAK_GROUNDING: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        styles[verdict] ?? 'bg-slate-800 text-slate-200 border-slate-700'
      }`}
    >
      {verdict}
    </span>
  );
};

interface StatCardProps {
  label: string;
  value: string;
  subtext: string;
  accent?: 'emerald' | 'amber' | 'rose' | 'indigo';
}

const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  accent = 'indigo',
}) => {
  const accentMap = {
    emerald: 'text-emerald-400',
    amber: 'text-amber-400',
    rose: 'text-rose-400',
    indigo: 'text-indigo-400',
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className={`mt-1 text-2xl font-bold ${accentMap[accent]}`}>{value}</p>
      <p className="mt-1 text-xs text-slate-400">{subtext}</p>
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<DashboardTab>(
    DashboardTab.OVERVIEW
  );
  const [checkpoint, setCheckpoint] =
    useState<AuthenticatedCheckpointExport>(INITIAL_CHECKPOINT);
  const [simulateForbiddenLo2, setSimulateForbiddenLo2] =
    useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [aiAudit, setAiAudit] = useState<AiAuditSummary | null>(null);
  const [auditLoading, setAuditLoading] = useState<boolean>(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const deltaExport = useMemo(
    () =>
      runRevOpsEvalPipeline(
        checkpoint,
        INITIAL_CLAIMS,
        INITIAL_EVIDENCE,
        simulateForbiddenLo2
      ),
    [checkpoint, simulateForbiddenLo2]
  );

  const handleUploadCheckpoint = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.records)) {
          throw new Error(
            'JSON must contain a "records" array with id, title, priority, status, created_at, and updated_at.'
          );
        }
        setCheckpoint({
          source: parsed.source || file.name,
          exported_at: parsed.exported_at || new Date().toISOString(),
          records: parsed.records,
        });
        setAiAudit(null);
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Invalid checkpoint JSON file.'
        );
      }
    };
    reader.readAsText(file);
  };

  const handleRunAiAudit = async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const summary = await generateExecutiveAudit(deltaExport);
      setAiAudit(summary);
      setActiveTab(DashboardTab.OVERVIEW);
    } catch (err) {
      setAuditError(
        err instanceof Error ? err.message : 'Gemini audit request failed.'
      );
    } finally {
      setAuditLoading(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(deltaExport, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'shadowspark-hub-delta-export.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify(deltaExport, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const { eval_gate: gate, checkpoint_meta: meta } = deltaExport;
  const isHardFail = gate.verdict === EvalGateVerdict.REJECTED_HARD_FAIL;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-bold text-white shadow">
              SS
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                ShadowSpark Grounded RevOps &amp; Eval Gate
              </h1>
              <p className="text-xs text-slate-400">
                READ_ONLY_DELTA_EXPORT · hub_mutation_permitted: false
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500">
              Upload Checkpoint JSON
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleUploadCheckpoint}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => setSimulateForbiddenLo2((prev) => !prev)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                simulateForbiddenLo2
                  ? 'border-rose-500 bg-rose-500/20 text-rose-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              {simulateForbiddenLo2
                ? 'Hard-Fail Test: ON (lodgist#132)'
                : 'Simulate lo2 Hard-Fail'}
            </button>

            <button
              type="button"
              onClick={handleRunAiAudit}
              disabled={auditLoading}
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {auditLoading ? 'Auditing...' : 'Run Gemini Audit'}
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              Export Delta JSON
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {[
            { id: DashboardTab.OVERVIEW, label: 'Overview & Rubric (1–5)' },
            { id: DashboardTab.CLAIMS, label: 'Grounded Claims' },
            {
              id: DashboardTab.GATES,
              label: `Discrepancies & Manual Gates (${deltaExport.discrepancies.length})`,
            },
            { id: DashboardTab.DELTA_JSON, label: 'Delta JSON' },
            { id: DashboardTab.CONCIERGE, label: 'AI Concierge Sandbox' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {uploadError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {uploadError}
          </div>
        )}

        {isHardFail && (
          <div className="rounded-xl border border-rose-500/50 bg-rose-950/60 p-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-rose-300">
              Eval Gate Hard Fail — Export Rejected
            </h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-rose-100">
              {gate.hard_fails.map((fail) => (
                <li key={fail}>{fail}</li>
              ))}
            </ul>
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Eval Gate Score"
            value={`${gate.overall_score} / 5`}
            subtext={gate.verdict}
            accent={
              isHardFail
                ? 'rose'
                : gate.overall_score >= 4
                  ? 'emerald'
                  : 'amber'
            }
          />
          <StatCard
            label="Checkpoint Fidelity"
            value={`${meta.integrity_check.titles_preserved_verbatim}/${meta.record_count}`}
            subtext={`Manufactured values: ${meta.integrity_check.manufactured_values}`}
            accent="emerald"
          />
          <StatCard
            label="Open Discrepancies"
            value={String(deltaExport.discrepancies.length)}
            subtext="Isolated from original records"
            accent={deltaExport.discrepancies.length > 0 ? 'amber' : 'emerald'}
          />
          <StatCard
            label="Manual Approval Gates"
            value={String(
              deltaExport.proposed_deltas.filter(
                (d) => d.approval_state === ApprovalState.MANUAL_APPROVAL_REQUIRED
              ).length
            )}
            subtext="lo2 & web3 locked (auto_apply: false)"
            accent="indigo"
          />
        </section>

        {activeTab === DashboardTab.OVERVIEW && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  1–5 Eval Rubric Dimensions
                </h2>
                <VerdictBadge verdict={gate.verdict} />
              </div>
              <RubricChart dimensions={gate.dimensions} />
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  Gemini Executive Audit
                </h2>
                <span className="text-xs text-slate-400">gemini-3.5-flash-lite</span>
              </div>

              {auditError && (
                <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                  {auditError}
                </div>
              )}

              {!aiAudit ? (
                <div className="flex h-52 flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 p-6 text-center">
                  <p className="text-sm text-slate-400">
                    Click <strong className="text-white">Run Gemini Audit</strong>{' '}
                    to synthesize a grounded release readiness brief from the
                    current read-only delta export.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 text-sm">
                  <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
                      {aiAudit.readinessStatus}
                    </p>
                    <p className="mt-1 font-medium text-white">
                      {aiAudit.headline}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Top Grounded Risks
                    </h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate-200">
                      {aiAudit.topRisks.map((risk) => (
                        <li key={risk}>{risk}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Recommended Next Steps
                    </h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-emerald-200">
                      {aiAudit.recommendedNextSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === DashboardTab.CLAIMS && (
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
                <thead className="bg-slate-900 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Task</th>
                    <th className="px-4 py-3">Claim</th>
                    <th className="px-4 py-3">Verdict</th>
                    <th className="px-4 py-3">Rationale &amp; Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {deltaExport.grounded_claims.map((claim) => (
                    <tr key={claim.claim_id} className="hover:bg-slate-800/40">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-indigo-300">
                        {claim.task_id}
                      </td>
                      <td className="px-4 py-3 text-slate-100">
                        {claim.statement}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <VerdictBadge verdict={claim.verdict} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-300">
                        <p>{claim.rationale}</p>
                        {claim.evidence_refs.length > 0 && (
                          <p className="mt-1 font-mono text-[11px] text-slate-400">
                            Refs: {claim.evidence_refs.join(', ')}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === DashboardTab.GATES && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="text-base font-semibold text-white">
                Separated Discrepancies
              </h2>
              {deltaExport.discrepancies.length === 0 ? (
                <p className="text-sm text-slate-400">No discrepancies found.</p>
              ) : (
                deltaExport.discrepancies.map((disc, idx) => (
                  <div
                    key={`${disc.task_id}-${idx}`}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-300">
                        {disc.task_id}
                      </span>
                      <VerdictBadge verdict={disc.verdict} />
                    </div>
                    <p className="mt-1.5 font-medium text-white">{disc.claim}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {disc.evidence.ref}: {disc.evidence.detail}
                    </p>
                    <p className="mt-2 text-xs text-amber-300">
                      Action: {disc.recommended_action}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="text-base font-semibold text-white">
                Manual Approval Gates (auto_apply: false)
              </h2>
              {deltaExport.proposed_deltas
                .filter(
                  (d) =>
                    d.approval_state === ApprovalState.MANUAL_APPROVAL_REQUIRED
                )
                .map((delta) => (
                  <div
                    key={delta.task_id}
                    className="rounded-lg border border-purple-500/30 bg-purple-500/10 p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-purple-200">
                        {delta.task_id}
                      </span>
                      <VerdictBadge verdict={delta.approval_state} />
                    </div>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-purple-100">
                      {delta.blocking_gates.map((gateText) => (
                        <li key={gateText}>{gateText}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>
        )}

        {activeTab === DashboardTab.DELTA_JSON && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Read-Only Delta JSON Export
              </h2>
              <button
                type="button"
                onClick={handleCopyJson}
                className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-200 hover:bg-slate-700"
              >
                {copied ? 'Copied!' : 'Copy JSON'}
              </button>
            </div>
            <pre className="max-h-[32rem] overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-emerald-300">
              {JSON.stringify(deltaExport, null, 2)}
            </pre>
          </div>
        )}

        {activeTab === DashboardTab.CONCIERGE && <ConciergePanel />}
      </main>
    </div>
  );
}
