import React, { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { Info } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useRippleToast } from '@/context/toast'
import { useRippleStore } from '@/context/rippleStore'
import { impactScenarios, type DecisionImpactScenario } from './data'
import { ExplorerHeader } from './components/ExplorerHeader'
import { ImpactSummaryCards } from './components/ImpactSummaryCards'
import { ExplorerControls, type ExplorerFilterState } from './components/ExplorerControls'
import { ImpactGraph } from './components/ImpactGraph'
import { NodeDetailsPanel } from './components/NodeDetailsPanel'
import { SupportingPanels } from './components/SupportingPanels'

const DEFAULT_FILTERS: ExplorerFilterState = {
  search: '',
  team: 'all',
  employee: 'all',
  severity: 'all',
  impactType: 'all',
  showEmployees: true,
}

const ImpactExplorer: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useRippleToast()
  const { decisions } = useRippleStore()

  // Sync scenario statuses with live Decisions state (so reversing a decision removes it from active impacts)
  const liveScenarios = useMemo(
    () =>
      impactScenarios.map((scenario) => {
        const liveDec = decisions.find((d) => d.id === scenario.decisionId)
        if (!liveDec) return scenario
        if (liveDec.status === 'reversed') {
          return {
            ...scenario,
            status: 'reversed' as const,
            metrics: { totalStakeholders: 0, directImpacts: 0, indirectImpacts: 0, affectedTeams: 0, criticalImpacts: 0 },
          }
        }
        return {
          ...scenario,
          status: liveDec.status === 'approved' ? ('approved' as const) : scenario.status,
        }
      }),
    [decisions]
  )

  const approvedDefault = useMemo(
    () => liveScenarios.find((s) => s.status === 'approved') ?? liveScenarios[0],
    [liveScenarios]
  )

  const requestedId = searchParams.get('decision')
  const matchedScenario = useMemo(
    () => (requestedId ? liveScenarios.find((s) => s.decisionId === requestedId) : undefined),
    [requestedId, liveScenarios]
  )

  const unapprovedRequested = Boolean(requestedId && !matchedScenario)
  const selectedScenario: DecisionImpactScenario = matchedScenario ?? approvedDefault

  const [filters, setFilters] = useState<ExplorerFilterState>(DEFAULT_FILTERS)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<string>('teams')
  const [resetTrigger, setResetTrigger] = useState(0)
  const [overviewModalOpen, setOverviewModalOpen] = useState(false)

  // Reset node selection & filters when switching decisions
  useEffect(() => {
    setSelectedNodeId(null)
    setFilters(DEFAULT_FILTERS)
    setResetTrigger((v) => v + 1)
  }, [selectedScenario.decisionId])

  const availableTeams = useMemo(
    () =>
      Array.from(
        new Set(selectedScenario.nodes.filter((n) => n.kind === 'team').map((n) => n.label))
      ),
    [selectedScenario]
  )

  const availableEmployees = useMemo(
    () =>
      Array.from(
        new Set(selectedScenario.nodes.filter((n) => n.kind === 'employee').map((n) => n.label))
      ),
    [selectedScenario]
  )

  // Filter nodes & edges consistently
  const { visibleNodes, visibleEdges } = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    const hasFilter =
      q !== '' ||
      filters.team !== 'all' ||
      filters.employee !== 'all' ||
      filters.severity !== 'all' ||
      filters.impactType !== 'all'

    const matchingNonDecision = selectedScenario.nodes.filter((n) => {
      if (n.kind === 'decision') return false
      if (!filters.showEmployees && n.kind === 'employee') return false

      if (q) {
        const text = `${n.label} ${n.role ?? ''} ${n.team ?? ''} ${n.responsibleTeam ?? ''} ${n.program ?? ''}`.toLowerCase()
        if (!text.includes(q)) return false
      }

      if (filters.team !== 'all') {
        const nodeTeam =
          n.kind === 'team'
            ? n.label
            : n.kind === 'work_item'
            ? n.responsibleTeam
            : n.team
        if (nodeTeam !== filters.team) return false
      }

      if (filters.employee !== 'all') {
        if (n.kind !== 'employee' || n.label !== filters.employee) return false
      }

      if (filters.severity !== 'all' && n.severity !== filters.severity) return false
      if (filters.impactType !== 'all' && n.impactType !== filters.impactType) return false

      return true
    })

    const decisionNode = selectedScenario.nodes.find((n) => n.kind === 'decision')
    const decisionMatchesSearch =
      decisionNode && (!q || decisionNode.label.toLowerCase().includes(q))

    let finalNodes = matchingNonDecision
    if (decisionNode && (!hasFilter || matchingNonDecision.length > 0 || decisionMatchesSearch)) {
      if (
        filters.employee === 'all' &&
        (filters.severity === 'all' ||
          decisionNode.severity === filters.severity ||
          matchingNonDecision.length > 0) &&
        (filters.impactType === 'all' ||
          decisionNode.impactType === filters.impactType ||
          matchingNonDecision.length > 0)
      ) {
        finalNodes = [decisionNode, ...matchingNonDecision]
      }
    }

    const visibleIds = new Set(finalNodes.map((n) => n.id))
    const finalEdges = selectedScenario.edges.filter(
      (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
    )

    return { visibleNodes: finalNodes, visibleEdges: finalEdges }
  }, [selectedScenario, filters])

  const selectedNode = useMemo(
    () => selectedScenario.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [selectedScenario, selectedNodeId]
  )

  const handleSelectDecision = (decisionId: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('decision', decisionId)
    setSearchParams(next)
    toast.info('Scenario loaded', `Exploring impacts for ${decisionId}.`)
  }

  const handleResetGraph = () => {
    setFilters(DEFAULT_FILTERS)
    setSelectedNodeId(null)
    setResetTrigger((v) => v + 1)
    toast.success('Graph reset', 'Layout and filters restored to default view.')
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
      {unapprovedRequested && (
        <div className="mb-4 rounded-xl bg-brand-50 border border-brand-200 px-4 py-3 flex items-start gap-2.5 text-xs text-brand-800">
          <Info size={15} className="text-brand-600 shrink-0 mt-0.5" />
          <span>
            Decision <strong>{requestedId}</strong> is not an approved active decision (drafts and rejected proposals do not propagate active impacts). Displaying <strong>{selectedScenario.decisionId}</strong> instead.
          </span>
        </div>
      )}

      <ExplorerHeader
        scenarios={liveScenarios}
        selectedScenario={selectedScenario}
        onSelectDecision={handleSelectDecision}
        onOpenOverview={() => setOverviewModalOpen(true)}
        onResetGraph={handleResetGraph}
      />

      <ImpactSummaryCards scenario={selectedScenario} />

      <ExplorerControls
        filters={filters}
        teams={availableTeams}
        employees={availableEmployees}
        onChange={setFilters}
        onClear={() => setFilters(DEFAULT_FILTERS)}
      />

      {/* Central Graph + Contextual Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8">
          <ImpactGraph
            nodesData={visibleNodes}
            edgesData={visibleEdges}
            selectedNodeId={selectedNodeId}
            isReversedScenario={selectedScenario.status === 'reversed'}
            resetTrigger={resetTrigger}
            onSelectNode={setSelectedNodeId}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          />
        </div>
        <div className="xl:col-span-4">
          <NodeDetailsPanel
            node={selectedNode}
            quickNodes={visibleNodes}
            onSelectNode={setSelectedNodeId}
          />
        </div>
      </div>

      {/* Supporting Tables & Summary */}
      <SupportingPanels
        activeTab={activeTab}
        onTabChange={setActiveTab}
        scenario={selectedScenario}
        visibleNodes={visibleNodes}
        onSelectNode={(id) => setSelectedNodeId(id)}
      />

      {/* Impact Overview Modal */}
      <Modal
        open={overviewModalOpen}
        onClose={() => setOverviewModalOpen(false)}
        title={`Impact Overview · ${selectedScenario.decisionId}`}
        size="lg"
        footer={
          <Button variant="primary" size="sm" onClick={() => setOverviewModalOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <div className="font-semibold text-ws-900 text-sm">{selectedScenario.title}</div>
            <p className="text-ws-600 mt-1 leading-relaxed">{selectedScenario.description}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg bg-ws-50 border border-ws-200 p-3">
              <div className="font-semibold text-ws-800 mb-1.5">Direct Consequences</div>
              <ul className="list-disc pl-4 space-y-1 text-ws-600">
                {selectedScenario.summary.directConsequences.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg bg-ws-50 border border-ws-200 p-3">
              <div className="font-semibold text-ws-800 mb-1.5">Downstream Consequences</div>
              <ul className="list-disc pl-4 space-y-1 text-ws-600">
                {selectedScenario.summary.downstreamConsequences.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg bg-ws-50 border border-ws-200 p-3">
              <div className="font-semibold text-ws-800 mb-1.5">Operational Risks</div>
              <ul className="list-disc pl-4 space-y-1 text-ws-600">
                {selectedScenario.summary.operationalRisks.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg bg-ws-50 border border-ws-200 p-3">
              <div className="font-semibold text-ws-800 mb-1.5">Required Coordination</div>
              <ul className="list-disc pl-4 space-y-1 text-ws-600">
                {selectedScenario.summary.requiredCoordination.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default ImpactExplorer
