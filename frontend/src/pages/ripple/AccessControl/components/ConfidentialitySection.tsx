import React from 'react'
import { Plus, Edit } from 'lucide-react'
import { Button } from '@/components/ui'
import type { AccessPolicyRecord } from '../data'
import { CONFIDENTIALITY_TIERS } from '../data'

interface Props {
  policies: AccessPolicyRecord[]
  onCreatePolicy: () => void
  onEditPolicy: (policy: AccessPolicyRecord) => void
  onTogglePolicyStatus: (policyId: string) => void
}

export const ConfidentialitySection: React.FC<Props> = ({
  policies,
  onCreatePolicy,
  onEditPolicy,
  onTogglePolicyStatus,
}) => {
  return (
    <div className="space-y-6">
      {/* 4 Confidentiality Levels Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-ws-900">Enterprise Confidentiality Tiers</h3>
            <p className="text-xs text-ws-500 mt-0.5">
              Standardized information classification controlling propagation and disclosure boundaries.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {CONFIDENTIALITY_TIERS.map((tier) => (
            <div
              key={tier.level}
              className="p-4 rounded-xl border border-ws-100 bg-white shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${tier.badgeColor}`}>
                    {tier.level}
                  </span>
                  <span className="text-[10px] text-ws-400 font-mono">
                    Risk: <strong className="text-ws-700">{tier.leakageRisk}</strong>
                  </span>
                </div>

                <p className="text-xs text-ws-700 leading-relaxed font-medium mt-1">
                  {tier.description}
                </p>

                <div className="mt-3 text-[11px] text-ws-500 border-t border-ws-100 pt-2.5">
                  <span className="font-semibold text-ws-700 block mb-0.5">Visibility Scope:</span>
                  <p className="text-ws-600 line-clamp-2">{tier.visibilityScope}</p>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-ws-100">
                <span className="text-[10px] uppercase font-semibold text-ws-400 tracking-wider block mb-1">
                  Authorized Roles
                </span>
                <div className="flex flex-wrap gap-1">
                  {tier.authorizedRoles.slice(0, 3).map((r) => (
                    <span key={r} className="text-[9px] bg-ws-100 text-ws-600 px-1.5 py-0.2 rounded font-medium">
                      {r}
                    </span>
                  ))}
                  {tier.authorizedRoles.length > 3 && (
                    <span className="text-[9px] text-ws-400 font-medium">
                      +{tier.authorizedRoles.length - 3} more
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Access Policies Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-ws-900">Active Confidentiality & Disclosure Policies</h3>
            <p className="text-xs text-ws-500 mt-0.5">
              Rules enforcing redaction, stakeholder masking, and automated clearance evaluation.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            leadingIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={onCreatePolicy}
          >
            Create Policy
          </Button>
        </div>

        <div className="bg-white rounded-xl border border-ws-100 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-ws-50 border-b border-ws-100 text-[11px] font-semibold text-ws-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Policy</th>
                  <th className="py-3 px-4">Classification</th>
                  <th className="py-3 px-4">Resource Scope</th>
                  <th className="py-3 px-4">Applicable Roles</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ws-100 text-xs">
                {policies.map((pol) => {
                  const isActive = pol.status === 'active'

                  return (
                    <tr key={pol.id} className="hover:bg-ws-50 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-ws-900">{pol.name}</p>
                        <p className="text-[11px] text-ws-500 mt-0.5 line-clamp-1">{pol.description}</p>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-semibold text-[10px] px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                          {pol.confidentialityLevel}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-medium text-ws-700 bg-ws-100 px-2 py-0.5 rounded">
                          {pol.resourceType}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {pol.applicableRoles.map((r) => (
                            <span key={r} className="text-[9px] bg-ws-100 text-ws-600 px-1.5 py-0.2 rounded font-medium">
                              {r}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <button
                          onClick={() => onTogglePolicyStatus(pol.id)}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${
                            isActive
                              ? 'bg-green-50 text-green-700 border border-green-200 hover:bg-green-100'
                              : 'bg-ws-100 text-ws-500 border border-ws-200 hover:bg-ws-200'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-green-500' : 'bg-ws-400'}`} />
                          {isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>

                      <td className="py-3 px-4 text-ws-500 text-[11px]">
                        {pol.lastUpdated}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => onEditPolicy(pol)}
                          title="Edit Policy"
                          className="p-1.5 text-ws-400 hover:text-ws-700 hover:bg-ws-100 rounded transition-colors"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
