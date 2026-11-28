import React, { useState } from 'react'
import {
  FilePlus, CheckCircle, BellRing, ThumbsUp,
  RotateCcw, PenLine, AlertOctagon, ChevronDown,
} from 'lucide-react'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Avatar } from '@/components/ui/Avatar'
import { cn } from '@/lib/cn'
import type { ActivityItem, ActivityEvent } from '../data'
import { relativeTime } from '../utils'

const eventConfig: Record<ActivityEvent, {
  Icon: React.FC<{ size?: number; className?: string }>
  bg: string
  iconColor: string
  verb: string
}> = {
  created:      { Icon: FilePlus,      bg: 'bg-brand-50',   iconColor: 'text-brand-600',   verb: 'Created' },
  approved:     { Icon: CheckCircle,   bg: 'bg-success-50', iconColor: 'text-success-600', verb: 'Approved' },
  notified:     { Icon: BellRing,      bg: 'bg-violet-50',  iconColor: 'text-violet-600',  verb: 'Notified' },
  acknowledged: { Icon: ThumbsUp,      bg: 'bg-info-50',    iconColor: 'text-info-600',    verb: 'Acknowledged' },
  reversed:     { Icon: RotateCcw,     bg: 'bg-danger-50',  iconColor: 'text-danger-600',  verb: 'Reversed' },
  updated:      { Icon: PenLine,       bg: 'bg-warning-50', iconColor: 'text-warning-600', verb: 'Updated' },
  escalated:    { Icon: AlertOctagon,  bg: 'bg-danger-50',  iconColor: 'text-danger-600',  verb: 'Escalated' },
}

const INITIAL_SHOW = 6

interface ActivityFeedProps { data: ActivityItem[] }

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ data }) => {
  const [showAll, setShowAll] = useState(false)
  const visible = showAll ? data : data.slice(0, INITIAL_SHOW)

  return (
    <Card padding="none">
      <CardHeader className="px-5 pt-5 pb-4">
        <CardTitle>Recent Activity</CardTitle>
        <span className="text-xs text-ws-400">{data.length} events</span>
      </CardHeader>

      <div className="relative px-5 pb-4">
        {/* Timeline line */}
        <div className="absolute left-[2.6rem] top-0 bottom-0 w-px bg-ws-100" aria-hidden />

        <div className="space-y-0">
          {visible.map((item, idx) => {
            const cfg = eventConfig[item.event]
            const isLast = idx === visible.length - 1
            return (
              <div key={item.id} className={cn('flex gap-3 relative', !isLast && 'pb-4')}>
                {/* Icon node */}
                <div className={cn('w-7 h-7 rounded-full flex items-center justify-center shrink-0 z-10 mt-0.5', cfg.bg)}>
                  <cfg.Icon size={13} className={cfg.iconColor} />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 flex-wrap">
                      {item.actor !== 'System' && (
                        <Avatar name={item.actor} size="xs" className="mt-0.5" />
                      )}
                      <p className="text-sm text-ws-700 leading-snug">
                        <span className="font-semibold text-ws-900">
                          {item.actor === 'System' ? 'RIPPLE' : item.actor}
                        </span>{' '}
                        {item.description}{' '}
                        {item.decisionTitle && (
                          <span className="font-medium text-brand-600 cursor-pointer hover:underline">
                            {item.decisionTitle}
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="text-xs text-ws-400 whitespace-nowrap shrink-0 mt-0.5">
                      {relativeTime(item.timestamp)}
                    </span>
                  </div>
                  <div className="text-xs text-ws-400 mt-0.5">{item.actorRole}</div>
                </div>
              </div>
            )
          })}
        </div>

        {data.length > INITIAL_SHOW && (
          <button
            onClick={() => setShowAll(v => !v)}
            className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 mt-3 ml-10 transition-colors"
          >
            {showAll ? 'Show less' : `Show ${data.length - INITIAL_SHOW} more`}
            <ChevronDown size={12} className={cn('transition-transform', showAll && 'rotate-180')} />
          </button>
        )}
      </div>
    </Card>
  )
}
