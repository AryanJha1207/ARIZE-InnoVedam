import {
  FileText,

  CheckCircle,
  PauseCircle,
  Network,
  Bell,
  CheckCheck,
  RefreshCw,
  RotateCcw,
  AlertTriangle,
  HelpCircle,
  ShieldCheck,
  Activity,
  type LucideIcon,
} from 'lucide-react'

export type EventCategory = 'lifecycle' | 'impact_notification' | 'acknowledgement' | 'reversal' | 'other'

export interface EventConfig {
  label: string
  icon: LucideIcon
  category: EventCategory
  nodeBg: string
  nodeBorder: string
  nodeIconColor: string
}

export const EVENT_CONFIGS: Record<string, EventConfig> = {
  // Decision lifecycle (Ink)
  decision_received: {
    label: 'Decision received',
    icon: FileText,
    category: 'lifecycle',
    nodeBg: 'bg-surface',
    nodeBorder: 'border-ink',
    nodeIconColor: 'text-ink',
  },
  interpretation_validated: {
    label: 'Interpretation validated',
    icon: ShieldCheck,
    category: 'lifecycle',
    nodeBg: 'bg-surface',
    nodeBorder: 'border-ink',
    nodeIconColor: 'text-ink',
  },
  held_no_action: {
    label: 'Held: no action (Draft)',
    icon: PauseCircle,
    category: 'lifecycle',
    nodeBg: 'bg-slate-100',
    nodeBorder: 'border-slate-400',
    nodeIconColor: 'text-slate-600',
  },
  approved: {
    label: 'Decision approved',
    icon: CheckCircle,
    category: 'lifecycle',
    nodeBg: 'bg-surface',
    nodeBorder: 'border-[#15653A]',
    nodeIconColor: 'text-[#15653A]',
  },

  // Impact / notification (Cobalt Accent)
  impact_computed: {
    label: 'Impact computed',
    icon: Network,
    category: 'impact_notification',
    nodeBg: 'bg-[#EEF2FF]',
    nodeBorder: 'border-accent',
    nodeIconColor: 'text-accent',
  },
  notification_created: {
    label: 'Notification created',
    icon: Bell,
    category: 'impact_notification',
    nodeBg: 'bg-[#EEF2FF]',
    nodeBorder: 'border-accent',
    nodeIconColor: 'text-accent',
  },

  // Acknowledgement / status (Green / Blue)
  acknowledged: {
    label: 'Action acknowledged',
    icon: CheckCheck,
    category: 'acknowledgement',
    nodeBg: 'bg-[#EAF7EE]',
    nodeBorder: 'border-[#1A7F4B]',
    nodeIconColor: 'text-[#15653A]',
  },
  status_changed: {
    label: 'Status changed',
    icon: Activity,
    category: 'acknowledgement',
    nodeBg: 'bg-[#EFF6FF]',
    nodeBorder: 'border-[#2563EB]',
    nodeIconColor: 'text-[#1E40AF]',
  },

  // Reversal / Reconcile (Orange / Amber / Rose)
  action_reconciled: {
    label: 'Action reconciled',
    icon: RefreshCw,
    category: 'reversal',
    nodeBg: 'bg-[#FFEDD5]',
    nodeBorder: 'border-[#EA580C]',
    nodeIconColor: 'text-[#EA580C]',
  },
  reversal_needs_review: {
    label: 'Reversal needs review',
    icon: AlertTriangle,
    category: 'reversal',
    nodeBg: 'bg-[#FEF2F2]',
    nodeBorder: 'border-[#DC2626]',
    nodeIconColor: 'text-[#DC2626]',
  },
  resolved: {
    label: 'Review resolved',
    icon: RotateCcw,
    category: 'reversal',
    nodeBg: 'bg-[#FFEDD5]',
    nodeBorder: 'border-[#EA580C]',
    nodeIconColor: 'text-[#EA580C]',
  },
}

export function getEventConfig(event: string): EventConfig {
  return (
    EVENT_CONFIGS[event] || {
      label: event.replace(/_/g, ' '),
      icon: HelpCircle,
      category: 'other',
      nodeBg: 'bg-canvas',
      nodeBorder: 'border-border',
      nodeIconColor: 'text-ink-muted',
    }
  )
}

export const ALL_EVENT_TYPES = Object.keys(EVENT_CONFIGS)
