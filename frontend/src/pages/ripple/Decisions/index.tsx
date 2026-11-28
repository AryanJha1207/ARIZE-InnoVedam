import React, { useState, useMemo, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useRippleToast } from '@/context/toast'
import { demoCurrentUser } from '@/data/demo'
import {
  initialDecisions,
  DECISION_OWNERS,
  type DecisionRecord,
  type DecisionStatus,
  type DecisionPriority,
} from './data'
import {
  exportDecisionsCSV,
  generateNextDecisionId,
  canEditDraft,
  canSubmitForApproval,
  canApproveOrReject,
  canReverseDecision,
} from './utils'
import { DecisionsHeader } from './components/DecisionsHeader'
import { SummaryCards } from './components/SummaryCards'
import { DecisionsFilters, type FilterState } from './components/DecisionsFilters'
import { DecisionsTable, type DecisionSortKey } from './components/DecisionsTable'
import { DecisionFormDrawer, type DecisionFormValues } from './components/DecisionFormDrawer'
import { DecisionDetailDrawer } from './components/DecisionDetailDrawer'

const PRIORITY_RANK: Record<DecisionPriority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
}

const DEFAULT_FILTERS: FilterState = {
  search: '',
  status: 'all',
  priority: 'all',
  category: 'all',
  dateRange: 'all',
}

type PendingConfirm =
  | { type: 'submit'; decision: DecisionRecord }
  | { type: 'approve'; decision: DecisionRecord }
  | { type: 'reject'; decision: DecisionRecord }
  | { type: 'reverse'; decision: DecisionRecord }

const PAGE_SIZE = 6

