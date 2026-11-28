import React, { useState } from 'react'
import {
  Button,
  StatusBadge,
  ClearanceBadge,
  RedactedBadge,
  Redacted,
  Card,
  Stat,
  Kbd,
  Timestamp,
  SkeletonBlock,
  SkeletonRow,
  EmptyState,
  ErrorBanner,
  Page,
  Dialog,
  useToast,
  Tooltip,
  Segmented,
  Tabs,
} from '@/components/common'
import { FolderGit2, Play } from 'lucide-react'
import type { ActionStatus, DecisionStatus } from '@/types'

const ACTION_STATUSES: ActionStatus[] = [
  'Pending',
  'Acknowledged',
  'InProgress',
  'Completed',
  'Blocked',
  'Withdrawn',
  'ReviewRequired',
]

const DECISION_STATUSES: DecisionStatus[] = ['Draft', 'Approved', 'Revised', 'Reversed']

export const KitShowcase: React.FC = () => {
  const { success, error, info } = useToast()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogDestructive, setDialogDestructive] = useState(false)
  const [segmentedVal, setSegmentedVal] = useState('all')
  const [activeTab, setActiveTab] = useState('decisions')
  const [btnLoading, setBtnLoading] = useState(false)

  const toggleLoading = () => {
    setBtnLoading(true)
    setTimeout(() => setBtnLoading(false), 2000)
  }

  return (
    <Page
      title="Design System & Component Kit"
      subtitle="Interactive catalog of F1 core design tokens, badges, buttons, cards, skeletons and dialogs."
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setDialogDestructive(false)
              setDialogOpen(true)
            }}
          >
            Open Confirm Dialog
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              setDialogDestructive(true)
              setDialogOpen(true)
            }}
          >
            Open Destructive Dialog
          </Button>
        </div>
      }
    >
      <div className="space-y-10">
        {/* Section 1: Badges & Clearance */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-tight uppercase text-ink-muted border-b border-border pb-1">
            Status & Clearance Badges
          </h2>
          <Card className="space-y-4">
            <div>
              <div className="text-xs font-medium text-ink-muted mb-2">DecisionStatus (4 variants)</div>
              <div className="flex flex-wrap items-center gap-2">
                {DECISION_STATUSES.map((st) => (
                  <StatusBadge key={st} status={st} />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-ink-muted mb-2">ActionStatus (7 variants)</div>
              <div className="flex flex-wrap items-center gap-2">
                {ACTION_STATUSES.map((st) => (
                  <StatusBadge key={st} status={st} />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-ink-muted mb-2">Clearance & Redaction Visuals</div>
              <div className="flex flex-wrap items-center gap-3">
                <ClearanceBadge clearance="Internal" />
                <ClearanceBadge clearance="Confidential" />
                <RedactedBadge />
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-ink-muted">Redacted value placeholder:</span>
                  <Redacted width={140} />
                </div>
              </div>
            </div>
          </Card>
        </section>

        {/* Section 2: Buttons & Interactive Controls */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-tight uppercase text-ink-muted border-b border-border pb-1">
            Buttons & Interactive Controls
          </h2>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" size="md">Primary Button</Button>
              <Button variant="secondary" size="md">Secondary Button</Button>
              <Button variant="ghost" size="md">Ghost Button</Button>
              <Button variant="danger" size="md">Danger Button</Button>
              <Button
                variant="primary"
                size="md"
                loading={btnLoading}
                leadingIcon={<Play className="w-3.5 h-3.5" />}
                onClick={toggleLoading}
              >
                {btnLoading ? 'Processing...' : 'Click for Loading'}
              </Button>
              <Button variant="secondary" size="md" disabled>Disabled State</Button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" size="sm">Small Primary</Button>
              <Button variant="secondary" size="sm">Small Secondary</Button>
              <Button variant="ghost" size="sm">Small Ghost</Button>
              <Button variant="danger" size="sm">Small Danger</Button>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-6">
              <div>
                <div className="text-xs font-medium text-ink-muted mb-2">Segmented Control</div>
                <Segmented
                  value={segmentedVal}
                  onChange={setSegmentedVal}
                  options={[
                    { value: 'all', label: 'All Items' },
                    { value: 'active', label: 'Active Only' },
                    { value: 'draft', label: 'Drafts' },
                  ]}
                />
              </div>

              <div>
                <div className="text-xs font-medium text-ink-muted mb-2">Keyboard Shortcuts</div>
                <div className="flex items-center gap-1.5">
                  <Kbd>⌘</Kbd>
                  <Kbd>K</Kbd>
                  <span className="text-xs text-ink-muted ml-2">to search</span>
                </div>
              </div>
            </div>
          </Card>
        </section>

        {/* Section 3: Tabs & Navigation */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-tight uppercase text-ink-muted border-b border-border pb-1">
            Tabs & Navigation
          </h2>
          <Card>
            <Tabs
              activeTab={activeTab}
              onChange={setActiveTab}
              tabs={[
                { id: 'decisions', label: 'Decisions', badge: <span className="bg-canvas text-xs px-1.5 py-0.2 rounded num border border-border">12</span> },
                { id: 'impact', label: 'Impact Graph' },
                { id: 'audit', label: 'Audit Trail' },
                { id: 'governance', label: 'Policy' },
              ]}
            />
            <div className="pt-4 text-xs text-ink-muted">
              Current active tab view: <strong className="text-ink">{activeTab}</strong>
            </div>
          </Card>
        </section>

        {/* Section 4: Cards, Stats & Timestamps */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-tight uppercase text-ink-muted border-b border-border pb-1">
            Cards, Stats & Timestamps
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Stat label="Total Decisions" value="54" subtext="48 Approved, 6 Draft" />
            <Stat label="Pending Actions" value="183" trend="+12 this hour" />
            <Stat label="Redacted Notifications" value="28" subtext="Confidential scope" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card interactive>
              <div className="font-semibold text-sm">Interactive Card</div>
              <p className="text-xs text-ink-muted mt-1">
                Lifts 1px on hover, hairline border darkens to subtle contrast, responds to active click state.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-ink-muted">Workbook timestamp:</span>
                <Timestamp value="2026-09-22 11:00:00" />
              </div>
            </Card>

            <Card>
              <div className="font-semibold text-sm">Static Hairline Card</div>
              <p className="text-xs text-ink-muted mt-1">
                Standard border-based structural boundary. No drop shadows.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-ink-muted">ISO timestamp (+05:30):</span>
                <Timestamp value="2026-09-22T11:00:00+05:30" />
              </div>
            </Card>
          </div>
        </section>

        {/* Section 5: Toasts, Tooltips & Error Banners */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-tight uppercase text-ink-muted border-b border-border pb-1">
            Feedback, Errors & Tooltips
          </h2>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => success('Decision Approved', 'All downstream notifications have been triggered.')}
              >
                Trigger Success Toast
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => error('Transition Failed', 'Invalid transition from Completed to Pending.')}
              >
                Trigger Error Toast
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => info('Scope Recalculated', '3 work items updated in graph.')}
              >
                Trigger Info Toast
              </Button>

              <Tooltip content="Tooltip delayed 400ms per specification">
                <Button variant="ghost" size="sm">Hover for Tooltip</Button>
              </Tooltip>
            </div>

            <div className="space-y-2 pt-2">
              <div className="text-xs font-medium text-ink-muted">Standard ErrorBanner mapping:</div>
              <ErrorBanner
                error={{
                  error: {
                    code: 'invalid_transition',
                    message: 'Cannot transition action from Completed to Pending.',
                    details: { allowed: ['ReviewRequired', 'Withdrawn'] },
                  },
                }}
                onRetry={() => console.log('Retry clicked')}
              />
              <ErrorBanner
                error={{
                  error: {
                    code: 'forbidden',
                    message: 'Viewer does not have clearance for confidential decision B008.',
                  },
                }}
              />
            </div>
          </Card>
        </section>

        {/* Section 6: Skeletons & Empty States */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-tight uppercase text-ink-muted border-b border-border pb-1">
            Loading Skeletons & Empty State
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="space-y-3">
              <div className="text-xs font-medium text-ink-muted">Skeleton Primitives</div>
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonBlock height={50} />
            </Card>

            <EmptyState
              icon={FolderGit2}
              title="No affected work items"
              body="This decision is still in Draft state. Approve or preview to analyze impact."
              action={<Button size="sm" variant="secondary">Generate Preview</Button>}
            />
          </div>
        </section>
      </div>

      {/* Confirmation Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={dialogDestructive ? 'Reverse Decision B008?' : 'Approve Decision B008?'}
        description={
          dialogDestructive
            ? 'This will immediately withdraw pending downstream actions and flag completed actions for review.'
            : 'Downstream impact analysis will be committed and targeted notifications will be sent to 4 stakeholders.'
        }
        destructive={dialogDestructive}
        confirmText={dialogDestructive ? 'Reverse Decision' : 'Approve & Notify'}
        onConfirm={() => {
          setDialogOpen(false)
          if (dialogDestructive) {
            error('Decision Reversed', 'Correction notices sent.')
          } else {
            success('Decision Approved', 'Impact broadcasted.')
          }
        }}
      />
    </Page>
  )
}
