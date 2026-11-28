import React from 'react'
import { RotateCcw, Eye, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import type { DecisionImpactScenario } from '../data'

interface ExplorerHeaderProps {
  scenarios: DecisionImpactScenario[]
  selectedScenario: DecisionImpactScenario
  onSelectDecision: (decisionId: string) => void
  onOpenOverview: () => void
  onResetGraph: () => void
}

export const ExplorerHeader: React.FC<ExplorerHeaderProps> = ({
  scenarios,
  selectedScenario,
  onSelectDecision,
  onOpenOverview,
  onResetGraph,
}) => {
  const approvedScenarios = scenarios.filter((s) => s.status === 'approved')
  const isReversed = selectedScenario.status === 'reversed'

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-semibold text-ws-900 tracking-tight">
              Impact Explorer
            </h1>
            {isReversed ? (
              <Badge variant="warning" size="sm" dot>
                Historical (Reversed)
              </Badge>
            ) : (
              <Badge variant="success" size="sm" dot>
                Approved · Active
              </Badge>
            )}
          </div>
          <p className="text-sm text-ws-500 mt-1 max-w-2xl">
            Explore how decisions ripple across teams, people and operational responsibilities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Decision Selector — only approved decisions as active scenarios */}
          <select
            aria-label="Select approved decision"
            value={selectedScenario.decisionId}
            onChange={(e) => onSelectDecision(e.target.value)}
            className="h-8 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 hover:border-ws-300 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 max-w-[300px]"
          >
            <optgroup label="Approved Decisions (Active Scenarios)">
              {approvedScenarios.map((s) => (
                <option key={s.decisionId} value={s.decisionId}>
                  {s.decisionId} — {s.title}
                </option>
              ))}
            </optgroup>
            {isReversed && (
              <optgroup label="Historical (Reversed)">
                <option value={selectedScenario.decisionId}>
                  {selectedScenario.decisionId} — {selectedScenario.title} (Reversed)
                </option>
              </optgroup>
            )}
          </select>

          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Eye size={13} />}
            onClick={onOpenOverview}
          >
            Impact Overview
          </Button>

          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<RotateCcw size={13} />}
            onClick={onResetGraph}
          >
            Reset Graph
          </Button>
        </div>
      </div>

      {/* Reversed decision warning banner */}
      {isReversed && (
        <div className="rounded-xl bg-warning-50 border border-warning-200 px-4 py-3 flex items-start gap-3">
          <AlertTriangle size={16} className="text-warning-600 shrink-0 mt-0.5" />
          <div className="text-xs text-warning-800 leading-relaxed">
            <strong className="font-semibold">Historical Scenario (Decision Reversed):</strong>{' '}
            {selectedScenario.reversedNote ??
              'This decision has been reversed. Its previous impacts are shown for historical reference only and are not active.'}
          </div>
        </div>
      )}
    </div>
  )
}
