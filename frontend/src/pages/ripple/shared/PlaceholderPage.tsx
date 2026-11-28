import React from 'react'
import type { LucideIcon } from 'lucide-react'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useRippleToast } from '@/context/toast'
import { cn } from '@/lib/cn'

interface Feature {
  icon: LucideIcon
  title: string
  description: string
}

interface PlaceholderPageProps {
  icon: LucideIcon
  title: string
  description: string
  features?: Feature[]
  accentColor?: 'brand' | 'violet'
}

export const PlaceholderPage: React.FC<PlaceholderPageProps> = ({
  icon: PageIcon,
  title,
  description,
  features = [],
  accentColor = 'brand',
}) => {
  const toast = useRippleToast()

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
      {/* Page header */}
      <div className="flex items-start gap-4">
        <div
          className={cn(
            'w-12 h-12 rounded-2xl flex items-center justify-center shrink-0',
            accentColor === 'violet' ? 'bg-violet-100' : 'bg-brand-100'
          )}
        >
          <PageIcon
            size={22}
            className={accentColor === 'violet' ? 'text-violet-600' : 'text-brand-600'}
          />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-ws-900 tracking-tight">{title}</h1>
          <p className="text-sm text-ws-500 mt-1 max-w-2xl leading-relaxed">{description}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Sparkles size={13} />}
          onClick={() =>
            toast.success(`${title} demo`, 'Toast notifications are working correctly.')
          }
        >
          Demo toast
        </Button>
      </div>

      {/* Under construction notice */}
      <Card variant="muted" padding="md">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-warning-500 animate-pulse" />
          <p className="text-sm text-ws-600">
            <span className="font-semibold text-ws-800">In development —</span> this page will be built in an upcoming stage. The global layout, navigation, and design system are fully functional.
          </p>
        </div>
      </Card>

      {/* Feature highlights */}
      {features.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-ws-400 uppercase tracking-widest mb-4">
            What this module will include
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f) => (
              <Card key={f.title} variant="default" padding="md" className="hover:border-ws-300 transition-colors">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-ws-100 flex items-center justify-center shrink-0 mt-0.5">
                    <f.icon size={15} className="text-ws-500" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ws-800">{f.title}</p>
                    <p className="text-xs text-ws-500 mt-1 leading-relaxed">{f.description}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
