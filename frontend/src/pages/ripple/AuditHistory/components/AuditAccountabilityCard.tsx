import React from 'react'
import { ShieldCheck, Info } from 'lucide-react'

export const AuditAccountabilityCard: React.FC = () => (
  <div className="bg-white rounded-xl border border-ws-100 p-5 shadow-xs">
    <div className="flex items-start gap-3">
      <div className="p-2 rounded-lg bg-brand-50 text-brand-600 shrink-0">
        <ShieldCheck className="w-5 h-5" />
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-ws-900">
            Accountability & Traceability Principles
          </h3>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            <Info className="w-3 h-3" /> Demonstration Audit Stream
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 text-xs text-ws-600">
          <div className="p-3 rounded-lg bg-ws-50 border border-ws-100">
            <p className="font-semibold text-ws-800 mb-1">Decision Traceability</p>
            <p className="text-[11px] leading-relaxed">
              Every proposal, submission, approval, and rejection remains linked to its owning stakeholder.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-ws-50 border border-ws-100">
            <p className="font-semibold text-ws-800 mb-1">Reversal Visibility</p>
            <p className="text-[11px] leading-relaxed">
              Reversed decisions remain preserved as permanent historical records alongside compensation actions.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-ws-50 border border-ws-100">
            <p className="font-semibold text-ws-800 mb-1">Access & Disclosure Review</p>
            <p className="text-[11px] leading-relaxed">
              Role reassignments, policy updates, and blocked access attempts are reviewable for governance.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-ws-50 border border-ws-100">
            <p className="font-semibold text-ws-800 mb-1">Frontend Simulation Scope</p>
            <p className="text-[11px] leading-relaxed">
              Current entries are synthetic demonstration logs; backend persistence will integrate via standard schema.
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
)
