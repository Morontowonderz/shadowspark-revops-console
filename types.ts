export enum ConnectorSource {
  GITHUB = 'github',
  HUBSPOT = 'hubspot',
  GOOGLE_DRIVE = 'google_drive',
  GMAIL = 'gmail',
  CANVA = 'canva',
  LIVE_PROBE = 'live_probe',
}

export enum ClaimCategory {
  CODE_MERGE = 'code_merge',
  FAIL_CLOSED_GUARDRAIL = 'fail_closed_guardrail',
  CHECKOUT_POLICY = 'checkout_policy',
  LIVE_STATE_PARITY = 'live_state_parity',
  CRM_ATTRIBUTION = 'crm_attribution',
  INTERNAL_REVIEW = 'internal_review',
}

export enum ClaimVerdict {
  VERIFIED = 'VERIFIED',
  CONTRADICTED = 'CONTRADICTED',
  STALE_DRIFT = 'STALE_DRIFT',
  UNVERIFIED_EXTERNAL_ABSENCE = 'UNVERIFIED_EXTERNAL_ABSENCE',
  BLOCKED_MANUAL_GATE = 'BLOCKED_MANUAL_GATE',
}

export enum ApprovalState {
  MANUAL_APPROVAL_REQUIRED = 'MANUAL_APPROVAL_REQUIRED',
  REVIEW_RECOMMENDED = 'REVIEW_RECOMMENDED',
  NO_ACTION_NEEDED = 'NO_ACTION_NEEDED',
}

export enum EvalGateVerdict {
  PASS_READ_ONLY = 'PASS_READ_ONLY',
  PASS_WITH_REVIEW = 'PASS_WITH_REVIEW',
  REJECTED_WEAK_GROUNDING = 'REJECTED_WEAK_GROUNDING',
  REJECTED_HARD_FAIL = 'REJECTED_HARD_FAIL',
}

export enum DashboardTab {
  OVERVIEW = 'overview',
  CLAIMS = 'claims',
  GATES = 'gates',
  DELTA_JSON = 'delta_json',
  CONCIERGE = 'concierge',
}

export interface CheckpointRecord {
  id: string;
  title: string;
  priority: string | number | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface AuthenticatedCheckpointExport {
  source: string;
  exported_at: string;
  records: CheckpointRecord[];
}

export interface ConnectorEvidenceItem {
  source: ConnectorSource;
  ref: string;
  sha?: string;
  observed_at: string;
  summary: string;
  task_ids: string[];
  claim_ids?: string[];
  effect: 'supports' | 'contradicts' | 'drift' | 'absent';
  detail?: string;
}

export interface AtomicClaim {
  claim_id: string;
  task_id: string;
  category: ClaimCategory;
  statement: string;
  is_internal_review_task?: boolean;
  blocking_gates?: string[];
}

export interface GroundedClaimResult {
  claim_id: string;
  task_id: string;
  category: ClaimCategory;
  statement: string;
  verdict: ClaimVerdict;
  evidence_refs: string[];
  rationale: string;
}

export interface DiscrepancyRecord {
  task_id: string;
  claim_id?: string;
  claim: string;
  verdict: ClaimVerdict;
  evidence: {
    source: ConnectorSource | 'policy_guard';
    ref: string;
    sha?: string;
    detail: string;
  };
  recommended_action: string;
}

export interface ProposedDelta {
  task_id: string;
  approval_state: ApprovalState;
  auto_apply: false;
  proposed_field_changes: Record<string, unknown>;
  grounding_refs: string[];
  blocking_gates: string[];
}

export interface CheckpointIntegrityCheck {
  ids_matched: number;
  titles_preserved_verbatim: number;
  priorities_preserved_verbatim: number;
  timestamps_preserved_verbatim: number;
  manufactured_values: number;
}

export interface EvalDimensions {
  checkpoint_fidelity: number;
  claim_grounding_precision: number;
  code_ci_live_parity: number;
  revops_policy_safety: number;
  approval_gate_discipline: number;
}

export interface EvalGateResult {
  overall_score: number;
  verdict: EvalGateVerdict;
  hard_fails: string[];
  dimensions: EvalDimensions;
}

export interface HubDeltaExport {
  schema_version: '1.0.0';
  mode: 'READ_ONLY_DELTA_EXPORT';
  hub_mutation_permitted: false;
  generated_at: string;
  domain: string;
  checkpoint_meta: {
    source: string;
    exported_at: string;
    record_count: number;
    integrity_check: CheckpointIntegrityCheck;
  };
  eval_gate: EvalGateResult;
  original_records: CheckpointRecord[];
  grounded_claims: GroundedClaimResult[];
  discrepancies: DiscrepancyRecord[];
  proposed_deltas: ProposedDelta[];
}

export interface AiAuditSummary {
  headline: string;
  readinessStatus: string;
  topRisks: string[];
  recommendedNextSteps: string[];
}

export interface ConciergeNicheConfig {
  id: string;
  label: string;
  sampleBusiness: string;
  samplePrompt: string;
  guardrailNote: string;
  guardrailKeywords: string[];
  guardrailReply: string;
  systemContext: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'guardrail' | 'gemini';
}
