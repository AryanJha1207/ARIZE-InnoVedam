import React from 'react'
import {
  ArrowUpDown,
  Eye,
  MoreHorizontal,
  Edit3,
  Send,
  CheckCircle,
  XCircle,
  RotateCcw,
  Network,
  ChevronLeft,
  ChevronRight,
  FileCog,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Dropdown } from '@/components/ui/Dropdown'
import { EmptyState } from '@/components/ui/EmptyState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import type { DecisionRecord, DecisionStatus, DecisionPriority } from '../data'
import {
  formatDate,
  canEditDraft,
  canSubmitForApproval,
  canApproveOrReject,
  canReverseDecision,
} from '../utils'

export const statusBadgeConfig: Record<DecisionStatus, { label: string; variant: BadgeVariant }> = {
  draft:            { label: 'Draft',            variant: 'default' },
  pending_approval: { label: 'Pending Approval', variant: 'violet' },
  approved:         { label: 'Approved',         variant: 'success' },
  rejected:         { label: 'Rejected',         variant: 'danger' },
  reversed:         { label: 'Reversed',         variant: 'warning' },
}

export const priorityBadgeConfig: Record<DecisionPriority, { label: string; variant: BadgeVariant }> = {
  critical: { label: 'Critical', variant: 'danger' },
  high:     { label: 'High',     variant: 'warning' },
  medium:   { label: 'Medium',   variant: 'info' },
  low:      { label: 'Low',      variant: 'default' },
}

export type DecisionSortKey = 'createdDate' | 'effectiveDate' | 'title' | 'priority'

interface DecisionsTableProps {
  decisions: DecisionRecord[]
  loading?: boolean
  sortKey: DecisionSortKey
  sortAsc: boolean
  onSort: (key: DecisionSortKey) => void
  page: number
  pageSize: number
  totalCount: number
  onPageChange: (page: number) => void
  onView: (decision: DecisionRecord) => void
  onEditDraft: (decision: DecisionRecord) => void
  onSubmitForApproval: (decision: DecisionRecord) => void
  onApprove: (decision: DecisionRecord) => void
  onReject: (decision: DecisionRecord) => void
  onReverse: (decision: DecisionRecord) => void
  onOpenImpact: (decision: DecisionRecord) => void
  onClearFilters: () => void
  onCreateDecision: () => void
}

