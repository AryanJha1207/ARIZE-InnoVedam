import React from 'react'
import { RefreshCw, Download, Plus, ChevronDown } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useRippleToast } from '@/context/toast'
import { dateRangeOptions, type DateRangeKey } from '../data'
import { cn } from '@/lib/cn'
import { exportDashboardCSV } from '../utils'

interface DashboardHeaderProps {
  dateRange: DateRangeKey
  onDateRangeChange: (v: DateRangeKey) => void
  onRefresh: () => void
  refreshing: boolean
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  dateRange,
  onDateRangeChange,
  onRefresh,
  refreshing,
}) => {
  const navigate = useNavigate()
  const toast = useRippleToast()
  const [rangeOpen, setRangeOpen] = React.useState(false)
  const rangeRef = React.useRef<HTMLDivElement>(null)
  const selectedLabel = dateRangeOptions.find(o => o.value === dateRange)?.label ?? 'Last 30 days'

  React.useEffect(() => {
    if (!rangeOpen) return
    const handler = (e: MouseEvent) => {
      if (rangeRef.current && !rangeRef.current.contains(e.target as Node)) setRangeOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [rangeOpen])

  const handleExport = () => {
    exportDashboardCSV()
    toast.success('Report exported', 'dashboard_report.csv has been downloaded.')
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-0 justify-between mb-6">
      <div>
        <h1 className="text-2xl font-semibold text-ws-900 tracking-tight">Executive Overview</h1>
        <p className="text-sm text-ws-500 mt-1 max-w-xl">
          Real-time command centre for understanding organisational decisions and their downstream impact.
        </p>
        <p className="text-xs text-ws-400 mt-1 font-medium">
          ⚠ Demonstration data — not actual hackathon dataset results
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        {/* Date range */}
        <div ref={rangeRef} className="relative">
          <button
            onClick={() => setRangeOpen(v => !v)}
            className="flex items-center gap-2 h-8 px-3 rounded-lg border border-ws-200 bg-white text-sm text-ws-700 hover:border-ws-300 transition-colors font-medium"
          >
            {selectedLabel}
            <ChevronDown size={13} className={cn('text-ws-400 transition-transform', rangeOpen && 'rotate-180')} />
          </button>
          {rangeOpen && (
            <div className="absolute right-0 top-full mt-1.5 z-30 bg-white border border-ws-200 rounded-xl shadow-lg py-1 min-w-[150px] rp-fade-in">
              {dateRangeOptions.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => { onDateRangeChange(opt.value); setRangeOpen(false) }}
                  className={cn(
                    'w-full text-left px-3 py-1.5 text-sm transition-colors',
                    opt.value === dateRange ? 'text-brand-600 font-semibold bg-brand-50' : 'text-ws-700 hover:bg-ws-50'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Refresh */}
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />}
          onClick={onRefresh}
          disabled={refreshing}
        >
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </Button>

        {/* Export */}
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Download size={13} />}
          onClick={handleExport}
        >
          Export
        </Button>

        {/* Create Decision */}
        <Button
          variant="primary"
          size="sm"
          leadingIcon={<Plus size={13} />}
          onClick={() => navigate('/decisions?create=1')}
        >
          Create Decision
        </Button>
      </div>
    </div>
  )
}
