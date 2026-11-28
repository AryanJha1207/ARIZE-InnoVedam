import React from 'react'
import { Zap, Network, ShieldCheck, Bell, ClipboardList, Layers, Award } from 'lucide-react'

const CAPABILITIES = [
  { icon: Network, title: 'Impact Graph Propagation', desc: 'Trace direct and multi-hop downstream consequences from decisions to teams and owners.' },
  { icon: Bell, title: 'Targeted Notifications', desc: 'Deliver timely, role-appropriate updates and acknowledgement requests without alert fatigue.' },
  { icon: ShieldCheck, title: 'Confidentiality Boundaries', desc: 'Prevent unnecessary disclosure with clearance-gated redaction and access previews.' },
  { icon: ClipboardList, title: 'Accountable Audit Trail', desc: 'Track approvals, edits, and R5 decision reversals transparently over time.' },
]

const TECH_STACK = [
  'React 19',
  'TypeScript',
  'Tailwind CSS v4',
  'React Flow (@xyflow/react)',
  'Recharts',
  'Lucide Icons',
  'Vite',
]

export const AboutSection: React.FC = () => (
  <div className="bg-white rounded-xl border border-ws-100 p-6 shadow-xs space-y-6">
    {/* Brand Banner */}
    <div className="p-5 rounded-xl bg-navy-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-xl rp-brand-gradient flex items-center justify-center shadow-lg shrink-0">
          <Zap className="w-5 h-5 text-white" strokeWidth={2.5} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight">RIPPLE</h2>
            <span className="text-[10px] font-mono bg-white/10 text-brand-200 px-2 py-0.5 rounded">
              v2026.1.0
            </span>
          </div>
          <p className="text-xs text-navy-200 mt-0.5">
            One decision. Every impact. No missed responsibility.
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:items-end text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-brand-300">
          <Award className="w-4 h-4" /> INNOVEDAM 2026 Hackathon
        </span>
        <span className="text-[11px] text-navy-300 mt-0.5">
          PS-02 — The Ripple Effect
        </span>
      </div>
    </div>

    {/* Description */}
    <div className="space-y-2 text-xs text-ws-600 leading-relaxed">
      <h3 className="text-sm font-bold text-ws-900">About the Platform</h3>
      <p>
        RIPPLE is an Enterprise Decision Intelligence Platform built to help organizations identify, understand, and manage the downstream operational consequences of business decisions across interconnected teams, work items, and individuals.
      </p>
      <p>
        By combining dependency topology exploration, role-based confidentiality boundaries, targeted notifications, personal task execution, and accountable audit trails, RIPPLE ensures the right people receive the right information at the right time — both when decisions are approved and when they are reversed.
      </p>
    </div>

    {/* Capabilities Grid */}
    <div>
      <h3 className="text-xs font-bold uppercase tracking-wider text-ws-500 mb-3">
        Core Platform Capabilities
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {CAPABILITIES.map((cap) => {
          const Icon = cap.icon
          return (
            <div key={cap.title} className="p-3.5 rounded-xl bg-ws-50 border border-ws-100 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-brand-50 text-brand-600 shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-ws-900">{cap.title}</p>
                <p className="text-[11px] text-ws-500 mt-0.5 leading-relaxed">{cap.desc}</p>
              </div>
            </div>
          )
        })}
      </div>
    </div>

    {/* Tech Stack */}
    <div className="pt-4 border-t border-ws-100">
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ws-500 mb-2.5">
        <Layers className="w-3.5 h-3.5" /> Frontend Technology Stack
      </div>
      <div className="flex flex-wrap gap-2">
        {TECH_STACK.map((tech) => (
          <span
            key={tech}
            className="text-xs font-medium px-2.5 py-1 rounded-lg bg-ws-100 text-ws-700 border border-ws-200"
          >
            {tech}
          </span>
        ))}
      </div>
    </div>
  </div>
)
