import type { DecisionType, Visibility } from '@/types'

export const DEMO_WHITELIST_IDS = ['E001', 'E002', 'E004', 'E012', 'E030'] as const
export type DemoEmployeeId = (typeof DEMO_WHITELIST_IDS)[number]

export const DEMO_WHITELIST_SET = new Set<string>(DEMO_WHITELIST_IDS)

export const DEMO_PROGRAM_ID = 'P-DEMO'
export const DEMO_ROOT_WORK_ID = 'WDEMO-01'

export interface DemoScenarioConfig {
  id: string
  title: string
  description: string
  program_id: string
  root_work_id: string
  decision_type: DecisionType
  visibility: Visibility
  decider_id: DemoEmployeeId
  text: string
}

export const DEMO_SCENARIOS: DemoScenarioConfig[] = [
  {
    id: 'cross-team-delivery-change',
    title: 'Cross-Team Delivery Change',
    description:
      'A change to an important Product work item creates downstream actions for dependent teams. RIPPLE identifies the affected employees and coordinates their responses.',
    program_id: DEMO_PROGRAM_ID,
    root_work_id: DEMO_ROOT_WORK_ID,
    decision_type: 'Scope change',
    visibility: 'Internal',
    decider_id: 'E001',
    text: 'Scope change: Cross-Team Delivery Change for program P-DEMO; update WDEMO-01 delivery timeline and align Product & Marketing deliverables.',
  },
]

export const DEMO_WORK_ITEMS = [
  {
    id: 'WDEMO-01',
    label: 'WDEMO-01: Product Delivery Scope',
    status: 'Open' as const,
    owner_id: 'E002',
    team: 'Product',
    visibility: 'Internal' as const,
    due_date: '2026-12-10',
  },
  {
    id: 'WDEMO-02',
    label: 'WDEMO-02: Core Architecture Alignment',
    status: 'Open' as const,
    owner_id: 'E002',
    team: 'Product',
    visibility: 'Internal' as const,
    due_date: '2026-12-12',
  },
  {
    id: 'WDEMO-03',
    label: 'WDEMO-03: Cross-Team Launch Readiness',
    status: 'Open' as const,
    owner_id: 'E012',
    team: 'Marketing',
    visibility: 'Internal' as const,
    due_date: '2026-12-14',
  },
  {
    id: 'WDEMO-04',
    label: 'WDEMO-04: Campaign Collateral Update',
    status: 'Open' as const,
    owner_id: 'E012',
    team: 'Marketing',
    visibility: 'Internal' as const,
    due_date: '2026-12-16',
  },
  {
    id: 'WDEMO-05',
    label: 'WDEMO-05: Legacy Partner Freeze',
    status: 'Closed' as const,
    owner_id: 'E030',
    team: 'Security',
    visibility: 'Internal' as const,
    due_date: '2026-12-05',
  },
]

export const DEMO_EDGES = [
  { source: 'WDEMO-01', target: 'WDEMO-02', relationship: 'requires' },
  { source: 'WDEMO-01', target: 'WDEMO-03', relationship: 'requires' },
  { source: 'WDEMO-02', target: 'WDEMO-04', relationship: 'requires' },
  { source: 'WDEMO-03', target: 'WDEMO-04', relationship: 'requires' },
  { source: 'WDEMO-03', target: 'WDEMO-05', relationship: 'informs' },
]
