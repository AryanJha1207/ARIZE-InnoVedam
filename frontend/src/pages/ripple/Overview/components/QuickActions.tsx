import React from 'react'
import { Plus, Network, Bell, ListChecks, ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useLayout } from '@/context/layout'
import { cn } from '@/lib/cn'

interface QuickAction {
  icon: React.FC<{ size?: number; className?: string }>
  label: string
  description: string
  accent: string
  iconBg: string
  onClick: () => void
}

export const QuickActions: React.FC = () => {
  const navigate = useNavigate()
  const { setNotificationPanelOpen } = useLayout()

  const actions: QuickAction[] = [
    {
      icon: Plus,
      label: 'Create Decision',
      description: 'Start a new business decision',
      accent: 'hover:border-brand-300 hover:bg-brand-50/40',
      iconBg: 'bg-brand-100 text-brand-600',
      onClick: () => navigate('/decisions?create=1'),
    },
    {
      icon: Network,
      label: 'Explore Impacts',
      description: 'Visualise downstream ripple effects',
      accent: 'hover:border-violet-300 hover:bg-violet-50/40',
      iconBg: 'bg-violet-100 text-violet-600',
      onClick: () => navigate('/impact-explorer'),
    },
    {
      icon: Bell,
      label: 'View Notifications',
      description: 'See all pending alerts',
      accent: 'hover:border-warning-300 hover:bg-warning-50/40',
      iconBg: 'bg-warning-100 text-warning-600',
      onClick: () => setNotificationPanelOpen(true),
    },
    {
      icon: ListChecks,
      label: 'My Tasks',
      description: 'Review your pending tasks',
      accent: 'hover:border-success-300 hover:bg-success-50/40',
      iconBg: 'bg-success-100 text-success-600',
      onClick: () => navigate('/my-tasks'),
    },
  ]

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {actions.map(action => (
        <button
          key={action.label}
          onClick={action.onClick}
          className={cn(
            'group text-left p-4 rounded-xl border border-ws-200 bg-white',
            'hover:shadow-md transition-all duration-150 cursor-pointer',
            action.accent
          )}
        >
          <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center mb-3', action.iconBg)}>
            <action.icon size={17} />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-ws-800">{action.label}</div>
              <div className="text-xs text-ws-400 mt-0.5">{action.description}</div>
            </div>
            <ArrowRight size={14} className="text-ws-300 group-hover:text-ws-500 group-hover:translate-x-0.5 transition-all" />
          </div>
        </button>
      ))}
    </div>
  )
}
