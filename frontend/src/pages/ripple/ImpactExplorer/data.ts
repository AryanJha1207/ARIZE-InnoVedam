/**
 * RIPPLE Interactive Impact Explorer — Demonstration Data
 * -------------------------------------------------------
 * Synthetic demonstration graph scenarios for Phase 1 frontend exploration.
 * Not connected to any backend propagation engine or official hackathon dataset.
 */

export type ImpactType = 'direct' | 'indirect'
export type ImpactSeverity = 'critical' | 'high' | 'medium' | 'low'
export type ImpactNodeKind = 'decision' | 'work_item' | 'team' | 'employee'
export type ScenarioStatus = 'approved' | 'reversed'

export interface ImpactNodeData extends Record<string, unknown> {
  id: string
  kind: ImpactNodeKind
  label: string
  impactType: ImpactType
  severity: ImpactSeverity
  position: { x: number; y: number }

  // Decision fields
  decisionId?: string
  owner?: string
  decisionStatus?: string
  priority?: string
  effectiveDate?: string

  // Work item fields
  description?: string
  program?: string
  responsibleTeam?: string
  dependencies?: string[]

  // Team fields
  teamLead?: string
  affectedEmployeesCount?: number
  impactedWorkItemsCount?: number

  // Employee fields
  role?: string
  team?: string
  affectedResponsibilities?: string[]
  requiredActions?: string[]
  notificationStatus?: 'Acknowledged' | 'Pending' | 'Notified' | 'Historical'
}

export interface ImpactEdgeData {
  id: string
  source: string
  target: string
  impactType: ImpactType
  severity: ImpactSeverity
  label?: string
}

export interface DecisionImpactScenario {
  decisionId: string
  title: string
  owner: string
  ownerRole: string
  status: ScenarioStatus
  priority: 'critical' | 'high' | 'medium' | 'low'
  effectiveDate: string
  description: string
  reversedNote?: string
  metrics: {
    totalStakeholders: number
    directImpacts: number
    indirectImpacts: number
    affectedTeams: number
    criticalImpacts: number
  }
  summary: {
    directConsequences: string[]
    downstreamConsequences: string[]
    operationalRisks: string[]
    requiredCoordination: string[]
  }
  nodes: ImpactNodeData[]
  edges: ImpactEdgeData[]
}

