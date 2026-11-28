import React from 'react'
import { Download, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface DecisionsHeaderProps {
  onCreateDecision: () => void
  onExport: () => void
  exportDisabled?: boolean
}

export const DecisionsHeader: React.FC<DecisionsHeaderProps> = ({
  onCreateDecision,
  onExport,
  exportDisabled = false,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl font-semibold text-ws-900 tracking-tight">Decisions</h1>
      <p className="text-sm text-ws-500 mt-1 max-w-2xl">
        Create, manage and track organizational decisions and their downstream consequences.
      </p>
    </div>

    <div className="flex items-center gap-2 shrink-0">
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={<Download size={14} />}
        onClick={onExport}
        disabled={exportDisabled}
      >
        Export
      </Button>
      <Button
        variant="primary"
        size="sm"
        leadingIcon={<Plus size={14} />}
        onClick={onCreateDecision}
      >
        Create Decision
      </Button>
    </div>
  </div>
)
