import React from 'react'
import {
  Network,
  Edit3,
  Send,
  CheckCircle,
  XCircle,
  RotateCcw,
  Lock,
  Calendar,
  Users,
  AlertTriangle,
} from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Badge } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import type { DecisionRecord } from '../data'
import { statusBadgeConfig, priorityBadgeConfig } from './DecisionsTable'
import {
  formatDate,
  formatDateTime,
  canEditDraft,
  canSubmitForApproval,
  canApproveOrReject,
  canReverseDecision,
} from '../utils'

interface DecisionDetailDrawerProps {
  decision: DecisionRecord | null
  onClose: () => void
  onEditDraft: (d: DecisionRecord) => void
  onSubmitForApproval: (d: DecisionRecord) => void
  onApprove: (d: DecisionRecord) => void
  onReject: (d: DecisionRecord) => void
  onReverse: (d: DecisionRecord) => void
  onOpenImpact: (d: DecisionRecord) => void
}

export const DecisionDetailDrawer: React.FC<DecisionDetailDrawerProps> = ({
  decision,
  onClose,
  onEditDraft,
  onSubmitForApproval,
  onApprove,
  onReject,
  onReverse,
  onOpenImpact,
}) => {
  if (!decision) return null

  const sc = statusBadgeConfig[decision.status]
  const pc = priorityBadgeConfig[decision.priority]

  return (
    <Drawer
      open={true}
      onClose={onClose}
      title={decision.title}
      subtitle={`${decision.id} · ${decision.category}`}
      width="max-w-xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Network size={14} />}
            onClick={() => onOpenImpact(decision)}
          >
            Open Impact Explorer
          </Button>

          <div className="flex items-center gap-2 flex-wrap">
            {canEditDraft(decision.status) && (
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Edit3 size={13} />}
                onClick={() => onEditDraft(decision)}
              >
                Edit Draft
              </Button>
            )}
            {canSubmitForApproval(decision.status) && (
              <Button
                variant="primary"
                size="sm"
                leadingIcon={<Send size={13} />}
                onClick={() => onSubmitForApproval(decision)}
              >
                Submit for Approval
              </Button>
            )}
            {canApproveOrReject(decision.status) && (
              <>
                <Button
                  variant="danger"
                  size="sm"
                  leadingIcon={<XCircle size={13} />}
                  onClick={() => onReject(decision)}
                >
                  Reject
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leadingIcon={<CheckCircle size={13} />}
                  onClick={() => onApprove(decision)}
                >
                  Approve
                </Button>
              </>
            )}
            {canReverseDecision(decision.status) && (
              <Button
                variant="danger"
                size="sm"
                leadingIcon={<RotateCcw size={13} />}
                onClick={() => onReverse(decision)}
              >
                Reverse Decision
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Status & Metadata Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={sc.variant} dot>
            {sc.label}
          </Badge>
          <Badge variant={pc.variant}>{pc.label} Priority</Badge>
          <Badge variant="default">
            <Lock size={11} />
            {decision.confidentiality}
          </Badge>
        </div>

        {/* Status state banner */}
        {decision.status === 'draft' && (
          <div className="rounded-lg bg-ws-50 border border-ws-200 px-3.5 py-2.5 text-xs text-ws-600">
            <strong>Draft status:</strong> This decision is not yet active and has not been propagated to stakeholders.
          </div>
        )}
        {decision.status === 'reversed' && (
          <div className="rounded-lg bg-warning-50 border border-warning-100 px-3.5 py-2.5 text-xs text-warning-700 flex items-start gap-2">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>
              <strong>Decision Reversed:</strong> Downstream actions have been halted and stakeholders notified of rollback.
            </span>
          </div>
        )}

        {/* Description */}
        <div>
          <h4 className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1.5">
            Description
          </h4>
          <p className="text-sm text-ws-700 leading-relaxed">{decision.description}</p>
        </div>

        {/* Owner & Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3.5 rounded-xl bg-ws-50 border border-ws-100">
          <div>
            <div className="text-[11px] font-semibold text-ws-400 uppercase tracking-wider mb-1.5">
              Owner
            </div>
            <div className="flex items-center gap-2">
              <Avatar name={decision.owner} size="sm" />
              <div>
                <div className="text-xs font-semibold text-ws-800">{decision.owner}</div>
                <div className="text-[11px] text-ws-500">{decision.ownerRole}</div>
              </div>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-ws-400 uppercase tracking-wider mb-1.5">
              Created Date
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-ws-700">
              <Calendar size={13} className="text-ws-400" />
              {formatDate(decision.createdDate)}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-ws-400 uppercase tracking-wider mb-1.5">
              Effective Date
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-ws-700">
              <Calendar size={13} className="text-brand-500" />
              {formatDate(decision.effectiveDate)}
            </div>
          </div>
        </div>

        {/* Reason & Justification */}
        <div className="grid grid-cols-1 gap-4">
          <div>
            <h4 className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1">
              Reason for Decision
            </h4>
            <p className="text-sm text-ws-700 leading-relaxed">{decision.reason}</p>
          </div>
          <div>
            <h4 className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1">
              Business Justification
            </h4>
            <p className="text-sm text-ws-700 leading-relaxed">{decision.businessJustification}</p>
          </div>
        </div>

        {/* Affected Teams & Consequences */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-ws-400 uppercase tracking-wider">
              Affected Teams
            </h4>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-ws-600">
              <Users size={13} className="text-ws-400" />
              {decision.stakeholderCount} stakeholders
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {decision.affectedTeams.map((team) => (
              <span
                key={team}
                className="text-xs font-medium px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-100"
              >
                {team}
              </span>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1.5">
            Expected Consequences & Operational Changes
          </h4>
          <div className="rounded-lg bg-ws-50 border border-ws-200 p-3 text-sm text-ws-700 leading-relaxed">
            {decision.expectedOperationalChanges || 'No operational changes specified.'}
          </div>
        </div>

        {/* Decision Timeline */}
        <div>
          <h4 className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-3">
            Decision Timeline
          </h4>
          <div className="space-y-3 border-l-2 border-ws-200 ml-2 pl-4">
            {decision.timeline.map((ev) => (
              <div key={ev.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-brand-500 ring-4 ring-white" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ws-800">{ev.action}</span>
                  <span className="text-[11px] text-ws-400 whitespace-nowrap">
                    {formatDateTime(ev.timestamp)}
                  </span>
                </div>
                <div className="text-xs text-ws-500 mt-0.5">
                  {ev.actor} · {ev.actorRole}
                </div>
                {ev.note && (
                  <p className="text-xs text-ws-600 mt-1 bg-ws-50 rounded-md px-2.5 py-1.5 border border-ws-100">
                    {ev.note}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Drawer>
  )
}