export const impactScenarios: DecisionImpactScenario[] = [
  {
    decisionId: 'DEC-2026-014',
    title: 'Cloud Migration Strategy Q1 2026',
    owner: 'Alexandra Chen',
    ownerRole: 'Head of Operations',
    status: 'approved',
    priority: 'critical',
    effectiveDate: '2027-01-15',
    description:
      'Migrate core production workloads from legacy on-premise clusters to multi-region managed cloud infrastructure.',
    metrics: {
      totalStakeholders: 87,
      directImpacts: 7,
      indirectImpacts: 6,
      affectedTeams: 4,
      criticalImpacts: 4,
    },
    summary: {
      directConsequences: [
        'Production Kubernetes clusters and CI/CD pipelines must be re-provisioned in multi-region cloud.',
        'Legacy colocation billing and hardware maintenance contracts enter wind-down.',
      ],
      downstreamConsequences: [
        'Enterprise Support on-call runbooks and incident escalation SLAs require retraining.',
        'Finance cost-centre tagging and FinOps budget alerts must be reconfigured for cloud usage.',
      ],
      operationalRisks: [
        'Data cutover window may cause transient latency if replication lag exceeds 5 seconds.',
        'Unplanned egress fees during initial state-sync if caching policies are not tuned.',
      ],
      requiredCoordination: [
        'Platform Engineering and Operations must align on Q1 maintenance blackout dates.',
        'Finance and Engineering leads to review weekly cloud burn-rate checkpoints.',
      ],
    },
    nodes: [
      {
        id: 'n-dec-014',
        kind: 'decision',
        label: 'Cloud Migration Strategy Q1 2026',
        impactType: 'direct',
        severity: 'critical',
        position: { x: 40, y: 220 },
        decisionId: 'DEC-2026-014',
        owner: 'Alexandra Chen',
        decisionStatus: 'Approved (Active)',
        priority: 'Critical',
        effectiveDate: '2027-01-15',
      },
      // Work Items
      {
        id: 'n-wi-1',
        kind: 'work_item',
        label: 'Kubernetes Cluster Cutover',
        impactType: 'direct',
        severity: 'critical',
        position: { x: 340, y: 60 },
        description: 'Provision multi-region EKS clusters and migrate stateful workloads.',
        program: 'Core Infrastructure',
        responsibleTeam: 'Platform Engineering',
        dependencies: ['VPC Peering Setup', 'Database Replication'],
      },
      {
        id: 'n-wi-2',
        kind: 'work_item',
        label: 'CI/CD Pipeline Re-tooling',
        impactType: 'direct',
        severity: 'high',
        position: { x: 340, y: 200 },
        description: 'Update deployment runners and artifact registries for cloud-native targets.',
        program: 'Developer Velocity',
        responsibleTeam: 'Engineering',
        dependencies: ['Kubernetes Cluster Cutover'],
      },
      {
        id: 'n-wi-3',
        kind: 'work_item',
        label: 'FinOps Cost Allocation',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 340, y: 340 },
        description: 'Establish cloud tag governance and monthly departmental spend alerts.',
        program: 'Cloud Economics',
        responsibleTeam: 'Finance',
        dependencies: ['Cloud Account Provisioning'],
      },
      {
        id: 'n-wi-4',
        kind: 'work_item',
        label: 'On-Call Runbook Revision',
        impactType: 'indirect',
        severity: 'high',
        position: { x: 340, y: 470 },
        description: 'Rewrite P1/P2 incident playbooks for multi-region failover procedures.',
        program: 'Reliability & SRE',
        responsibleTeam: 'Operations',
        dependencies: ['Kubernetes Cluster Cutover'],
      },
      // Teams
      {
        id: 'n-team-plat',
        kind: 'team',
        label: 'Platform Engineering',
        impactType: 'direct',
        severity: 'critical',
        position: { x: 660, y: 60 },
        teamLead: 'David Park',
        affectedEmployeesCount: 32,
        impactedWorkItemsCount: 2,
      },
      {
        id: 'n-team-eng',
        kind: 'team',
        label: 'Engineering',
        impactType: 'direct',
        severity: 'high',
        position: { x: 660, y: 195 },
        teamLead: 'Elena Rostova',
        affectedEmployeesCount: 28,
        impactedWorkItemsCount: 1,
      },
      {
        id: 'n-team-fin',
        kind: 'team',
        label: 'Finance',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 660, y: 335 },
        teamLead: 'Priya Kapoor',
        affectedEmployeesCount: 11,
        impactedWorkItemsCount: 1,
      },
      {
        id: 'n-team-ops',
        kind: 'team',
        label: 'Operations',
        impactType: 'indirect',
        severity: 'high',
        position: { x: 660, y: 470 },
        teamLead: 'Alexandra Chen',
        affectedEmployeesCount: 16,
        impactedWorkItemsCount: 1,
      },
      // Employees
      {
        id: 'n-emp-1',
        kind: 'employee',
        label: 'David Park',
        impactType: 'direct',
        severity: 'critical',
        position: { x: 980, y: 30 },
        role: 'CTO / Infra Lead',
        team: 'Platform Engineering',
        affectedResponsibilities: ['Cluster Architecture Sign-off', 'DR Failover Testing'],
        requiredActions: ['Approve multi-region cutover checklist'],
        notificationStatus: 'Acknowledged',
      },
      {
        id: 'n-emp-2',
        kind: 'employee',
        label: 'Liam Vance',
        impactType: 'direct',
        severity: 'high',
        position: { x: 980, y: 150 },
        role: 'Staff SRE',
        team: 'Platform Engineering',
        affectedResponsibilities: ['Terraform State Migration', 'Observability Dashboards'],
        requiredActions: ['Complete staging dry-run by Dec 20'],
        notificationStatus: 'Acknowledged',
      },
      {
        id: 'n-emp-3',
        kind: 'employee',
        label: 'Elena Rostova',
        impactType: 'direct',
        severity: 'high',
        position: { x: 980, y: 270 },
        role: 'VP Engineering',
        team: 'Engineering',
        affectedResponsibilities: ['Release Freeze Coordination', 'Service Owner Sign-off'],
        requiredActions: ['Schedule squad migration windows'],
        notificationStatus: 'Pending',
      },
      {
        id: 'n-emp-4',
        kind: 'employee',
        label: 'Priya Kapoor',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 980, y: 390 },
        role: 'CFO',
        team: 'Finance',
        affectedResponsibilities: ['Cloud CapEx/OpEx Forecast', 'Vendor Spend Governance'],
        requiredActions: ['Review Q1 cloud reservation commitment'],
        notificationStatus: 'Notified',
      },
      {
        id: 'n-emp-5',
        kind: 'employee',
        label: 'Noah Sterling',
        impactType: 'indirect',
        severity: 'high',
        position: { x: 980, y: 505 },
        role: 'Incident Commander',
        team: 'Operations',
        affectedResponsibilities: ['24/7 Escalation Rota', 'Customer Status Communications'],
        requiredActions: ['Conduct tabletop failover drill'],
        notificationStatus: 'Pending',
      },
    ],
    edges: [
      { id: 'e1', source: 'n-dec-014', target: 'n-wi-1', impactType: 'direct', severity: 'critical', label: 'Direct' },
      { id: 'e2', source: 'n-dec-014', target: 'n-wi-2', impactType: 'direct', severity: 'high', label: 'Direct' },
      { id: 'e3', source: 'n-dec-014', target: 'n-wi-3', impactType: 'indirect', severity: 'medium', label: 'Indirect' },
      { id: 'e4', source: 'n-dec-014', target: 'n-wi-4', impactType: 'indirect', severity: 'high', label: 'Indirect' },
      { id: 'e5', source: 'n-wi-1', target: 'n-team-plat', impactType: 'direct', severity: 'critical' },
      { id: 'e6', source: 'n-wi-2', target: 'n-team-eng', impactType: 'direct', severity: 'high' },
      { id: 'e7', source: 'n-wi-3', target: 'n-team-fin', impactType: 'indirect', severity: 'medium' },
      { id: 'e8', source: 'n-wi-4', target: 'n-team-ops', impactType: 'indirect', severity: 'high' },
      { id: 'e9', source: 'n-team-plat', target: 'n-emp-1', impactType: 'direct', severity: 'critical' },
      { id: 'e10', source: 'n-team-plat', target: 'n-emp-2', impactType: 'direct', severity: 'high' },
      { id: 'e11', source: 'n-team-eng', target: 'n-emp-3', impactType: 'direct', severity: 'high' },
      { id: 'e12', source: 'n-team-fin', target: 'n-emp-4', impactType: 'indirect', severity: 'medium' },
      { id: 'e13', source: 'n-team-ops', target: 'n-emp-5', impactType: 'indirect', severity: 'high' },
    ],
  },
  {
    decisionId: 'DEC-2026-012',
    title: 'Budget Reallocation 2026',
    owner: 'Priya Kapoor',
    ownerRole: 'CFO',
    status: 'approved',
    priority: 'high',
    effectiveDate: '2026-12-15',
    description:
      'Shift discretionary Q1 marketing spend toward enterprise customer retention and platform reliability.',
    metrics: {
      totalStakeholders: 63,
      directImpacts: 5,
      indirectImpacts: 5,
      affectedTeams: 3,
      criticalImpacts: 2,
    },
    summary: {
      directConsequences: [
        'Discretionary paid acquisition campaigns paused for Q1.',
        'Additional $1.1M allocated to Enterprise Customer Success & Reliability.',
      ],
      downstreamConsequences: [
        'Product roadmap prioritises retention-focused enterprise features.',
        'Procurement approval thresholds tightened for non-core SaaS renewals.',
      ],
      operationalRisks: [
        'Top-of-funnel SMB lead volume may soften by 10–15% in Q1.',
      ],
      requiredCoordination: [
        'Finance and Marketing leads to publish revised Q1 campaign calendar.',
        'Customer Success to assign dedicated TAM coverage for top 30 renewals.',
      ],
    },
    nodes: [
      {
        id: 'n-dec-012',
        kind: 'decision',
        label: 'Budget Reallocation 2026',
        impactType: 'direct',
        severity: 'high',
        position: { x: 40, y: 190 },
        decisionId: 'DEC-2026-012',
        owner: 'Priya Kapoor',
        decisionStatus: 'Approved (Active)',
        priority: 'High',
        effectiveDate: '2026-12-15',
      },
      {
        id: 'n-wi-b1',
        kind: 'work_item',
        label: 'Q1 Cost-Centre Rebaseline',
        impactType: 'direct',
        severity: 'critical',
        position: { x: 340, y: 70 },
        description: 'Reallocate $1.1M across departmental ERP cost centres.',
        program: 'Financial Planning',
        responsibleTeam: 'Finance',
        dependencies: ['Executive Sign-off'],
      },
      {
        id: 'n-wi-b2',
        kind: 'work_item',
        label: 'Campaign Spend Freeze',
        impactType: 'direct',
        severity: 'high',
        position: { x: 340, y: 200 },
        description: 'Pause non-contracted paid media and event sponsorships.',
        program: 'Demand Generation',
        responsibleTeam: 'Marketing',
        dependencies: ['Q1 Cost-Centre Rebaseline'],
      },
      {
        id: 'n-wi-b3',
        kind: 'work_item',
        label: 'Enterprise Renewal Playbook',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 340, y: 330 },
        description: 'Expand proactive health-check cadence for enterprise accounts.',
        program: 'Net Retention',
        responsibleTeam: 'Customer Success',
        dependencies: ['TAM Hiring Approval'],
      },
      {
        id: 'n-team-bfin',
        kind: 'team',
        label: 'Finance',
        impactType: 'direct',
        severity: 'critical',
        position: { x: 660, y: 70 },
        teamLead: 'Priya Kapoor',
        affectedEmployeesCount: 14,
        impactedWorkItemsCount: 1,
      },
      {
        id: 'n-team-bmkt',
        kind: 'team',
        label: 'Marketing',
        impactType: 'direct',
        severity: 'high',
        position: { x: 660, y: 200 },
        teamLead: 'Clara Lin',
        affectedEmployeesCount: 19,
        impactedWorkItemsCount: 1,
      },
      {
        id: 'n-team-bcs',
        kind: 'team',
        label: 'Customer Success',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 660, y: 330 },
        teamLead: 'Nina Reeves',
        affectedEmployeesCount: 30,
        impactedWorkItemsCount: 1,
      },
      {
        id: 'n-emp-b1',
        kind: 'employee',
        label: 'Priya Kapoor',
        impactType: 'direct',
        severity: 'critical',
        position: { x: 980, y: 70 },
        role: 'CFO',
        team: 'Finance',
        affectedResponsibilities: ['ERP Budget Lock', 'Board Reporting'],
        requiredActions: ['Publish updated Q1 budget memo'],
        notificationStatus: 'Acknowledged',
      },
      {
        id: 'n-emp-b2',
        kind: 'employee',
        label: 'Clara Lin',
        impactType: 'direct',
        severity: 'high',
        position: { x: 980, y: 200 },
        role: 'VP Marketing',
        team: 'Marketing',
        affectedResponsibilities: ['Agency Contract Adjustments', 'Pipeline Forecast'],
        requiredActions: ['Re-forecast Q1 MQL targets'],
        notificationStatus: 'Pending',
      },
      {
        id: 'n-emp-b3',
        kind: 'employee',
        label: 'Nina Reeves',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 980, y: 330 },
        role: 'VP Customer Success',
        team: 'Customer Success',
        affectedResponsibilities: ['Enterprise QBR Coverage', 'TAM Allocation'],
        requiredActions: ['Assign TAMs to Tier-1 renewals'],
        notificationStatus: 'Acknowledged',
      },
    ],
    edges: [
      { id: 'eb1', source: 'n-dec-012', target: 'n-wi-b1', impactType: 'direct', severity: 'critical', label: 'Direct' },
      { id: 'eb2', source: 'n-dec-012', target: 'n-wi-b2', impactType: 'direct', severity: 'high', label: 'Direct' },
      { id: 'eb3', source: 'n-dec-012', target: 'n-wi-b3', impactType: 'indirect', severity: 'medium', label: 'Indirect' },
      { id: 'eb4', source: 'n-wi-b1', target: 'n-team-bfin', impactType: 'direct', severity: 'critical' },
      { id: 'eb5', source: 'n-wi-b2', target: 'n-team-bmkt', impactType: 'direct', severity: 'high' },
      { id: 'eb6', source: 'n-wi-b3', target: 'n-team-bcs', impactType: 'indirect', severity: 'medium' },
      { id: 'eb7', source: 'n-team-bfin', target: 'n-emp-b1', impactType: 'direct', severity: 'critical' },
      { id: 'eb8', source: 'n-team-bmkt', target: 'n-emp-b2', impactType: 'direct', severity: 'high' },
      { id: 'eb9', source: 'n-team-bcs', target: 'n-emp-b3', impactType: 'indirect', severity: 'medium' },
    ],
  },
  {
    decisionId: 'DEC-2026-011',
    title: 'Go-to-Market Pivot — APAC Region',
    owner: 'James Okafor',
    ownerRole: 'VP Sales',
    status: 'approved',
    priority: 'high',
    effectiveDate: '2027-01-10',
    description:
      'Transition APAC enterprise sales from direct-only to a partner-led channel model.',
    metrics: {
      totalStakeholders: 55,
      directImpacts: 5,
      indirectImpacts: 4,
      affectedTeams: 3,
      criticalImpacts: 1,
    },
    summary: {
      directConsequences: [
        'APAC account executives shift to co-selling with certified regional integrators.',
        'New partner margin & commission structure takes effect Jan 10.',
      ],
      downstreamConsequences: [
        'Legal & Compliance must execute standard partner MSA templates.',
      ],
      operationalRisks: [
        'Channel conflict if deal-registration rules are not enforced in CRM.',
      ],
      requiredCoordination: [
        'Sales Ops and Legal to launch partner deal-registration portal.',
      ],
    },
    nodes: [
      {
        id: 'n-dec-011',
        kind: 'decision',
        label: 'Go-to-Market Pivot — APAC',
        impactType: 'direct',
        severity: 'high',
        position: { x: 40, y: 160 },
        decisionId: 'DEC-2026-011',
        owner: 'James Okafor',
        decisionStatus: 'Approved (Active)',
        priority: 'High',
        effectiveDate: '2027-01-10',
      },
      {
        id: 'n-wi-g1',
        kind: 'work_item',
        label: 'Partner Deal-Reg CRM Flow',
        impactType: 'direct',
        severity: 'critical',
        position: { x: 340, y: 70 },
        description: 'Configure CRM partner portal and automated territory routing.',
        program: 'APAC Channel Launch',
        responsibleTeam: 'Sales',
        dependencies: ['Partner Tiering Matrix'],
      },
      {
        id: 'n-wi-g2',
        kind: 'work_item',
        label: 'Reseller MSA Standardization',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 340, y: 240 },
        description: 'Finalize regional reseller agreements for Singapore and Japan.',
        program: 'Commercial Legal',
        responsibleTeam: 'Legal & Compliance',
        dependencies: ['Channel Pricing Policy'],
      },
      {
        id: 'n-team-gsales',
        kind: 'team',
        label: 'Sales',
        impactType: 'direct',
        severity: 'high',
        position: { x: 660, y: 70 },
        teamLead: 'James Okafor',
        affectedEmployeesCount: 38,
        impactedWorkItemsCount: 1,
      },
      {
        id: 'n-team-gleg',
        kind: 'team',
        label: 'Legal & Compliance',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 660, y: 240 },
        teamLead: 'Hannah Abbott',
        affectedEmployeesCount: 17,
        impactedWorkItemsCount: 1,
      },
      {
        id: 'n-emp-g1',
        kind: 'employee',
        label: 'James Okafor',
        impactType: 'direct',
        severity: 'high',
        position: { x: 980, y: 70 },
        role: 'VP Sales',
        team: 'Sales',
        affectedResponsibilities: ['APAC Quota Realignment', 'Partner Enablement'],
        requiredActions: ['Host APAC channel kickoff'],
        notificationStatus: 'Acknowledged',
      },
      {
        id: 'n-emp-g2',
        kind: 'employee',
        label: 'Hannah Abbott',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 980, y: 240 },
        role: 'General Counsel',
        team: 'Legal & Compliance',
        affectedResponsibilities: ['Reseller Contract Templates', 'Anti-bribery Review'],
        requiredActions: ['Sign off APAC reseller MSA'],
        notificationStatus: 'Pending',
      },
    ],
    edges: [
      { id: 'eg1', source: 'n-dec-011', target: 'n-wi-g1', impactType: 'direct', severity: 'critical', label: 'Direct' },
      { id: 'eg2', source: 'n-dec-011', target: 'n-wi-g2', impactType: 'indirect', severity: 'medium', label: 'Indirect' },
      { id: 'eg3', source: 'n-wi-g1', target: 'n-team-gsales', impactType: 'direct', severity: 'high' },
      { id: 'eg4', source: 'n-wi-g2', target: 'n-team-gleg', impactType: 'indirect', severity: 'medium' },
      { id: 'eg5', source: 'n-team-gsales', target: 'n-emp-g1', impactType: 'direct', severity: 'high' },
      { id: 'eg6', source: 'n-team-gleg', target: 'n-emp-g2', impactType: 'indirect', severity: 'medium' },
    ],
  },
  {
    decisionId: 'DEC-2026-007',
    title: 'Support SLA Revision — Enterprise Tier',
    owner: 'Nina Reeves',
    ownerRole: 'VP Customer Success',
    status: 'approved',
    priority: 'medium',
    effectiveDate: '2027-01-01',
    description:
      'Reduce P1 incident response SLA from 60 minutes to 15 minutes for Enterprise Plus customers.',
    metrics: {
      totalStakeholders: 44,
      directImpacts: 4,
      indirectImpacts: 3,
      affectedTeams: 2,
      criticalImpacts: 0,
    },
    summary: {
      directConsequences: [
        'Enterprise Plus P1 alerts route directly to follow-the-sun escalation squad.',
      ],
      downstreamConsequences: [
        'Engineering PagerDuty schedules adjusted for 15-minute acknowledgement.',
      ],
      operationalRisks: [
        'Potential alert fatigue if low-severity tickets are misclassified as P1.',
      ],
      requiredCoordination: [
        'Customer Success and Engineering to calibrate P1 triage automation.',
      ],
    },
    nodes: [
      {
        id: 'n-dec-007',
        kind: 'decision',
        label: 'Support SLA Revision',
        impactType: 'direct',
        severity: 'medium',
        position: { x: 40, y: 150 },
        decisionId: 'DEC-2026-007',
        owner: 'Nina Reeves',
        decisionStatus: 'Approved (Active)',
        priority: 'Medium',
        effectiveDate: '2027-01-01',
      },
      {
        id: 'n-wi-s1',
        kind: 'work_item',
        label: '15-Min P1 Escalation Routing',
        impactType: 'direct',
        severity: 'high',
        position: { x: 340, y: 70 },
        description: 'Configure PagerDuty and Zendesk priority triggers for Enterprise Plus.',
        program: 'Enterprise Support',
        responsibleTeam: 'Customer Success',
        dependencies: ['Tier Entitlement Tagging'],
      },
      {
        id: 'n-wi-s2',
        kind: 'work_item',
        label: 'Engineering On-Call Coverage',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 340, y: 230 },
        description: 'Align EMEA and APAC engineering escalation backup.',
        program: 'Reliability & SRE',
        responsibleTeam: 'Engineering',
        dependencies: ['15-Min P1 Escalation Routing'],
      },
      {
        id: 'n-team-scs',
        kind: 'team',
        label: 'Customer Success',
        impactType: 'direct',
        severity: 'high',
        position: { x: 660, y: 70 },
        teamLead: 'Nina Reeves',
        affectedEmployeesCount: 26,
        impactedWorkItemsCount: 1,
      },
      {
        id: 'n-team-seng',
        kind: 'team',
        label: 'Engineering',
        impactType: 'indirect',
        severity: 'medium',
        position: { x: 660, y: 230 },
        teamLead: 'Elena Rostova',
        affectedEmployeesCount: 18,
        impactedWorkItemsCount: 1,
      },
      {
        id: 'n-emp-s1',
        kind: 'employee',
        label: 'Nina Reeves',
        impactType: 'direct',
        severity: 'medium',
        position: { x: 980, y: 70 },
        role: 'VP Customer Success',
        team: 'Customer Success',
        affectedResponsibilities: ['SLA Reporting', 'Triage QA'],
        requiredActions: ['Publish updated SLA handbook'],
        notificationStatus: 'Acknowledged',
      },
      {
        id: 'n-emp-s2',
        kind: 'employee',
        label: 'Elena Rostova',
        impactType: 'indirect',
        severity: 'low',
        position: { x: 980, y: 230 },
        role: 'VP Engineering',
        team: 'Engineering',
        affectedResponsibilities: ['Escalation Rota', 'Postmortem Review'],
        requiredActions: ['Confirm regional on-call handoff'],
        notificationStatus: 'Notified',
      },
    ],
    edges: [
      { id: 'es1', source: 'n-dec-007', target: 'n-wi-s1', impactType: 'direct', severity: 'high', label: 'Direct' },
      { id: 'es2', source: 'n-dec-007', target: 'n-wi-s2', impactType: 'indirect', severity: 'medium', label: 'Indirect' },
      { id: 'es3', source: 'n-wi-s1', target: 'n-team-scs', impactType: 'direct', severity: 'high' },
      { id: 'es4', source: 'n-wi-s2', target: 'n-team-seng', impactType: 'indirect', severity: 'medium' },
      { id: 'es5', source: 'n-team-scs', target: 'n-emp-s1', impactType: 'direct', severity: 'medium' },
      { id: 'es6', source: 'n-team-seng', target: 'n-emp-s2', impactType: 'indirect', severity: 'low' },
    ],
  },
  {
    decisionId: 'DEC-2026-009',
    title: 'Vendor Contract Termination — Infra',
    owner: 'Alexandra Chen',
    ownerRole: 'Head of Operations',
    status: 'reversed',
    priority: 'high',
    effectiveDate: '2026-12-01',
    description:
      'Terminate secondary colocation hosting contract ahead of annual auto-renewal.',
    reversedNote:
      'Reversed on 26 Nov 2026: Legacy disaster-recovery dependency discovered during pre-cutover audit. Impacts shown below are historical only and no longer active.',
    metrics: {
      totalStakeholders: 0,
      directImpacts: 0,
      indirectImpacts: 0,
      affectedTeams: 0,
      criticalImpacts: 0,
    },
    summary: {
      directConsequences: [
        '[Historical — Reversed] Colocation contract termination notice was withdrawn.',
      ],
      downstreamConsequences: [
        '[Historical — Reversed] 6-month extension executed for backup pipeline decoupling.',
      ],
      operationalRisks: [
        'No active operational risks from the original termination — rollback completed.',
      ],
      requiredCoordination: [
        'None active. Historical audit record preserved for compliance.',
      ],
    },
    nodes: [
      {
        id: 'n-dec-009',
        kind: 'decision',
        label: 'Vendor Contract Termination (Reversed)',
        impactType: 'direct',
        severity: 'low',
        position: { x: 40, y: 140 },
        decisionId: 'DEC-2026-009',
        owner: 'Alexandra Chen',
        decisionStatus: 'Reversed (Historical)',
        priority: 'High',
        effectiveDate: '2026-12-01',
      },
      {
        id: 'n-wi-r1',
        kind: 'work_item',
        label: 'Colocation Decommission (Halted)',
        impactType: 'direct',
        severity: 'low',
        position: { x: 350, y: 140 },
        description: 'Historical work item — halted upon decision reversal.',
        program: 'Infrastructure',
        responsibleTeam: 'Platform Engineering',
        dependencies: ['Backup Pipeline Audit'],
      },
      {
        id: 'n-team-rplat',
        kind: 'team',
        label: 'Platform Engineering',
        impactType: 'direct',
        severity: 'low',
        position: { x: 670, y: 140 },
        teamLead: 'David Park',
        affectedEmployeesCount: 0,
        impactedWorkItemsCount: 0,
      },
      {
        id: 'n-emp-r1',
        kind: 'employee',
        label: 'David Park',
        impactType: 'direct',
        severity: 'low',
        position: { x: 970, y: 140 },
        role: 'CTO',
        team: 'Platform Engineering',
        affectedResponsibilities: ['Historical: Decommission Review (Cancelled)'],
        requiredActions: ['No active actions required'],
        notificationStatus: 'Historical',
      },
    ],
    edges: [
      { id: 'er1', source: 'n-dec-009', target: 'n-wi-r1', impactType: 'direct', severity: 'low', label: 'Historical' },
      { id: 'er2', source: 'n-wi-r1', target: 'n-team-rplat', impactType: 'direct', severity: 'low' },
      { id: 'er3', source: 'n-team-rplat', target: 'n-emp-r1', impactType: 'direct', severity: 'low' },
    ],
  },
]
