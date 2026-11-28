import React, { useState, useEffect } from 'react'
import { Drawer } from '@/components/ui/Drawer'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import {
  DECISION_CATEGORIES,
  DECISION_OWNERS,
  CONFIDENTIALITY_LEVELS,
  AVAILABLE_TEAMS,
  type DecisionRecord,
  type DecisionCategory,
  type DecisionPriority,
  type ConfidentialityLevel,
} from '../data'

export interface DecisionFormValues {
  title: string
  description: string
  category: DecisionCategory
  owner: string
  priority: DecisionPriority
  effectiveDate: string
  reason: string
  businessJustification: string
  confidentiality: ConfidentialityLevel
  affectedTeams: string[]
  expectedOperationalChanges: string
}

interface DecisionFormDrawerProps {
  open: boolean
  editingDecision: DecisionRecord | null
  onClose: () => void
  onSaveDraft: (values: DecisionFormValues) => void
  onSubmitForApproval: (values: DecisionFormValues) => void
}

const getDefaultValues = (editing: DecisionRecord | null): DecisionFormValues => {
  if (editing) {
    return {
      title: editing.title,
      description: editing.description,
      category: editing.category,
      owner: editing.owner,
      priority: editing.priority,
      effectiveDate: editing.effectiveDate,
      reason: editing.reason,
      businessJustification: editing.businessJustification,
      confidentiality: editing.confidentiality,
      affectedTeams: [...editing.affectedTeams],
      expectedOperationalChanges: editing.expectedOperationalChanges,
    }
  }
  return {
    title: '',
    description: '',
    category: 'Operations',
    owner: DECISION_OWNERS[0].name,
    priority: 'medium',
    effectiveDate: '',
    reason: '',
    businessJustification: '',
    confidentiality: 'Internal',
    affectedTeams: ['Operations'],
    expectedOperationalChanges: '',
  }
}

