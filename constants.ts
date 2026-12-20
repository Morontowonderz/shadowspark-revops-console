import {
  AtomicClaim,
  AuthenticatedCheckpointExport,
  ClaimCategory,
  ConciergeNicheConfig,
  ConnectorEvidenceItem,
  ConnectorSource,
} from './types';
import { CONCIERGE_NICHES as SHARED_CONCIERGE_NICHES } from './shared/niches.mjs';

export const DEFAULT_DOMAIN =
  'shadowspark-website / ai-concierge (Grounded RevOps & Eval Gate)';

export const MANUAL_APPROVAL_TASK_IDS: string[] = ['lo2', 'web3'];

export const CANONICAL_LO2_REF = 'Morontowonderz/lodgist-app#2';

export const FORBIDDEN_LO2_PATTERNS: RegExp[] = [
  /Morontowonderz\/lodgist(?:#|\/pull\/)132\b/i,
  /\blodgist\s+PR\s*#?132\b/i,
];

export const INITIAL_CHECKPOINT: AuthenticatedCheckpointExport = {
  source: 'shadowspark-sample-checkpoint-v9',
  exported_at: '2026-12-19T19:48:00Z',
  records: [
    {
      id: 'web1',
      title: 'Deploy Revenue Concierge & verify live shadowspark-tech.com parity',
      priority: 'P1',
      status: 'Needs verification',
      created_at: '2026-12-15T17:14:23Z',
      updated_at: '2026-12-19T19:48:00Z',
    },
    {
      id: 'web2',
      title: 'Connect /api/audit-lead attribution to HubSpot EU1 portal',
      priority: 'P1',
      status: 'To do',
      created_at: '2026-12-15T18:54:30Z',
      updated_at: '2026-12-19T19:48:00Z',
    },
    {
      id: 'web3',
      title: 'Manual bank-transfer checkout & /operator reconciliation (PR #4)',
      priority: 'P1',
      status: 'Needs verification',
      created_at: '2026-12-19T11:10:17Z',
      updated_at: '2026-12-19T19:48:00Z',
    },
    {
      id: 'lo2',
      title: 'Pin Android client to GET api/listings (lodgist-app PR #2)',
      priority: 'P2',
      status: 'Needs verification',
      created_at: '2026-12-18T14:20:00Z',
      updated_at: '2026-12-19T19:48:00Z',
    },
    {
      id: 'be1',
      title: 'Update repository org references to Morontowonderz/*',
      priority: 'P2',
      status: 'Needs verification',
      created_at: '2026-12-16T09:00:00Z',
      updated_at: '2026-12-19T19:48:00Z',
    },
    {
      id: 'co1',
      title: 'Internal content calendar queue review',
      priority: 'P3',
      status: 'Done',
      created_at: '2026-12-14T10:00:00Z',
      updated_at: '2026-12-19T19:48:00Z',
    },
  ],
};

export const INITIAL_CLAIMS: AtomicClaim[] = [
  {
    claim_id: 'c-web1-main',
    task_id: 'web1',
    category: ClaimCategory.CODE_MERGE,
    statement: '5-niche Revenue Concierge demo merged to main @ 37ba242.',
  },
  {
    claim_id: 'c-web1-live',
    task_id: 'web1',
    category: ClaimCategory.LIVE_STATE_PARITY,
    statement: 'Live shadowspark-tech.com serves Concierge and audit-lead routes.',
  },
  {
    claim_id: 'c-web2-crm',
    task_id: 'web2',
    category: ClaimCategory.CRM_ATTRIBUTION,
    statement: 'Audit lead submissions write attributed deals to HubSpot portal 150030200.',
  },
  {
    claim_id: 'c-web3-checkout',
    task_id: 'web3',
    category: ClaimCategory.CHECKOUT_POLICY,
    statement: 'Manual bank-transfer checkout in Draft PR #4 replaces new Paystack sessions.',
    blocking_gates: [
      'Verified server-side receiving bank account',
      'Confirmed NGN pricing',
      'Staging DB/operator/browser acceptance test',
      'Pending payment cancellation/refund workflow',
    ],
  },
  {
    claim_id: 'c-lo2-android',
    task_id: 'lo2',
    category: ClaimCategory.CODE_MERGE,
    statement: 'Android client listing fix ready in Morontowonderz/lodgist-app#2.',
    blocking_gates: ['Explicit owner merge approval on Morontowonderz/lodgist-app#2'],
  },
  {
    claim_id: 'c-co1-review',
    task_id: 'co1',
    category: ClaimCategory.INTERNAL_REVIEW,
    statement: 'Internal content calendar queue review completed.',
    is_internal_review_task: true,
  },
];

export const INITIAL_EVIDENCE: ConnectorEvidenceItem[] = [
  {
    source: ConnectorSource.GITHUB,
    ref: 'Morontowonderz/shadowspark-website@main',
    sha: '37ba242',
    observed_at: '2026-12-19T19:48:00Z',
    summary: 'PRs #1 and #2 merged; 5 niches live on main.',
    task_ids: ['web1'],
    claim_ids: ['c-web1-main'],
    effect: 'supports',
  },
  {
    source: ConnectorSource.LIVE_PROBE,
    ref: 'https://shadowspark-tech.com',
    observed_at: '2026-12-19T19:48:00Z',
    summary: 'Live host build lacks #revenue-concierge; Railway deployed SHA unconfirmed.',
    task_ids: ['web1'],
    claim_ids: ['c-web1-live'],
    effect: 'drift',
    detail: 'Routes exist on main (37ba242), but production returned 404 on Concierge/audit-lead.',
  },
  {
    source: ConnectorSource.HUBSPOT,
    ref: 'hubspot:portal:150030200',
    observed_at: '2026-12-19T19:48:00Z',
    summary: 'Portal 150030200 has 0 Deals; SHADOWSPARK_LEAD_WEBHOOK_URL not yet wired.',
    task_ids: ['web2'],
    claim_ids: ['c-web2-crm'],
    effect: 'drift',
    detail: 'POST /api/audit-lead persists to Prisma Lead; webhook bridge ready in Draft PR #5.',
  },
  {
    source: ConnectorSource.GITHUB,
    ref: 'Morontowonderz/shadowspark-website#4',
    sha: 'a63e2cc',
    observed_at: '2026-12-19T19:48:00Z',
    summary: 'Open Draft PR #4 (379 Vitest passed, 9 skipped).',
    task_ids: ['web3'],
    claim_ids: ['c-web3-checkout'],
    effect: 'supports',
  },
  {
    source: ConnectorSource.GITHUB,
    ref: 'Morontowonderz/lodgist-app#2',
    sha: '067ec05a',
    observed_at: '2026-12-19T19:48:00Z',
    summary: 'Open PR #2 (23/23 tests passed, verified on physical Android device).',
    task_ids: ['lo2'],
    claim_ids: ['c-lo2-android'],
    effect: 'supports',
  },
  {
    source: ConnectorSource.GOOGLE_DRIVE,
    ref: 'drive:no_matching_review_log',
    observed_at: '2026-12-19T19:48:00Z',
    summary: 'No external Drive/Gmail review log found.',
    task_ids: ['co1'],
    claim_ids: ['c-co1-review'],
    effect: 'absent',
  },
];

export const CONCIERGE_NICHES: ConciergeNicheConfig[] =
  SHARED_CONCIERGE_NICHES as ConciergeNicheConfig[];
