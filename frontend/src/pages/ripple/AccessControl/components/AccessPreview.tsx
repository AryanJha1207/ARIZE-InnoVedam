import React, { useState, useMemo } from 'react'
import { Shield, Lock, Unlock, CheckCircle2, ChevronRight, Info, AlertTriangle } from 'lucide-react'
import type { UserAccessRecord, RoleRecord, ConfidentialityLevel } from '../data'
import { PREVIEW_DECISIONS } from '../data'
import { evaluateAccessPreview } from '../utils'

interface Props {
  users: UserAccessRecord[]
  roles: RoleRecord[]
}

export const AccessPreview: React.FC<Props> = ({ users, roles }) => {
  const [selectedUserId, setSelectedUserId] = useState(users[0]?.employeeId || 'E000')
  const [selectedDecisionId, setSelectedDecisionId] = useState(PREVIEW_DECISIONS[0]?.id || 'DEC-2026-014')
  const [overrideLevel, setOverrideLevel] = useState<ConfidentialityLevel | 'default'>('default')

  const selectedUser = users.find((u) => u.employeeId === selectedUserId) || users[0]
  const userRole = roles.find((r) => r.id === selectedUser?.roleId)
  const selectedDecision = PREVIEW_DECISIONS.find((d) => d.id === selectedDecisionId) || PREVIEW_DECISIONS[0]

  const activeLevel = overrideLevel === 'default' ? selectedDecision.confidentiality : overrideLevel

  // Run access evaluation
  const evaluation = useMemo(() => {
    if (!selectedUser) {
      return {
        hasClearance: false,
        canViewDecision: false,
        canViewJustification: false,
        canViewBudget: false,
        canViewIndirectImpacts: false,
        canViewPersonnelDetails: false,
        rationale: [],
      }
    }
    return evaluateAccessPreview(selectedUser, userRole, selectedDecision, activeLevel)
  }, [selectedUser, userRole, selectedDecision, activeLevel])

  return (
    <div className="space-y-5">
      {/* Simulation Banner Notice */}
      <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-xl flex items-start gap-3">
        <Shield className="w-5 h-5 text-purple-600 mt-0.5 shrink-0" />
        <div className="text-xs">
          <p className="font-bold text-purple-900">
            Zero-Leakage Access & Visibility Simulator
          </p>
          <p className="text-purple-700 mt-0.5 leading-relaxed">
            Test and inspect exactly what information an employee can see when opening a decision or exploring its ripple graph. Redaction boundaries are evaluated based on the user's role grants, personal clearance level, and account standing.
          </p>
        </div>
      </div>

      {/* Simulator Control Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-4 rounded-xl border border-ws-100 shadow-xs">
        {/* Selector 1: Employee */}
        <div>
          <label className="block text-xs font-bold text-ws-700 uppercase tracking-wide mb-1.5">
            1. Select Viewer (Employee)
          </label>
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-semibold text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          >
            {users.map((u) => (
              <option key={u.employeeId} value={u.employeeId}>
                {u.name} — {u.roleName} ({u.clearance} Clearance)
              </option>
            ))}
          </select>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-ws-500">
            <span className="font-medium text-ws-700">Role: {selectedUser?.roleName}</span>
            <span>·</span>
            <span className="font-mono text-ws-400">{selectedUser?.team}</span>
          </div>
        </div>

        {/* Selector 2: Decision */}
        <div>
          <label className="block text-xs font-bold text-ws-700 uppercase tracking-wide mb-1.5">
            2. Select Decision Scenario
          </label>
          <select
            value={selectedDecisionId}
            onChange={(e) => setSelectedDecisionId(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-semibold text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          >
            {PREVIEW_DECISIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.id} — {d.title}
              </option>
            ))}
          </select>
          <p className="mt-2 text-[11px] text-ws-500 truncate">
            Baseline Tier: <strong className="text-ws-700">{selectedDecision.confidentiality}</strong>
          </p>
        </div>

        {/* Selector 3: Confidentiality Tier Override */}
        <div>
          <label className="block text-xs font-bold text-ws-700 uppercase tracking-wide mb-1.5">
            3. Test Confidentiality Classification
          </label>
          <select
            value={overrideLevel}
            onChange={(e) => setOverrideLevel(e.target.value as ConfidentialityLevel | 'default')}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-semibold text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          >
            <option value="default">Default ({selectedDecision.confidentiality})</option>
            <option value="Public">Public (Unrestricted)</option>
            <option value="Internal">Internal (Company-Wide)</option>
            <option value="Confidential">Confidential (Need-to-Know)</option>
            <option value="Highly Confidential">Highly Confidential (Restricted)</option>
          </select>
          <p className="mt-2 text-[11px] text-purple-700 font-semibold">
            Active Testing Level: {activeLevel}
          </p>
        </div>
      </div>

      {/* Main Simulation Presentation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* LEFT / CENTER: Simulated Decision Render (2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-xl border border-ws-100 p-5 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-ws-100 pb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded border border-brand-200">
                    {selectedDecision.id}
                  </span>
                  <span className="text-xs font-semibold bg-ws-100 text-ws-700 px-2 py-0.5 rounded">
                    {selectedDecision.category}
                  </span>
                  <span className="text-xs font-bold bg-amber-50 text-amber-800 px-2 py-0.5 rounded border border-amber-200">
                    {activeLevel}
                  </span>
                </div>
                <h3 className="text-base font-bold text-ws-900 mt-1">
                  {selectedDecision.title}
                </h3>
              </div>

              <div className="text-right text-xs">
                <p className="text-ws-400 font-medium">Owner</p>
                <p className="font-semibold text-ws-800">{selectedDecision.owner}</p>
                <p className="text-[10px] text-ws-500">{selectedDecision.ownerRole}</p>
              </div>
            </div>

            {/* Field: Charter Visibility Check */}
            {!evaluation.canViewDecision ? (
              <div className="p-8 text-center bg-red-50/50 border border-red-200 rounded-xl space-y-2">
                <Lock className="w-8 h-8 text-red-500 mx-auto" />
                <h4 className="text-sm font-bold text-red-900">Access Restricted by Disclosure Policy</h4>
                <p className="text-xs text-red-700 max-w-md mx-auto">
                  {selectedUser?.name} does not hold sufficient clearance ({selectedUser?.clearance}) to view decisions classified as {activeLevel}.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Field 1: Business Justification */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-ws-700 uppercase tracking-wider text-[10px]">
                      Business Justification & Strategic Rationale
                    </span>
                    {evaluation.canViewJustification ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-green-700 bg-green-50 px-1.5 py-0.2 rounded border border-green-200">
                        <Unlock className="w-3 h-3" /> Unredacted View
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-700 bg-red-50 px-1.5 py-0.2 rounded border border-red-200">
                        <Lock className="w-3 h-3" /> Redacted Field
                      </span>
                    )}
                  </div>

                  {evaluation.canViewJustification ? (
                    <div className="p-3 bg-ws-50 rounded-lg text-ws-800 leading-relaxed font-sans border border-ws-100">
                      {selectedDecision.businessJustification}
                    </div>
                  ) : (
                    <div className="p-3 bg-red-50/40 border border-red-200 border-dashed rounded-lg text-red-800 font-mono text-[11px]">
                      [REDACTED — Classified strategic justification is sealed to viewers without Confidential clearance or Decision Owner role.]
                    </div>
                  )}
                </div>

                {/* Field 2: Budgetary & CapEx Impact */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-ws-700 uppercase tracking-wider text-[10px]">
                      Financial & Headcount Impact
                    </span>
                    {evaluation.canViewBudget ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-green-700 bg-green-50 px-1.5 py-0.2 rounded border border-green-200">
                        <Unlock className="w-3 h-3" /> Visible
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-700 bg-red-50 px-1.5 py-0.2 rounded border border-red-200">
                        <Lock className="w-3 h-3" /> Hidden
                      </span>
                    )}
                  </div>

                  {evaluation.canViewBudget ? (
                    <div className="p-3 bg-green-50/40 rounded-lg border border-green-200 text-green-900 font-medium">
                      {selectedDecision.budgetImpact}
                    </div>
                  ) : (
                    <div className="p-3 bg-ws-100 rounded-lg text-ws-500 font-mono text-[11px]">
                      [RESTRICTED — Financial figures concealed per workspace privacy policy.]
                    </div>
                  )}
                </div>

                {/* Field 3: Direct Work Items */}
                <div>
                  <span className="font-bold text-ws-700 uppercase tracking-wider text-[10px] block mb-1.5">
                    Direct Affected Work Items (Tier-1)
                  </span>
                  <div className="space-y-1.5">
                    {selectedDecision.directWorkItems.map((item, i) => (
                      <div key={i} className="p-2.5 bg-ws-50 rounded-lg border border-ws-100 flex items-center justify-between">
                        <span className="font-semibold text-ws-800">{item}</span>
                        <span className="text-[10px] font-mono text-brand-600 bg-brand-50 px-1.5 py-0.2 rounded">
                          Direct Impact
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Field 4: Indirect Multi-Hop Ripple Analysis */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-ws-700 uppercase tracking-wider text-[10px]">
                      Indirect Downstream Consequences
                    </span>
                    {evaluation.canViewIndirectImpacts ? (
                      <span className="text-[10px] font-semibold text-green-700 bg-green-50 px-1.5 py-0.2 rounded border border-green-200">
                        Multi-Hop Visible
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                        Masked
                      </span>
                    )}
                  </div>

                  {evaluation.canViewIndirectImpacts ? (
                    <div className="space-y-1.5">
                      {selectedDecision.indirectConsequences.map((item, i) => (
                        <div key={i} className="p-2.5 bg-purple-50/40 rounded-lg border border-purple-100 text-purple-900 font-medium">
                          {item}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 bg-ws-100 rounded-lg text-ws-500 font-mono text-[11px]">
                      [MASKED — Indirect consequences are not exposed to avoid premature stakeholder speculation.]
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT SIDEBAR: Security Rationale & Explanations */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-ws-100 p-5 shadow-xs space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ws-700 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-brand-600" />
              Disclosure Decision Logic
            </h4>

            {/* Clearance Comparison Matrix */}
            <div className="p-3 bg-ws-50 rounded-lg border border-ws-100 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ws-500 font-medium">Viewer Clearance:</span>
                <span className="font-bold text-ws-900 bg-white px-2 py-0.5 rounded border border-ws-200">
                  {selectedUser?.clearance}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ws-500 font-medium">Required Tier:</span>
                <span className="font-bold text-brand-700 bg-white px-2 py-0.5 rounded border border-ws-200">
                  {activeLevel}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-ws-200">
                <span className="text-ws-500 font-medium">Status:</span>
                {evaluation.canViewDecision ? (
                  <span className="font-bold text-green-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Authorized
                  </span>
                ) : (
                  <span className="font-bold text-red-600 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Denied
                  </span>
                )}
              </div>
            </div>

            {/* Step-by-Step Reason Breakdown */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-ws-400 mb-2">
                Policy Rule Traces
              </p>
              <div className="space-y-2 text-xs">
                {evaluation.rationale.map((r, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-ws-50 border border-ws-100 text-ws-700 flex items-start gap-2">
                    <ChevronRight className="w-3.5 h-3.5 text-brand-600 shrink-0 mt-0.5" />
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