export const DecisionFormDrawer: React.FC<DecisionFormDrawerProps> = ({
  open,
  editingDecision,
  onClose,
  onSaveDraft,
  onSubmitForApproval,
}) => {
  const [values, setValues] = useState<DecisionFormValues>(() => getDefaultValues(editingDecision))
  const [errors, setErrors] = useState<Partial<Record<keyof DecisionFormValues, string>>>({})

  useEffect(() => {
    if (open) {
      setValues(getDefaultValues(editingDecision))
      setErrors({})
    }
  }, [open, editingDecision])

  const validate = (): boolean => {
    const next: Partial<Record<keyof DecisionFormValues, string>> = {}
    if (!values.title.trim()) next.title = 'Decision title is required.'
    if (!values.description.trim()) next.description = 'Description is required.'
    if (!values.effectiveDate) next.effectiveDate = 'Proposed effective date is required.'
    if (!values.reason.trim()) next.reason = 'Reason for decision is required.'
    if (!values.businessJustification.trim())
      next.businessJustification = 'Business justification is required.'
    if (values.affectedTeams.length === 0)
      next.affectedTeams = 'Select at least one affected team.'

    setErrors(next)
    return Object.keys(next).length === 0
  }

  const toggleTeam = (team: string) => {
    setValues((prev) => {
      const exists = prev.affectedTeams.includes(team)
      return {
        ...prev,
        affectedTeams: exists
          ? prev.affectedTeams.filter((t) => t !== team)
          : [...prev.affectedTeams, team],
      }
    })
    if (errors.affectedTeams) {
      setErrors((prev) => ({ ...prev, affectedTeams: undefined }))
    }
  }

  const handleAction = (mode: 'draft' | 'submit') => {
    if (!validate()) return
    if (mode === 'draft') onSaveDraft(values)
    else onSubmitForApproval(values)
  }

  const fieldLabelClass = 'block text-xs font-semibold text-ws-700 mb-1.5'
  const selectClass =
    'w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-sm text-ws-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500'
  const textareaClass = (hasError?: boolean) =>
    cn(
      'w-full rounded-lg border bg-white px-3 py-2 text-sm text-ws-900 placeholder:text-ws-400',
      'focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-colors',
      hasError ? 'border-danger-500' : 'border-ws-200 hover:border-ws-300'
    )

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editingDecision ? `Edit Draft · ${editingDecision.id}` : 'Create Decision'}
      subtitle={
        editingDecision
          ? 'Update draft details before submitting for executive review.'
          : 'Define the decision scope, stakeholders, and expected operational changes.'
      }
      width="max-w-xl"
      footer={
        <>
          <Button variant="ghost" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="secondary" size="md" onClick={() => handleAction('draft')}>
            Save Draft
          </Button>
          <Button variant="primary" size="md" onClick={() => handleAction('submit')}>
            Submit for Approval
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label="Decision Title *"
          placeholder="e.g., Regional Support Hub Consolidation"
          value={values.title}
          error={errors.title}
          onChange={(e) => {
            setValues({ ...values, title: e.target.value })
            if (errors.title) setErrors({ ...errors, title: undefined })
          }}
        />

        <div>
          <label className={fieldLabelClass}>Description *</label>
          <textarea
            rows={3}
            placeholder="Describe the proposed decision and its operational scope…"
            value={values.description}
            onChange={(e) => {
              setValues({ ...values, description: e.target.value })
              if (errors.description) setErrors({ ...errors, description: undefined })
            }}
            className={textareaClass(!!errors.description)}
          />
          {errors.description && (
            <p className="text-xs text-danger-600 mt-1">{errors.description}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={fieldLabelClass}>Decision Category</label>
            <select
              value={values.category}
              onChange={(e) =>
                setValues({ ...values, category: e.target.value as DecisionCategory })
              }
              className={selectClass}
            >
              {DECISION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={fieldLabelClass}>Decision Owner</label>
            <select
              value={values.owner}
              onChange={(e) => setValues({ ...values, owner: e.target.value })}
              className={selectClass}
            >
              {DECISION_OWNERS.map((o) => (
                <option key={o.name} value={o.name}>
                  {o.name} ({o.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={fieldLabelClass}>Priority</label>
            <select
              value={values.priority}
              onChange={(e) =>
                setValues({ ...values, priority: e.target.value as DecisionPriority })
              }
              className={selectClass}
            >
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div>
            <label className={fieldLabelClass}>Confidentiality</label>
            <select
              value={values.confidentiality}
              onChange={(e) =>
                setValues({
                  ...values,
                  confidentiality: e.target.value as ConfidentialityLevel,
                })
              }
              className={selectClass}
            >
              {CONFIDENTIALITY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <Input
            type="date"
            label="Effective Date *"
            value={values.effectiveDate}
            error={errors.effectiveDate}
            onChange={(e) => {
              setValues({ ...values, effectiveDate: e.target.value })
              if (errors.effectiveDate) setErrors({ ...errors, effectiveDate: undefined })
            }}
          />
        </div>

        <div>
          <label className={fieldLabelClass}>Reason for Decision *</label>
          <textarea
            rows={2}
            placeholder="Why is this decision being proposed now?"
            value={values.reason}
            onChange={(e) => {
              setValues({ ...values, reason: e.target.value })
              if (errors.reason) setErrors({ ...errors, reason: undefined })
            }}
            className={textareaClass(!!errors.reason)}
          />
          {errors.reason && <p className="text-xs text-danger-600 mt-1">{errors.reason}</p>}
        </div>

        <div>
          <label className={fieldLabelClass}>Business Justification *</label>
          <textarea
            rows={2}
            placeholder="Expected ROI, risk reduction, or strategic alignment…"
            value={values.businessJustification}
            onChange={(e) => {
              setValues({ ...values, businessJustification: e.target.value })
              if (errors.businessJustification)
                setErrors({ ...errors, businessJustification: undefined })
            }}
            className={textareaClass(!!errors.businessJustification)}
          />
          {errors.businessJustification && (
            <p className="text-xs text-danger-600 mt-1">{errors.businessJustification}</p>
          )}
        </div>

        <div>
          <label className={fieldLabelClass}>Affected Teams (Demo Selection) *</label>
          <div className="flex flex-wrap gap-1.5">
            {AVAILABLE_TEAMS.map((team) => {
              const active = values.affectedTeams.includes(team)
              return (
                <button
                  key={team}
                  type="button"
                  onClick={() => toggleTeam(team)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer',
                    active
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-ws-50 text-ws-600 border-ws-200 hover:border-ws-300'
                  )}
                >
                  {team}
                </button>
              )
            })}
          </div>
          {errors.affectedTeams && (
            <p className="text-xs text-danger-600 mt-1">{errors.affectedTeams}</p>
          )}
        </div>

        <div>
          <label className={fieldLabelClass}>Expected Operational Changes</label>
          <textarea
            rows={2}
            placeholder="Workflow changes, role handoffs, tooling updates, or SLA impacts…"
            value={values.expectedOperationalChanges}
            onChange={(e) =>
              setValues({ ...values, expectedOperationalChanges: e.target.value })
            }
            className={textareaClass(false)}
          />
        </div>
      </div>
    </Drawer>
  )
}
