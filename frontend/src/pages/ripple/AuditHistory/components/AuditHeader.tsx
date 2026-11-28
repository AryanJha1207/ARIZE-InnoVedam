import React from 'react'
import { Download, Calendar, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui'
import type { AuditEventRecord } from '../data'
import { exportAuditCSV } from '../utils'

export type DateRangeOption = 'all' | 'last_7d' | 'last_14d' | 'jan_2026_late' | 'jan_2026_early'

interface Props {
  dateRange: DateRangeOption
  onDateRangeChange: (range: DateRangeOption) => void
  filteredEvents: AuditEventRecord[]
  onExportToast: () => void
}

export const AuditHeader: React.FC<Props> = ({
  dateRange,
  onDateRangeChange,
  filteredEvents,
  onExportToast,
}) => {
  const handleExport = () => {
    exportAuditCSV(filteredEvents)
    onExportToast()
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold text-ws-900 tracking-tight">Audit History</h1>
        <p className="mt-0.5 text-sm text-ws-500">
          Maintain a transparent record of organizational decisions, actions, changes and accountability.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 mt-2 sm:mt-0">
        {/* Date Range Selector */}
        <div className="relative">
          <Calendar className="pointer-events-none absolute left-3 top-2.5 w-3.5 h-3.5 text-ws-400" />
          <select
            aria-label="Date range"
            value={dateRange}
            onChange={(e) => onDateRangeChange(e.target.value as DateRangeOption)}
            className="appearance-none h-9 pl-8 pr-8 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 cursor-pointer shadow-2xs"
          >
            <option value="all">Date Range: All Time</option>
            <option value="last_7d">Jan 16 – Jan 22, 2026</option>
            <option value="last_14d">Jan 09 – Jan 22, 2026</option>
            <option value="jan_2026_late">Late Jan 2026 (Jan 15+)</option>
            <option value="jan_2026_early">Early Jan 2026 (Jan 01–14)</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 w-3.5 h-3.5 text-ws-400" />
        </div>

        {/* Export Audit Report */}
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Download className="w-3.5 h-3.5" />}
          onClick={handleExport}
        >
          Export Audit Report ({filteredEvents.length})
        </Button>
      </div>
    </div>
  )
}