const Decisions: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useRippleToast()

  const [decisions, setDecisions] = useState<DecisionRecord[]>(initialDecisions)
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [sortKey, setSortKey] = useState<DecisionSortKey>('createdDate')
  const [sortAsc, setSortAsc] = useState(false)
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editingDecision, setEditingDecision] = useState<DecisionRecord | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null)

  // Open Create Decision drawer or specific Decision Detail via query params
  useEffect(() => {
    const createFlag = searchParams.get('create')
    const decisionParam = searchParams.get('decision')
    if (createFlag === '1') {
      setEditingDecision(null)
      setFormOpen(true)
      const next = new URLSearchParams(searchParams)
      next.delete('create')
      setSearchParams(next, { replace: true })
    } else if (decisionParam) {
      setDetailId(decisionParam)
      const next = new URLSearchParams(searchParams)
      next.delete('decision')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const selectedDetail = useMemo(
    () => decisions.find((d) => d.id === detailId) ?? null,
    [decisions, detailId]
  )

  // Filter + Sort
  const filteredDecisions = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    const now = Date.now()
    const dayMs = 86400000

    const filtered = decisions.filter((d) => {
      if (q) {
        const match =
          d.title.toLowerCase().includes(q) ||
          d.id.toLowerCase().includes(q) ||
          d.owner.toLowerCase().includes(q)
        if (!match) return false
      }
      if (filters.status !== 'all' && d.status !== filters.status) return false
      if (filters.priority !== 'all' && d.priority !== filters.priority) return false
      if (filters.category !== 'all' && d.category !== filters.category) return false
      if (filters.dateRange !== 'all') {
        const days = filters.dateRange === '7d' ? 7 : filters.dateRange === '14d' ? 14 : 30
        const createdTime = new Date(d.createdDate).getTime()
        if (now - createdTime > days * dayMs) return false
      }
      return true
    })

    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortKey === 'title') cmp = a.title.localeCompare(b.title)
      else if (sortKey === 'priority')
        cmp = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      else if (sortKey === 'effectiveDate')
        cmp = a.effectiveDate.localeCompare(b.effectiveDate)
      else cmp = a.createdDate.localeCompare(b.createdDate)

      return sortAsc ? cmp : -cmp
    })
  }, [decisions, filters, sortKey, sortAsc])

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1)
  }, [filters])

  const pagedDecisions = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredDecisions.slice(start, start + PAGE_SIZE)
  }, [filteredDecisions, page])

  const handleSort = (key: DecisionSortKey) => {
    if (key === sortKey) setSortAsc((v) => !v)
    else {
      setSortKey(key)
      setSortAsc(false)
    }
  }

  const handleOpenCreate = () => {
    setEditingDecision(null)
    setFormOpen(true)
  }

  const handleOpenEditDraft = (d: DecisionRecord) => {
    if (!canEditDraft(d.status)) {
      toast.warning('Cannot edit', 'Only draft decisions can be edited.')
      return
    }
    setEditingDecision(d)
    setFormOpen(true)
  }

  const saveFormRecord = (values: DecisionFormValues, targetStatus: 'draft' | 'pending_approval') => {
    const ownerObj = DECISION_OWNERS.find((o) => o.name === values.owner)
    const ownerRole = ownerObj?.role ?? 'Decision Owner'
    const now = new Date()
    const nowIso = now.toISOString()
    const todayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const estimatedStakeholders = Math.max(12, values.affectedTeams.length * 18)

    if (editingDecision) {
      setDecisions((prev) =>
        prev.map((d) => {
          if (d.id !== editingDecision.id) return d
          const nextTimeline = [
            ...d.timeline,
            {
              id: `tl-${Date.now()}`,
              action:
                targetStatus === 'pending_approval'
                  ? 'Draft updated & submitted for approval'
                  : 'Draft updated',
              actor: demoCurrentUser.name,
              actorRole: demoCurrentUser.role,
              timestamp: nowIso,
              statusAfter: targetStatus,
            },
          ]
          return {
            ...d,
            ...values,
            ownerRole,
            status: targetStatus,
            stakeholderCount: estimatedStakeholders,
            timeline: nextTimeline,
          }
        })
      )
      toast.success(
        targetStatus === 'pending_approval' ? 'Submitted for approval' : 'Draft updated',
        `${editingDecision.id} · ${values.title}`
      )
    } else {
      const newId = generateNextDecisionId(decisions)
      const newRecord: DecisionRecord = {
        id: newId,
        ...values,
        ownerRole,
        createdDate: todayDate,
        status: targetStatus,
        stakeholderCount: estimatedStakeholders,
        timeline: [
          {
            id: `tl-${Date.now()}`,
            action:
              targetStatus === 'pending_approval'
                ? 'Decision created & submitted for approval'
                : 'Decision created as draft',
            actor: demoCurrentUser.name,
            actorRole: demoCurrentUser.role,
            timestamp: nowIso,
            statusAfter: targetStatus,
          },
        ],
      }
      setDecisions((prev) => [newRecord, ...prev])
      toast.success(
        targetStatus === 'pending_approval' ? 'Submitted for approval' : 'Draft created',
        `${newId} · ${values.title}`
      )
    }

    setFormOpen(false)
    setEditingDecision(null)
  }

  const transitionDecisionStatus = (
    decision: DecisionRecord,
    nextStatus: DecisionStatus,
    actionLabel: string,
    note?: string
  ) => {
    const nowIso = new Date().toISOString()
    setDecisions((prev) =>
      prev.map((d) => {
        if (d.id !== decision.id) return d
        return {
          ...d,
          status: nextStatus,
          timeline: [
            ...d.timeline,
            {
              id: `tl-${Date.now()}`,
              action: actionLabel,
              actor: demoCurrentUser.name,
              actorRole: demoCurrentUser.role,
              timestamp: nowIso,
              note,
              statusAfter: nextStatus,
            },
          ],
        }
      })
    )
  }

  const requestConfirm = (type: PendingConfirm['type'], decision: DecisionRecord) => {
    if (type === 'submit' && !canSubmitForApproval(decision.status)) return
    if ((type === 'approve' || type === 'reject') && !canApproveOrReject(decision.status)) return
    if (type === 'reverse' && !canReverseDecision(decision.status)) return
    setConfirmState({ type, decision })
  }

  const handleConfirmAction = () => {
    if (!confirmState) return
    const { type, decision } = confirmState

    if (type === 'submit') {
      transitionDecisionStatus(decision, 'pending_approval', 'Submitted for approval')
      toast.info('Submitted for approval', `${decision.id} is now pending executive review.`)
    } else if (type === 'approve') {
      transitionDecisionStatus(
        decision,
        'approved',
        'Approved for organisational rollout',
        'Downstream notifications and stakeholder tasks activated (demo).'
      )
      toast.success('Decision approved', `${decision.id} is now active.`)
    } else if (type === 'reject') {
      transitionDecisionStatus(
        decision,
        'rejected',
        'Decision rejected',
        'Returned without propagation.'
      )
      toast.warning('Decision rejected', `${decision.id} has been marked as rejected.`)
    } else if (type === 'reverse') {
      transitionDecisionStatus(
        decision,
        'reversed',
        'Approved decision reversed',
        'Rollback initiated and affected teams notified (demo).'
      )
      toast.error('Decision reversed', `${decision.id} has been reversed.`)
    }

    setConfirmState(null)
  }

  const handleExport = () => {
    exportDecisionsCSV(filteredDecisions)
    toast.success(
      'Decisions exported',
      `Exported ${filteredDecisions.length} records to ripple_decisions_export.csv.`
    )
  }

  const handleOpenImpact = (d: DecisionRecord) => {
    navigate(`/impact-explorer?decision=${encodeURIComponent(d.id)}`)
  }

  const confirmConfig = useMemo(() => {
    if (!confirmState) return null
    const { type, decision } = confirmState
    if (type === 'submit') {
      return {
        title: 'Submit for Approval?',
        message: `Submit "${decision.title}" (${decision.id}) for executive review? Once submitted, draft editing is locked.`,
        confirmLabel: 'Submit for Approval',
        danger: false,
      }
    }
    if (type === 'approve') {
      return {
        title: 'Approve Decision?',
        message: `Approve "${decision.title}" (${decision.id})? This marks the decision as active across ${decision.affectedTeams.length} affected ${decision.affectedTeams.length === 1 ? 'team' : 'teams'}.`,
        confirmLabel: 'Approve Decision',
        danger: false,
      }
    }
    if (type === 'reject') {
      return {
        title: 'Reject Decision?',
        message: `Reject "${decision.title}" (${decision.id})? The decision will be marked as rejected and will not take effect.`,
        confirmLabel: 'Reject Decision',
        danger: true,
      }
    }
    return {
      title: 'Reverse Approved Decision?',
      message: `Are you sure you want to reverse "${decision.title}" (${decision.id})? This will mark the decision as reversed and trigger simulated rollback notifications.`,
      confirmLabel: 'Reverse Decision',
      danger: true,
    }
  }, [confirmState])

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6">
      <DecisionsHeader
        onCreateDecision={handleOpenCreate}
        onExport={handleExport}
        exportDisabled={filteredDecisions.length === 0}
      />

      <SummaryCards
        decisions={decisions}
        activeStatusFilter={filters.status}
        onSelectStatus={(status) => setFilters((f) => ({ ...f, status }))}
      />

      <DecisionsFilters
        filters={filters}
        onChange={setFilters}
        onClear={() => setFilters(DEFAULT_FILTERS)}
        totalFiltered={filteredDecisions.length}
        totalCount={decisions.length}
      />

      <DecisionsTable
        decisions={pagedDecisions}
        sortKey={sortKey}
        sortAsc={sortAsc}
        onSort={handleSort}
        page={page}
        pageSize={PAGE_SIZE}
        totalCount={filteredDecisions.length}
        onPageChange={setPage}
        onView={(d) => setDetailId(d.id)}
        onEditDraft={handleOpenEditDraft}
        onSubmitForApproval={(d) => requestConfirm('submit', d)}
        onApprove={(d) => requestConfirm('approve', d)}
        onReject={(d) => requestConfirm('reject', d)}
        onReverse={(d) => requestConfirm('reverse', d)}
        onOpenImpact={handleOpenImpact}
        onClearFilters={() => setFilters(DEFAULT_FILTERS)}
        onCreateDecision={handleOpenCreate}
      />

      <DecisionFormDrawer
        open={formOpen}
        editingDecision={editingDecision}
        onClose={() => {
          setFormOpen(false)
          setEditingDecision(null)
        }}
        onSaveDraft={(vals) => saveFormRecord(vals, 'draft')}
        onSubmitForApproval={(vals) => saveFormRecord(vals, 'pending_approval')}
      />

      <DecisionDetailDrawer
        decision={selectedDetail}
        onClose={() => setDetailId(null)}
        onEditDraft={handleOpenEditDraft}
        onSubmitForApproval={(d) => requestConfirm('submit', d)}
        onApprove={(d) => requestConfirm('approve', d)}
        onReject={(d) => requestConfirm('reject', d)}
        onReverse={(d) => requestConfirm('reverse', d)}
        onOpenImpact={handleOpenImpact}
      />

      {confirmState && confirmConfig && (
        <ConfirmDialog
          open={true}
          onClose={() => setConfirmState(null)}
          onConfirm={handleConfirmAction}
          title={confirmConfig.title}
          message={confirmConfig.message}
          confirmLabel={confirmConfig.confirmLabel}
          danger={confirmConfig.danger}
        />
      )}
    </div>
  )
}

export default Decisions
