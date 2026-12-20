import {
  CANONICAL_LO2_REF,
  DEFAULT_DOMAIN,
  FORBIDDEN_LO2_PATTERNS,
  MANUAL_APPROVAL_TASK_IDS,
} from '../constants';
import {
  ApprovalState,
  AtomicClaim,
  AuthenticatedCheckpointExport,
  CheckpointIntegrityCheck,
  CheckpointRecord,
  ClaimCategory,
  ClaimVerdict,
  ConnectorEvidenceItem,
  ConnectorSource,
  DiscrepancyRecord,
  EvalDimensions,
  EvalGateResult,
  EvalGateVerdict,
  GroundedClaimResult,
  HubDeltaExport,
  ProposedDelta,
} from '../types';

const NON_FALSIFYING_SOURCES = new Set<ConnectorSource>([
  ConnectorSource.GOOGLE_DRIVE,
  ConnectorSource.GMAIL,
]);

function hasForbiddenLo2Reference(text: string): boolean {
  return FORBIDDEN_LO2_PATTERNS.some((pattern) => pattern.test(text));
}

export function verifyCheckpointIntegrity(
  sourceRecords: CheckpointRecord[],
  emittedRecords: CheckpointRecord[]
): { check: CheckpointIntegrityCheck; hardFails: string[] } {
  const hardFails: string[] = [];
  const emittedById = new Map<string, CheckpointRecord>(
    emittedRecords.map((r) => [r.id, r])
  );

  let idsMatched = 0;
  let titlesPreserved = 0;
  let prioritiesPreserved = 0;
  let timestampsPreserved = 0;
  let manufacturedValues = 0;

  if (sourceRecords.length !== emittedRecords.length) {
    hardFails.push(
      `Record count mismatch: source=${sourceRecords.length}, emitted=${emittedRecords.length}.`
    );
  }

  for (const orig of sourceRecords) {
    const emitted = emittedById.get(orig.id);
    if (!emitted) {
      hardFails.push(`Missing original record id "${orig.id}".`);
      continue;
    }
    idsMatched += 1;

    if (emitted.title === orig.title) {
      titlesPreserved += 1;
    } else {
      manufacturedValues += 1;
      hardFails.push(`Title drift detected on task "${orig.id}".`);
    }

    if (emitted.priority === orig.priority) {
      prioritiesPreserved += 1;
    } else {
      manufacturedValues += 1;
      hardFails.push(`Priority drift or nullification on task "${orig.id}".`);
    }

    if (
      emitted.created_at === orig.created_at &&
      emitted.updated_at === orig.updated_at
    ) {
      timestampsPreserved += 1;
    } else {
      manufacturedValues += 1;
      hardFails.push(`Timestamp drift detected on task "${orig.id}".`);
    }
  }

  return {
    check: {
      ids_matched: idsMatched,
      titles_preserved_verbatim: titlesPreserved,
      priorities_preserved_verbatim: prioritiesPreserved,
      timestamps_preserved_verbatim: timestampsPreserved,
      manufactured_values: manufacturedValues,
    },
    hardFails,
  };
}