export const DecisionsTable: React.FC<DecisionsTableProps> = ({
  decisions,
  loading = false,
  sortKey,
  onSort,
  page,
  pageSize,
  totalCount,
  onPageChange,
  onView,
  onEditDraft,
  onSubmitForApproval,
  onApprove,
  onReject,
  onReverse,
  onOpenImpact,
  onClearFilters,
  onCreateDecision,
}) => {
  if (loading) {
    return (
      <div className="space-y-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  if (decisions.length === 0) {
    return (
      <Card padding="none">
        <EmptyState
          icon={FileCog}
          title="No matching decisions found"
          description="Try adjusting your search or filter criteria, or create a new organizational decision."
          action={{
            label: totalCount === 0 ? 'Create Decision' : 'Clear all filters',
            onClick: totalCount === 0 ? onCreateDecision : onClearFilters,
          }}
        />
      </Card>
    )
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  const SortHeader: React.FC<{ k: DecisionSortKey; label: string }> = ({ k, label }) => (
    <button
      onClick={() => onSort(k)}
      className="flex items-center gap-1 text-xs font-semibold text-ws-500 hover:text-ws-800 transition-colors group"
    >
      {label}
      <ArrowUpDown
        size={11}
        className={cn(
          'text-ws-300 group-hover:text-ws-500',
          sortKey === k && 'text-brand-600'
        )}
      />
    </button>
  )

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ws-100 bg-ws-50/60">
              <th className="text-left px-3 py-3 text-xs font-semibold text-ws-500 whitespace-nowrap">
                Decision ID
              </th>
              <th className="text-left px-3 py-3 whitespace-nowrap">
                <SortHeader k="title" label="Decision Title" />
              </th>
              <th className="text-left px-3 py-3 text-xs font-semibold text-ws-500 whitespace-nowrap">
                Category
              </th>
              <th className="text-left px-3 py-3 text-xs font-semibold text-ws-500 whitespace-nowrap">
                Owner
              </th>
              <th className="text-left px-3 py-3 whitespace-nowrap">
                <SortHeader k="createdDate" label="Created" />
              </th>
              <th className="text-left px-3 py-3 whitespace-nowrap">
                <SortHeader k="effectiveDate" label="Effective" />
              </th>
              <th className="text-left px-3 py-3 whitespace-nowrap">
                <SortHeader k="priority" label="Priority" />
              </th>
              <th className="text-left px-3 py-3 text-xs font-semibold text-ws-500 whitespace-nowrap">
                Status
              </th>
              <th className="text-right px-3 py-3 text-xs font-semibold text-ws-500 whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {decisions.map((d, idx) => {
              const sc = statusBadgeConfig[d.status]
              const pc = priorityBadgeConfig[d.priority]

              const menuItems = [
                {
                  key: 'view',
                  label: 'View Details',
                  icon: <Eye size={14} />,
                  onClick: () => onView(d),
                },
                {
                  key: 'impact',
                  label: 'Open Impact Explorer',
                  icon: <Network size={14} />,
                  onClick: () => onOpenImpact(d),
                },
                ...(canEditDraft(d.status)
                  ? [
                      {
                        key: 'edit',
                        label: 'Edit Draft',
                        icon: <Edit3 size={14} />,
                        dividerBefore: true,
                        onClick: () => onEditDraft(d),
                      },
                    ]
                  : []),
                ...(canSubmitForApproval(d.status)
                  ? [
                      {
                        key: 'submit',
                        label: 'Submit for Approval',
                        icon: <Send size={14} />,
                        onClick: () => onSubmitForApproval(d),
                      },
                    ]
                  : []),
                ...(canApproveOrReject(d.status)
                  ? [
                      {
                        key: 'approve',
                        label: 'Approve Decision',
                        icon: <CheckCircle size={14} />,
                        dividerBefore: true,
                        onClick: () => onApprove(d),
                      },
                      {
                        key: 'reject',
                        label: 'Reject Decision',
                        icon: <XCircle size={14} />,
                        danger: true,
                        onClick: () => onReject(d),
                      },
                    ]
                  : []),
                ...(canReverseDecision(d.status)
                  ? [
                      {
                        key: 'reverse',
                        label: 'Reverse Decision',
                        icon: <RotateCcw size={14} />,
                        danger: true,
                        dividerBefore: true,
                        onClick: () => onReverse(d),
                      },
                    ]
                  : []),
              ]

              return (
                <tr
                  key={d.id}
                  onClick={() => onView(d)}
                  className={cn(
                    'border-b border-ws-50 hover:bg-ws-50/80 transition-colors cursor-pointer',
                    idx === decisions.length - 1 && 'border-none'
                  )}
                >
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span className="font-mono text-xs font-semibold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-md">
                      {d.id}
                    </span>
                  </td>

                  <td className="px-3 py-3 max-w-[210px]">
                    <div className="font-medium text-ws-900 truncate">{d.title}</div>
                    <div className="text-xs text-ws-400 truncate">
                      {d.affectedTeams.length} {d.affectedTeams.length === 1 ? 'team' : 'teams'} · {d.stakeholderCount} stakeholders
                    </div>
                  </td>

                  <td className="px-3 py-3 whitespace-nowrap">
                    <span className="text-xs font-medium text-ws-600 bg-ws-100 px-2 py-0.5 rounded-full">
                      {d.category}
                    </span>
                  </td>

                  <td className="px-3 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Avatar name={d.owner} size="xs" />
                      <div>
                        <div className="text-xs font-medium text-ws-800">{d.owner}</div>
                        <div className="text-[11px] text-ws-400">{d.ownerRole}</div>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3 text-xs text-ws-600 whitespace-nowrap">
                    {formatDate(d.createdDate)}
                  </td>

                  <td className="px-3 py-3 text-xs text-ws-600 whitespace-nowrap">
                    {formatDate(d.effectiveDate)}
                  </td>

                  <td className="px-3 py-3 whitespace-nowrap">
                    <Badge variant={pc.variant} size="sm">
                      {pc.label}
                    </Badge>
                  </td>

                  <td className="px-3 py-3 whitespace-nowrap">
                    <Badge variant={sc.variant} size="sm" dot>
                      {sc.label}
                    </Badge>
                  </td>

                  <td
                    className="px-3 py-3 whitespace-nowrap text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        onClick={() => onView(d)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-ws-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                        aria-label={`View ${d.title}`}
                        title="View details"
                      >
                        <Eye size={14} />
                      </button>

                      <Dropdown
                        align="right"
                        items={menuItems}
                        trigger={
                          <button
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-ws-400 hover:text-ws-700 hover:bg-ws-100 transition-colors"
                            aria-label={`More actions for ${d.title}`}
                          >
                            <MoreHorizontal size={15} />
                          </button>
                        }
                      />
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination footer */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-ws-100 bg-ws-50/40">
        <span className="text-xs text-ws-500">
          Page <strong className="text-ws-800">{page}</strong> of{' '}
          <strong className="text-ws-800">{totalPages}</strong> ({totalCount} records)
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<ChevronLeft size={13} />}
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            size="sm"
            trailingIcon={<ChevronRight size={13} />}
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    </Card>
  )
}
