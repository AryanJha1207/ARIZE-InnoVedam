import React, { useMemo, useState, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Button } from '@/components/ui/Button'
import { Redacted } from '@/components/ui/Redacted'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useDecisions, useDecision, usePreview, useProgramGraph } from '@/state/hooks'
import { useSession } from '@/state/user'
import type { GraphNode, ImpactItem, Notification, ExcludedItem } from '@/types'

const inputClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500'
const selectClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500'

interface ImpactNodeData extends Record<string, unknown> {
  node: GraphNode
  impact?: ImpactItem
  isSelected: boolean
  isHighlighted: boolean
  isDimmed: boolean
}

// Custom Node component with explicit horizontal handles (left = target, right = source)
const ImpactNodeComponent: React.FC<NodeProps<Node<ImpactNodeData>>> = ({ data }) => {
  const { node, impact, isSelected, isHighlighted, isDimmed } = data
  const isNotifyAvoided = impact?.notify_owner === false

  return (
    <div
      className={`relative min-w-52 max-w-64 rounded-xl border bg-white p-3 shadow-sm transition-all text-left ${
        isSelected
          ? 'ring-2 ring-brand-600 border-brand-500 shadow-md'
          : isHighlighted
          ? 'ring-2 ring-brand-400 border-brand-300'
          : isNotifyAvoided
          ? 'border-dashed border-amber-400 bg-amber-50/20'
          : impact
          ? 'border-ws-300'
          : 'border-ws-200 opacity-60'
      } ${isDimmed ? 'opacity-30' : ''}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-ws-400 !border-2 !border-white"
      />

      <div className="flex items-center justify-between gap-1.5 mb-1">
        <strong className="text-xs font-bold text-ws-900">
          {node.restricted ? 'Restricted' : node.work_id}
        </strong>
        <div className="flex items-center gap-1">
          {impact && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                impact.kind === 'root'
                  ? 'bg-brand-100 text-brand-800'
                  : impact.kind === 'direct'
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-purple-100 text-purple-800'
              }`}
            >
              {impact.kind}
            </span>
          )}
          {impact && (
            <span className="text-[10px] text-ws-500 font-mono">
              d{impact.depth}
            </span>
          )}
        </div>
      </div>

      <p className="truncate text-xs font-medium text-ws-700" title={node.restricted ? 'Restricted' : (node.deliverable ?? 'Work item')}>
        {node.restricted ? <Redacted /> : (node.deliverable ?? 'Work item')}
      </p>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-ws-100 pt-1.5 text-[11px] text-ws-500">
        <span className="truncate">
          {node.restricted ? '—' : `${node.team ?? 'Team'} · ${node.owner_id ?? 'Unassigned'}`}
        </span>
        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${
          node.status === 'Closed' ? 'bg-ws-100 text-ws-600' : 'bg-emerald-50 text-emerald-700'
        }`}>
          {node.status}
        </span>
      </div>

      {isNotifyAvoided && (
        <p className="mt-1 text-[10px] text-amber-700 font-medium leading-tight">
          Closed traversed (R3: owner not notified)
        </p>
      )}

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-ws-400 !border-2 !border-white"
      />
    </div>
  )
}

const nodeTypes = {
  impactNode: ImpactNodeComponent,
}

const FitViewOnChange: React.FC<{ trigger: string }> = ({ trigger }) => {
  const { fitView } = useReactFlow()
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void fitView({ padding: 0.2, duration: 250 })
    })
    return () => cancelAnimationFrame(id)
  }, [trigger, fitView])
  return null
}

const ImpactExplorer: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const { data: decisions = [] } = useDecisions()
  const urlDecision = params.get('decision')
  const [decisionId, setDecisionId] = useState(urlDecision ?? '')
  const [query, setQuery] = useState('')
  const [team, setTeam] = useState('all')
  const [status, setStatus] = useState('all')
  const [kind, setKind] = useState('all')
  const [showPeople, setShowPeople] = useState(false)
  const [selectedWork, setSelectedWork] = useState<string | null>(null)
  const [tab, setTab] = useState<'Path' | 'Recipients' | 'Excluded'>('Path')

  const { data: detail } = useDecision(decisionId || null)
  const isDraft = detail?.decision.status === 'Draft'
  const { data: preview } = usePreview(decisionId || null, isDraft)
  const { data: graph } = useProgramGraph(detail?.decision.program_id)
  const { byId } = useSession()

  // Sync decisionId when query param or decisions list loads
  useEffect(() => {
    if (urlDecision) {
      setDecisionId(urlDecision)
    } else if (!decisionId && decisions.length > 0) {
      const first = decisions.find((d) => d.status === 'Approved' && d.processed)?.decision_id ?? decisions[0]?.decision_id
      if (first) {
        setDecisionId(first)
        setParams({ decision: first }, { replace: true })
      }
    }
  }, [urlDecision, decisions, decisionId, setParams])

  const onSelectDecision = (id: string) => {
    setDecisionId(id)
    setSelectedWork(null)
    setParams({ decision: id })
  }

  // Active decision impacts / exclusions / notifications (preview for drafts, committed for approved)
  const activeImpacts: ImpactItem[] = useMemo(() => {
    if (isDraft) return preview?.impact ?? []
    return detail?.impact ?? []
  }, [isDraft, preview, detail])

  const activeExcluded: ExcludedItem[] = useMemo(() => {
    if (isDraft) return preview?.excluded ?? []
    return detail?.excluded ?? []
  }, [isDraft, preview, detail])

  const activeNotifications: Notification[] = useMemo(() => {
    if (isDraft) return preview?.notifications ?? []
    return detail?.notifications ?? []
  }, [isDraft, preview, detail])

  // Compute connected nodes for path highlighting when a node is clicked
  const { connectedNodeIds, connectedEdgeIds } = useMemo(() => {
    const cNodes = new Set<string>()
    const cEdges = new Set<string>()
    if (!selectedWork || !graph) return { connectedNodeIds: cNodes, connectedEdgeIds: cEdges }

    cNodes.add(selectedWork)

    // Downstream BFS
    const downQueue = [selectedWork]
    const downVisited = new Set<string>([selectedWork])
    while (downQueue.length > 0) {
      const curr = downQueue.shift()!
      for (const edge of graph.edges) {
        if (edge.source === curr) {
          cEdges.add(`${edge.source}-${edge.target}`)
          cNodes.add(edge.target)
          if (!downVisited.has(edge.target)) {
            downVisited.add(edge.target)
            downQueue.push(edge.target)
          }
        }
      }
    }

    // Upstream BFS
    const upQueue = [selectedWork]
    const upVisited = new Set<string>([selectedWork])
    while (upQueue.length > 0) {
      const curr = upQueue.shift()!
      for (const edge of graph.edges) {
        if (edge.target === curr) {
          cEdges.add(`${edge.source}-${edge.target}`)
          cNodes.add(edge.source)
          if (!upVisited.has(edge.source)) {
            upVisited.add(edge.source)
            upQueue.push(edge.source)
          }
        }
      }
    }

    return { connectedNodeIds: cNodes, connectedEdgeIds: cEdges }
  }, [selectedWork, graph])

  // Build DAG Layout
  const layout = useMemo(() => {
    if (!graph) return { nodes: [] as Node[], edges: [] as Edge[] }

    const impacts = new Map(activeImpacts.map((row) => [row.work_id, row]))
    const depths = new Map<string, number>()
    const topoDepth = new Map<string, number>()
    const root = detail?.decision.root_work_id

    // Compute full DAG topological depth so all connected nodes flow left-to-right
    const inDegree = new Map<string, number>()
    const adj = new Map<string, string[]>()
    for (const node of graph.nodes) {
      inDegree.set(node.work_id, 0)
      adj.set(node.work_id, [])
    }
    for (const edge of graph.edges) {
      if (inDegree.has(edge.source) && inDegree.has(edge.target)) {
        adj.get(edge.source)!.push(edge.target)
        inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1)
      }
    }
    const topoQueue: string[] = []
    for (const [wid, deg] of inDegree.entries()) {
      if (deg === 0) {
        topoDepth.set(wid, 0)
        topoQueue.push(wid)
      }
    }
    while (topoQueue.length > 0) {
      const curr = topoQueue.shift()!
      const currDepth = topoDepth.get(curr) ?? 0
      for (const next of adj.get(curr) ?? []) {
        topoDepth.set(next, Math.max(topoDepth.get(next) ?? 0, currDepth + 1))
        const rem = (inDegree.get(next) ?? 1) - 1
        inDegree.set(next, rem)
        if (rem === 0) topoQueue.push(next)
      }
    }

    // Compute BFS depth from root work item when available
    if (root && root !== 'REDACTED') {
      depths.set(root, 0)
      const queue = [root]
      while (queue.length > 0) {
        const current = queue.shift()!
        for (const edge of graph.edges.filter((item) => item.source === current)) {
          const nextDepth = (depths.get(current) ?? 0) + 1
          if (!depths.has(edge.target) || depths.get(edge.target)! > nextDepth) {
            depths.set(edge.target, nextDepth)
            queue.push(edge.target)
          }
        }
      }
    }

    // Filter nodes based on user filter controls
    const visibleGraphNodes = graph.nodes.filter((node) => {
      if (status !== 'all' && node.status !== status) return false
      if (team !== 'all' && node.team !== team) return false
      if (kind !== 'all' && impacts.get(node.work_id)?.kind !== kind) return false
      if (query) {
        const q = query.toLowerCase()
        const text = `${node.work_id} ${node.restricted ? '' : (node.deliverable ?? '')} ${node.restricted ? '' : (node.team ?? '')}`.toLowerCase()
        if (!text.includes(q)) return false
      }
      return true
    })

    const ids = new Set(visibleGraphNodes.map((node) => node.work_id))
    const columnCount = new Map<number, number>()

    // Place work nodes
    const workNodes: Node[] = visibleGraphNodes.map((node) => {
      const impact = impacts.get(node.work_id)
      const depth = impact?.depth ?? depths.get(node.work_id) ?? topoDepth.get(node.work_id) ?? 0
      const row = columnCount.get(depth) ?? 0
      columnCount.set(depth, row + 1)

      const isSelected = selectedWork === node.work_id
      const isHighlighted = selectedWork ? connectedNodeIds.has(node.work_id) : false
      const isDimmed = selectedWork ? !connectedNodeIds.has(node.work_id) : false

      return {
        id: node.work_id,
        type: 'impactNode',
        position: { x: depth * 280, y: row * 130 },
        data: {
          node,
          impact,
          isSelected,
          isHighlighted,
          isDimmed,
        },
      }
    })

    let nodes = workNodes

    // Program graph edges with clear visible colors and markers
    let edges: Edge[] = graph.edges
      .filter((edge) => ids.has(edge.source) && ids.has(edge.target))
      .map((edge) => {
        const edgeId = `${edge.source}-${edge.target}`
        const isHighlighted = selectedWork ? connectedEdgeIds.has(edgeId) : false
        const isDimmed = selectedWork ? !connectedEdgeIds.has(edgeId) : false
        const srcImpact = impacts.get(edge.source)
        const tgtImpact = impacts.get(edge.target)
        const isDirect = srcImpact?.kind === 'root' || tgtImpact?.kind === 'direct'
        const isIndirect = tgtImpact?.kind === 'indirect'

        const stroke = isHighlighted
          ? '#2563eb'
          : isDirect
          ? '#3b82f6'
          : isIndirect
          ? '#8b5cf6'
          : '#94a3b8'

        return {
          id: edgeId,
          source: edge.source,
          target: edge.target,
          type: 'smoothstep',
          markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
          style: {
            stroke,
            strokeWidth: isHighlighted ? 2.5 : 1.75,
            opacity: isDimmed ? 0.25 : 1,
          },
        }
      })

    // If "+ People" layer is toggled, add Owner and Team nodes
    if (showPeople) {
      const maxWorkX = Math.max(0, ...[...depths.values(), ...topoDepth.values(), ...activeImpacts.map((i) => i.depth)])
      const owners = new Set(visibleGraphNodes.flatMap((node) => (!node.restricted && node.owner_id ? [node.owner_id] : [])))
      const teams = new Set([...owners].flatMap((ownerId) => (byId[ownerId]?.team ? [byId[ownerId].team] : [])))

      const ownerRows = [...owners].map((ownerId, index): Node => ({
        id: `person:${ownerId}`,
        targetPosition: Position.Left,
        sourcePosition: Position.Right,
        position: { x: (maxWorkX + 1) * 280, y: index * 90 },
        data: {
          label: (
            <div className="min-w-36 rounded-lg border border-ws-200 bg-white p-2.5 shadow-sm text-left">
              <strong className="text-xs text-ws-900">{byId[ownerId]?.employee_id ?? ownerId}</strong>
              <p className="text-[10px] text-ws-500">{byId[ownerId]?.role ?? 'Employee'}</p>
              <p className="text-[10px] font-medium text-brand-700">{byId[ownerId]?.team ?? ''}</p>
            </div>
          ),
        },
      }))

      const teamRows = [...teams].map((name, index): Node => ({
        id: `team:${name}`,
        targetPosition: Position.Left,
        position: { x: (maxWorkX + 2) * 280, y: index * 90 },
        data: {
          label: (
            <div className="min-w-36 rounded-lg border border-ws-200 bg-ws-50 p-2.5 shadow-sm text-left">
              <strong className="text-xs text-ws-800">{name}</strong>
              <p className="text-[10px] text-ws-500 uppercase font-medium">Department</p>
            </div>
          ),
        },
      }))

      const ownerEdges = visibleGraphNodes.flatMap((node) =>
        !node.restricted && node.owner_id && ids.has(node.work_id)
          ? [
              {
                id: `${node.work_id}-person-${node.owner_id}`,
                source: node.work_id,
                target: `person:${node.owner_id}`,
                type: 'smoothstep',
                style: { stroke: '#cbd5e1', strokeDasharray: '4 4' },
              },
            ]
          : []
      )

      const teamEdges = [...owners].flatMap((ownerId) =>
        byId[ownerId]?.team
          ? [
              {
                id: `person-${ownerId}-team-${byId[ownerId].team}`,
                source: `person:${ownerId}`,
                target: `team:${byId[ownerId].team}`,
                type: 'smoothstep',
                style: { stroke: '#e2e8f0', strokeDasharray: '4 4' },
              },
            ]
          : []
      )

      nodes = [...nodes, ...ownerRows, ...teamRows]
      edges = [...edges, ...ownerEdges, ...teamEdges]
    }

    return { nodes, edges }
  }, [graph, activeImpacts, detail, selectedWork, connectedNodeIds, connectedEdgeIds, status, team, kind, query, showPeople, byId])

  // Filtered dropdown categories
  const approvedDecisions = decisions.filter((d) => d.status === 'Approved' && d.processed)
  const draftDecisions = decisions.filter((d) => d.status === 'Draft')

  // Selected node details
  const selectedNode = graph?.nodes.find((n) => n.work_id === selectedWork)
  const selectedImpact = activeImpacts.find((item) => item.work_id === selectedWork)

  // Recipients count
  const notifiedRecipientsCount = detail?.recipients?.length ?? activeNotifications.length

  const metrics = [
    ['Items impacted', activeImpacts.length],
    ['Direct', activeImpacts.filter((x) => x.kind === 'direct').length],
    ['Indirect', activeImpacts.filter((x) => x.kind === 'indirect').length],
    ['Closed traversed', activeImpacts.filter((x) => x.work_status === 'Closed').length],
    ['Recipients', notifiedRecipientsCount],
    ['Redacted notices', activeNotifications.filter((x) => x.content.redacted).length],
  ] as const

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ws-900">Impact Explorer</h1>
          <p className="mt-1 text-sm text-ws-500">
            Interactive dependency DAG overlaid with decision impact propagation.
          </p>
        </div>
        {decisionId && (
          <Link
            to={`/decisions?decision=${encodeURIComponent(decisionId)}`}
            className="text-xs font-semibold text-brand-700 hover:underline"
          >
            Open in Decisions Drawer →
          </Link>
        )}
      </div>

      {/* Control Filters Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Decision"
          className={`${selectClass} min-w-80`}
          value={decisionId}
          onChange={(e) => onSelectDecision(e.target.value)}
        >
          <option value="">Choose a decision…</option>
          {approvedDecisions.length > 0 && (
            <optgroup label="Approved &amp; Processed">
              {approvedDecisions.map((d) => (
                <option key={d.decision_id} value={d.decision_id}>
                  {d.decision_id} · {d.decision_type} ({d.program_id})
                </option>
              ))}
            </optgroup>
          )}
          {draftDecisions.length > 0 && (
            <optgroup label="Draft Decisions (Live Preview)">
              {draftDecisions.map((d) => (
                <option key={d.decision_id} value={d.decision_id}>
                  {d.decision_id} · Draft ({d.program_id}) [Preview]
                </option>
              ))}
            </optgroup>
          )}
        </select>

        <input
          aria-label="Search graph"
          className={inputClass}
          placeholder="Search work items…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <select
          aria-label="Team filter"
          className={selectClass}
          value={team}
          onChange={(e) => setTeam(e.target.value)}
        >
          <option value="all">All teams</option>
          {[...new Set(graph?.nodes.flatMap((x) => (!x.restricted && x.team ? [x.team] : [])) ?? [])].map((x) => (
            <option key={x} value={x}>{x}</option>
          ))}
        </select>

        <select
          aria-label="Status filter"
          className={selectClass}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="Open">Open</option>
          <option value="Closed">Closed</option>
        </select>

        <select
          aria-label="Impact kind"
          className={selectClass}
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="all">All kinds</option>
          <option value="root">Root</option>
          <option value="direct">Direct</option>
          <option value="indirect">Indirect</option>
        </select>

        <label className="flex items-center gap-1.5 text-xs font-medium text-ws-700 bg-white border border-ws-200 rounded-lg px-2.5 py-2 cursor-pointer hover:bg-ws-50">
          <input
            type="checkbox"
            checked={showPeople}
            onChange={(e) => setShowPeople(e.target.checked)}
            className="rounded text-brand-600 focus:ring-brand-500"
          />
          + People layer
        </label>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setQuery('')
            setTeam('all')
            setStatus('all')
            setKind('all')
            setSelectedWork(null)
          }}
        >
          Reset filters
        </Button>
      </div>

      {/* Reversal or Draft Notice Banner */}
      {detail?.decision.status === 'Reversed' && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 font-medium flex items-center justify-between">
          <span>Same scope as reversed decision {detail.reverses ?? detail.decision.reverses_id} (Rule R5). All prior actions reconciled.</span>
          <span className="font-semibold uppercase tracking-wider">Reversed</span>
        </div>
      )}
      {isDraft && (
        <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs text-brand-900 font-medium flex items-center justify-between">
          <span>Live impact preview for draft {detail?.decision.decision_id}. Zero notifications or DB changes committed.</span>
          <span className="font-semibold uppercase tracking-wider">Draft Preview</span>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {metrics.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-ws-200 bg-white p-3.5 shadow-sm">
            <p className="text-xs text-ws-500 font-medium">{label}</p>
            <strong className="mt-1 block text-2xl font-bold text-ws-900">{value}</strong>
          </div>
        ))}
      </div>

      {/* Main Graph & Inspector Grid */}
      {!decisionId ? (
        <div className="rounded-xl border border-ws-200 bg-white p-16 text-center text-sm text-ws-500 shadow-sm">
          No decision selected. Choose an approved decision or draft above to inspect its impact DAG.
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
          {/* React Flow Graph Canvas */}
          <div className="h-[620px] overflow-hidden rounded-xl border border-ws-200 bg-white shadow-sm relative">
            <ReactFlowProvider>
              <ReactFlow
                nodes={layout.nodes}
                edges={layout.edges}
                nodeTypes={nodeTypes}
                onNodeClick={(_, node) => {
                  if (node.id.startsWith('person:') || node.id.startsWith('team:')) return
                  setSelectedWork(node.id)
                }}
                onPaneClick={() => setSelectedWork(null)}
                fitView
                fitViewOptions={{ padding: 0.2 }}
                minZoom={0.2}
                maxZoom={1.8}
                proOptions={{ hideAttribution: true }}
              >
                <Background color="#cbd5e1" gap={16} />
                <Controls position="top-left" />
                <FitViewOnChange trigger={`${decisionId}:${layout.nodes.length}:${layout.edges.length}:${showPeople}`} />
                <MiniMap
                  nodeStrokeColor="#94a3b8"
                  nodeColor={(n) => (n.id === selectedWork ? '#2563eb' : '#e2e8f0')}
                  maskColor="rgba(241, 245, 249, 0.6)"
                />
              </ReactFlow>
            </ReactFlowProvider>

            {/* Quick legend overlay */}
            <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm border border-ws-200 rounded-lg p-2 text-[10px] text-ws-600 space-y-1 shadow-sm">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-600"></span>
                <span>Root item</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-blue-500"></span>
                <span>Direct dependency</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-purple-500"></span>
                <span>Indirect dependency</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded border border-dashed border-amber-500 bg-amber-50"></span>
                <span>Closed traversed (R3)</span>
              </div>
            </div>
          </div>

          {/* Side Inspector Details Panel */}
          <aside className="space-y-4 rounded-xl border border-ws-200 bg-white p-4 shadow-sm">
            <div>
              <h2 className="text-sm font-semibold text-ws-900">
                {selectedWork ? 'Selected Work Item' : 'Decision Scope'}
              </h2>
              <p className="text-xs text-ws-500 mt-0.5">
                {selectedWork ? 'Inspecting node in dependency DAG' : 'Click any node on the graph to inspect details'}
              </p>
            </div>

            {selectedWork && selectedNode ? (
              <div className="space-y-3 rounded-lg border border-ws-100 bg-ws-50/50 p-3 text-xs">
                <div>
                  <div className="flex items-center justify-between">
                    <strong className="text-sm font-bold text-ws-900">{selectedWork}</strong>
                    <StatusBadge size="sm">{selectedNode.status}</StatusBadge>
                  </div>
                  <p className="mt-1 font-medium text-ws-700">
                    {selectedNode.restricted ? <Redacted /> : (selectedNode.deliverable ?? 'Deliverable')}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-ws-100 text-[11px]">
                  <div>
                    <span className="text-ws-400">Owner:</span>{' '}
                    <strong>{selectedNode.restricted ? '—' : (selectedNode.owner_id ?? 'Unassigned')}</strong>
                  </div>
                  <div>
                    <span className="text-ws-400">Team:</span>{' '}
                    <strong>{selectedNode.restricted ? '—' : (selectedNode.team ?? '—')}</strong>
                  </div>
                </div>

                {selectedImpact && (
                  <div className="pt-2 border-t border-ws-100 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-ws-500">Impact Role:</span>
                      <span className="font-semibold uppercase text-brand-700 text-[10px]">
                        {selectedImpact.kind} · Depth {selectedImpact.depth}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-ws-500">Notification:</span>
                      <span className={selectedImpact.notify_owner ? 'text-brand-700 font-medium' : 'text-amber-700 font-medium'}>
                        {selectedImpact.notify_owner ? 'Owner notified' : 'Closed traversed (R3)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-ws-500 block mb-0.5">Rule propagation:</span>
                      <p className="text-[10px] text-ws-700 bg-white p-1.5 rounded border border-ws-200">
                        {selectedImpact.reason}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {/* Supporting Tabs (Path / Recipients / Excluded) */}
            <div className="space-y-3 pt-2 border-t border-ws-100">
              <div className="flex border-b border-ws-200">
                {(['Path', 'Recipients', 'Excluded'] as const).map((name) => (
                  <button
                    key={name}
                    className={`pb-1.5 px-2.5 text-xs font-semibold transition-colors ${
                      tab === name
                        ? 'border-b-2 border-brand-600 text-brand-700'
                        : 'text-ws-500 hover:text-ws-800'
                    }`}
                    onClick={() => setTab(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>

              {tab === 'Path' && (
                <div className="text-xs space-y-2">
                  <p className="text-ws-500 font-medium">Downstream Propagation Path:</p>
                  {selectedImpact ? (
                    <div className="rounded-lg bg-ws-50 p-2.5 border border-ws-200 font-mono text-[11px] text-ws-800 break-all leading-relaxed">
                      {selectedImpact.path.join(' → ')}
                    </div>
                  ) : (
                    <p className="text-ws-400 italic">Select an impacted node to view its root path.</p>
                  )}
                </div>
              )}

              {tab === 'Recipients' && (
                <div className="text-xs space-y-2">
                  <p className="text-ws-500 font-medium">Notified Stakeholders ({activeNotifications.length}):</p>
                  {activeNotifications.length === 0 ? (
                    <p className="text-ws-400 italic">
                      {detail?.decision.visibility === 'Confidential'
                        ? 'Recipient list is restricted under Rule R4.'
                        : 'No recipients generated.'}
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {activeNotifications.map((n) => (
                        <div key={n.notification_id} className="rounded border border-ws-100 p-2 bg-white flex items-center justify-between">
                          <span className="font-semibold text-ws-800">{n.recipient_id}</span>
                          <div className="flex items-center gap-1">
                            <StatusBadge size="sm">{n.status}</StatusBadge>
                            {n.content.redacted && (
                              <span className="text-[9px] bg-warning-100 text-warning-800 rounded px-1">Redacted</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'Excluded' && (
                <div className="text-xs space-y-2">
                  <p className="text-ws-500 font-medium">Excluded Work Items ({activeExcluded.length}):</p>
                  {activeExcluded.length === 0 ? (
                    <p className="text-ws-400 italic">No excluded items in this program.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {activeExcluded.map((x, i) => (
                        <div key={x.work_id ?? i} className="rounded border border-ws-100 p-2 bg-white">
                          <strong className="text-ws-900 block">{x.work_id}</strong>
                          <p className="text-[10px] text-ws-500 mt-0.5">{x.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}

export default ImpactExplorer