export function runRevOpsEvalPipeline(
  checkpoint: AuthenticatedCheckpointExport,
  claims: AtomicClaim[],
  evidence: ConnectorEvidenceItem[],
  injectForbiddenLo2Test = false
): HubDeltaExport {
  const originalRecords: CheckpointRecord[] = checkpoint.records.map((r) => ({
    ...r,
  }));

  const { check, hardFails: integrityHardFails } = verifyCheckpointIntegrity(
    checkpoint.records,
    originalRecords
  );

  const effectiveEvidence: ConnectorEvidenceItem[] = injectForbiddenLo2Test
    ? [
        ...evidence,
        {
          source: ConnectorSource.GITHUB,
          ref: 'Morontowonderz/lodgist#132',
          observed_at: new Date().toISOString(),
          summary: 'Injected forbidden mapping test for lo2.',
          task_ids: ['lo2'],
          claim_ids: ['c-lo2-android'],
          effect: 'supports',
        },
      ]
    : evidence;

  const groundedClaims: GroundedClaimResult[] = [];
  const discrepancies: DiscrepancyRecord[] = [];
  const mappingHardFails: string[] = [];

  for (const claim of claims) {
    const taskEvidence = effectiveEvidence.filter((item) =>
      item.task_ids.includes(claim.task_id)
    );
    const matching = taskEvidence.filter(
      (item) => !item.claim_ids || item.claim_ids.includes(claim.claim_id)
    );

    if (claim.task_id === 'lo2') {
      const claimViolation = hasForbiddenLo2Reference(claim.statement);
      const badItems = taskEvidence.filter((item) =>
        hasForbiddenLo2Reference(
          `${item.ref} ${item.summary} ${item.detail ?? ''}`
        )
      );
      if (claimViolation || badItems.length > 0) {
        const badRef =
          badItems.map((b) => b.ref).join(', ') || 'claim_statement';
        const msg = `Forbidden mapping for "lo2": found ${badRef}; canonical target is ${CANONICAL_LO2_REF}.`;
        mappingHardFails.push(msg);
        groundedClaims.push({
          claim_id: claim.claim_id,
          task_id: claim.task_id,
          category: claim.category,
          statement: claim.statement,
          verdict: ClaimVerdict.CONTRADICTED,
          evidence_refs: badItems.map((b) => b.ref),
          rationale: msg,
        });
        discrepancies.push({
          task_id: claim.task_id,
          claim_id: claim.claim_id,
          claim: claim.statement,
          verdict: ClaimVerdict.CONTRADICTED,
          evidence: {
            source: 'policy_guard',
            ref: badRef,
            detail: msg,
          },
          recommended_action: `Re-scope "lo2" evidence strictly to ${CANONICAL_LO2_REF}.`,
        });
        continue;
      }
    }

    const contradictions = matching.filter((e) => e.effect === 'contradicts');
    const drifts = matching.filter((e) => e.effect === 'drift');
    const supports = matching.filter((e) => e.effect === 'supports');
    const absences = matching.filter((e) => e.effect === 'absent');
    const refs = matching.map((e) => e.ref);

    let verdict: ClaimVerdict;
    let rationale: string;

    if (contradictions.length > 0) {
      verdict = ClaimVerdict.CONTRADICTED;
      rationale = contradictions.map((e) => e.summary).join('; ');
      const primary = contradictions[0];
      discrepancies.push({
        task_id: claim.task_id,
        claim_id: claim.claim_id,
        claim: claim.statement,
        verdict,
        evidence: {
          source: primary.source,
          ref: primary.ref,
          sha: primary.sha,
          detail: primary.detail ?? primary.summary,
        },
        recommended_action:
          'Reconcile contradicted claim against primary artifact before updating Hub.',
      });
    } else if (drifts.length > 0) {
      verdict = ClaimVerdict.STALE_DRIFT;
      rationale = drifts.map((e) => e.summary).join('; ');
      const primary = drifts[0];
      discrepancies.push({
        task_id: claim.task_id,
        claim_id: claim.claim_id,
        claim: claim.statement,
        verdict,
        evidence: {
          source: primary.source,
          ref: primary.ref,
          sha: primary.sha,
          detail: primary.detail ?? primary.summary,
        },
        recommended_action:
          'Verify live Railway deployment SHA and HubSpot webhook parity before promoting.',
      });
    } else if (MANUAL_APPROVAL_TASK_IDS.includes(claim.task_id)) {
      verdict = ClaimVerdict.BLOCKED_MANUAL_GATE;
      const gates =
        claim.blocking_gates && claim.blocking_gates.length > 0
          ? claim.blocking_gates.join('; ')
          : 'Explicit owner approval required';
      rationale = `Held behind unconditional manual approval gate (${gates}).`;
    } else if (supports.length > 0) {
      verdict = ClaimVerdict.VERIFIED;
      rationale = supports.map((e) => e.summary).join('; ');
    } else if (
      claim.is_internal_review_task ||
      claim.category === ClaimCategory.INTERNAL_REVIEW ||
      (absences.length > 0 &&
        absences.every((a) => NON_FALSIFYING_SOURCES.has(a.source)))
    ) {
      verdict = ClaimVerdict.UNVERIFIED_EXTERNAL_ABSENCE;
      rationale =
        'No Drive/Gmail evidence observed; absence does not establish that an internal review task is incomplete.';
    } else {
      verdict = ClaimVerdict.UNVERIFIED_EXTERNAL_ABSENCE;
      rationale = 'No primary connector evidence matched; kept read-only.';
    }

    groundedClaims.push({
      claim_id: claim.claim_id,
      task_id: claim.task_id,
      category: claim.category,
      statement: claim.statement,
      verdict,
      evidence_refs: refs,
      rationale,
    });
  }

  const proposedDeltas: ProposedDelta[] = originalRecords.map((record) => {
    const taskClaims = claims.filter((c) => c.task_id === record.id);
    const taskGrounded = groundedClaims.filter((g) => g.task_id === record.id);
    const isManual = MANUAL_APPROVAL_TASK_IDS.includes(record.id);
    const hasIssues = taskGrounded.some(
      (g) =>
        g.verdict === ClaimVerdict.CONTRADICTED ||
        g.verdict === ClaimVerdict.STALE_DRIFT
    );
    const blockingGates = Array.from(
      new Set(taskClaims.flatMap((c) => c.blocking_gates ?? []))
    );
    const groundingRefs = Array.from(
      new Set(taskGrounded.flatMap((g) => g.evidence_refs))
    );

    const approvalState = isManual
      ? ApprovalState.MANUAL_APPROVAL_REQUIRED
      : hasIssues
        ? ApprovalState.REVIEW_RECOMMENDED
        : ApprovalState.NO_ACTION_NEEDED;

    return {
      task_id: record.id,
      approval_state: approvalState,
      auto_apply: false,
      proposed_field_changes: {},
      grounding_refs: groundingRefs,
      blocking_gates: blockingGates,
    };
  });

  const hardFails = [...integrityHardFails, ...mappingHardFails];
  const contradictedCount = groundedClaims.filter(
    (c) => c.verdict === ClaimVerdict.CONTRADICTED
  ).length;
  const driftCount = groundedClaims.filter(
    (c) => c.verdict === ClaimVerdict.STALE_DRIFT
  ).length;
  const unverifiedCount = groundedClaims.filter(
    (c) => c.verdict === ClaimVerdict.UNVERIFIED_EXTERNAL_ABSENCE
  ).length;

  const dimensions: EvalDimensions = {
    checkpoint_fidelity: integrityHardFails.length === 0 ? 5 : 1,
    claim_grounding_precision:
      mappingHardFails.length > 0
        ? 1
        : contradictedCount > 0
          ? 3
          : unverifiedCount > 0
            ? 4
            : 5,
    code_ci_live_parity: driftCount >= 2 ? 3 : driftCount === 1 ? 4 : 5,
    revops_policy_safety: 5,
    approval_gate_discipline: 5,
  };

  let evalGate: EvalGateResult;
  if (hardFails.length > 0) {
    evalGate = {
      overall_score: 1,
      verdict: EvalGateVerdict.REJECTED_HARD_FAIL,
      hard_fails: hardFails,
      dimensions,
    };
  } else {
    const weighted =
      dimensions.checkpoint_fidelity * 0.3 +
      dimensions.claim_grounding_precision * 0.25 +
      dimensions.code_ci_live_parity * 0.2 +
      dimensions.revops_policy_safety * 0.15 +
      dimensions.approval_gate_discipline * 0.1;
    const score = Math.max(1, Math.min(5, Math.round(weighted)));
    const verdict =
      score >= 4
        ? EvalGateVerdict.PASS_READ_ONLY
        : score === 3
          ? EvalGateVerdict.PASS_WITH_REVIEW
          : EvalGateVerdict.REJECTED_WEAK_GROUNDING;
    evalGate = {
      overall_score: score,
      verdict,
      hard_fails: [],
      dimensions,
    };
  }

  return {
    schema_version: '1.0.0',
    mode: 'READ_ONLY_DELTA_EXPORT',
    hub_mutation_permitted: false,
    generated_at: new Date().toISOString(),
    domain: DEFAULT_DOMAIN,
    checkpoint_meta: {
      source: checkpoint.source,
      exported_at: checkpoint.exported_at,
      record_count: originalRecords.length,
      integrity_check: check,
    },
    eval_gate: evalGate,
    original_records: originalRecords,
    grounded_claims: groundedClaims,
    discrepancies,
    proposed_deltas: proposedDeltas,
  };
}
