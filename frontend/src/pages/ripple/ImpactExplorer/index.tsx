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
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { ArrowDownUp, ArrowLeftRight, Link2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Redacted } from '@/components/ui/Redacted'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useDecisions, useDecision, usePreview, useProgramGraph } from '@/state/hooks'
import { useSession } from '@/state/user'
import { useRippleToast } from '@/context/toast'
import { computeLayeredGraphLayout, simulateImpactBFS, type LayoutDirection } from '@/lib/graphLayout'
import type { GraphEdge, GraphNode, ImpactItem, Notification, ExcludedItem } from '@/types'

const inputClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500'
const selectClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500'

interface ImpactNodeData extends Record<string, unknown> {
  node: GraphNode
  impact?: ImpactItem
  isSelected: boolean
  isHighlighted: boolean
  isDimmed: boolean
  direction: LayoutDirection
}

// Custom Node component with dynamic handles for LR or TB layout
const ImpactNodeComponent: React.FC<NodeProps<Node<ImpactNodeData>>> = ({ data }) => {
  const { node, impact, isSelected, isHighlighted, isDimmed, direction } = data
  const isNotifyAvoided = impact?.notify_owner === false
  const targetPos = direction === 'TB' ? Position.Top : Position.Left
  const sourcePos = direction === 'TB' ? Position.Bottom : Position.Right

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
        position={targetPos}
        className="!w-2.5 !h-2.5 !bg-ws-400 !border-2 !border-white hover:!bg-brand-600"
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
        position={sourcePos}
        className="!w-2.5 !h-2.5 !bg-ws-400 !border-2 !border-white hover:!bg-brand-600"
      />
    </div>
  )
}

interface DecisionNodeData extends Record<string, unknown> {
  decisionId: string
  decisionType: string
  status: string
  direction: LayoutDirection
}

const DecisionNodeComponent: React.FC<NodeProps<Node<DecisionNodeData>>> = ({ data }) => {
  const sourcePos = data.direction === 'TB' ? Position.Bottom : Position.Right
  return (
    <div className="min-w-48 max-w-56 rounded-xl border-2 border-brand-500 bg-brand-50/90 p-3 shadow-sm text-left">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-brand-700">Decision</span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
          data.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
          data.status === 'Reversed' ? 'bg-rose-100 text-rose-800' :
          'bg-amber-100 text-amber-800'
        }`}>
          {data.status}
        </span>
      </div>
      <p className="mt-1 text-xs font-bold text-ws-900">{data.decisionId}</p>
      <p className="text-[11px] text-ws-600 truncate">{data.decisionType}</p>
      <Handle
        type="source"
        position={sourcePos}
        className="!w-2.5 !h-2.5 !bg-brand-600 !border-2 !border-white"
      />
    </div>
  )
}

const nodeTypes = {
  impactNode: ImpactNodeComponent,
  decisionNode: DecisionNodeComponent,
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
  const urlWork = params.get('work')
  const [decisionId, setDecisionId] = useState(urlDecision ?? '')
  const [query, setQuery] = useState('')
  const [team, setTeam] = useState('all')
  const [status, setStatus] = useState('all')
  const [kind, setKind] = useState('all')
  const [viewMode, setViewMode] = useState<'impact' | 'full'>('impact')
  const [showPeople, setShowPeople] = useState(false)
  const [layoutDir, setLayoutDir] = useState<LayoutDirection>('LR')
  const [editLinks, setEditLinks] = useState(false)
  const [customEdges, setCustomEdges] = useState<GraphEdge[]>([])
  const [removedEdgeKeys, setRemovedEdgeKeys] = useState<Set<string>>(new Set())
  const [selectedWork, setSelectedWork] = useState<string | null>(null)
  const [tab, setTab] = useState<'Path' | 'Recipients' | 'Excluded'>('Path')

  const { data: detail } = useDecision(decisionId || null)
  const isDraft = detail?.decision.status === 'Draft'
  const { data: preview } = usePreview(decisionId || null, isDraft)
  const { data: graph } = useProgramGraph(detail?.decision.program_id)
  const { byId } = useSession()
  const toast = useRippleToast()

  // Sync decisionId and selectedWork when query params or decisions list load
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
    if (urlWork) {
      setSelectedWork(urlWork)
    }
  }, [urlDecision, urlWork, decisions, decisionId, setParams])

  const onSelectDecision = (id: string) => {
    setDecisionId(id)
    setSelectedWork(null)
    setCustomEdges([])
    setRemovedEdgeKeys(new Set())
    setParams({ decision: id })
  }

  // Merge base graph edges with interactive simulated links
  const effectiveEdges: GraphEdge[] = useMemo(() => {
    if (!graph) return []
    const base = graph.edges.filter((e) => !removedEdgeKeys.has(`${e.source}-${e.target}`))
    const existingKeys = new Set(base.map((e) => `${e.source}-${e.target}`))
    const added = customEdges.filter((e) => !existingKeys.has(`${e.source}-${e.target}`))
    return [...base, ...added]
  }, [graph, customEdges, removedEdgeKeys])

  const customEdgeKeys = useMemo(
    () => new Set(customEdges.map((e) => `${e.source}-${e.target}`)),
    [customEdges],
  )
  const hasSimulatedLinks = customEdges.length > 0 || removedEdgeKeys.size > 0

  // Active decision impacts / exclusions / notifications (live BFS recompute when links are edited)
  const activeImpacts: ImpactItem[] = useMemo(() => {
    if (hasSimulatedLinks && graph && detail?.decision.root_work_id && detail.decision.root_work_id !== 'REDACTED') {
      return simulateImpactBFS(detail.decision.root_work_id, graph.nodes, effectiveEdges)
    }
    if (isDraft) return preview?.impact ?? []
    return detail?.impact ?? []
  }, [hasSimulatedLinks, graph, detail, effectiveEdges, isDraft, preview])

  const activeExcluded: ExcludedItem[] = useMemo(() => {
    if (isDraft) return preview?.excluded ?? []
    return detail?.excluded ?? []
  }, [isDraft, preview, detail])

  const activeNotifications: Notification[] = useMemo(() => {
    // Drafts have not been approved yet, so zero notifications have been delivered.
    if (isDraft) return []
    return detail?.notifications ?? []
  }, [isDraft, detail])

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
      for (const edge of effectiveEdges) {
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
      for (const edge of effectiveEdges) {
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
  }, [selectedWork, graph, effectiveEdges])

  // Build Dynamic Layered DAG Layout
  const layout = useMemo(() => {
    if (!graph) return { nodes: [] as Node[], edges: [] as Edge[] }

    const impacts = new Map(activeImpacts.map((row) => [row.work_id, row]))
    const depths = new Map<string, number>()
    for (const item of activeImpacts) {
      depths.set(item.work_id, item.depth)
    }

    // Filter nodes based on viewMode ('impact' shows only impacted chain; 'full' shows entire program)
    const visibleGraphNodes = graph.nodes.filter((node) => {
      if (viewMode === 'impact' && impacts.size > 0 && !impacts.has(node.work_id)) return false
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
    const visibleEdges = effectiveEdges.filter((edge) => ids.has(edge.source) && ids.has(edge.target))
    const positioned = computeLayeredGraphLayout(visibleGraphNodes, visibleEdges, layoutDir, depths)

    // Place work nodes
    const workNodes: Node[] = visibleGraphNodes.map((node) => {
      const impact = impacts.get(node.work_id)
      const pos = positioned.get(node.work_id) ?? { x: 0, y: 0, layer: 0 }

      const isSelected = selectedWork === node.work_id
      const isHighlighted = selectedWork ? connectedNodeIds.has(node.work_id) : false
      const isDimmed = selectedWork ? !connectedNodeIds.has(node.work_id) : false

      return {
        id: node.work_id,
        type: 'impactNode',
        position: { x: pos.x, y: pos.y },
        data: {
          node,
          impact,
          isSelected,
          isHighlighted,
          isDimmed,
          direction: layoutDir,
        },
      }
    })

    let nodes = workNodes

    // Program graph edges with clear visible colors, animation on active ripple, and simulated link badges
    let edges: Edge[] = visibleEdges.map((edge) => {
      const edgeId = `${edge.source}-${edge.target}`
      const isCustom = customEdgeKeys.has(edgeId)
      const isHighlighted = selectedWork ? connectedEdgeIds.has(edgeId) : false
      const isDimmed = selectedWork ? !connectedEdgeIds.has(edgeId) : false
      const srcImpact = impacts.get(edge.source)
      const tgtImpact = impacts.get(edge.target)
      const isDirect = srcImpact?.kind === 'root' || tgtImpact?.kind === 'direct'
      const isIndirect = tgtImpact?.kind === 'indirect'

      const stroke = isCustom
        ? '#059669'
        : isHighlighted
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
        animated: Boolean(isDirect || isIndirect || isCustom),
        label: isCustom ? 'simulated link' : undefined,
        labelStyle: isCustom ? { fontSize: 10, fill: '#047857', fontWeight: 600 } : undefined,
        markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
        style: {
          stroke,
          strokeWidth: isHighlighted || isCustom ? 2.5 : 1.75,
          strokeDasharray: isCustom ? '6 3' : undefined,
          opacity: isDimmed ? 0.25 : 1,
        },
      }
    })

    // Show the active decision as a clean origin node linked into its root work item
    if (detail?.decision && detail.decision.root_work_id !== 'REDACTED' && ids.has(detail.decision.root_work_id)) {
      const rootPos = positioned.get(detail.decision.root_work_id) ?? { x: 0, y: 0, layer: 0 }
      const minY = Math.min(...[...positioned.values()].map((p) => p.y), rootPos.y)
      const decNodeId = `decision:${detail.decision.decision_id}`
      const decDirection: LayoutDirection = viewMode === 'full' && layoutDir === 'LR' ? 'TB' : layoutDir
      const decisionNode: Node = {
        id: decNodeId,
        type: 'decisionNode',
        position: viewMode === 'full'
          ? (layoutDir === 'TB' ? { x: rootPos.x - 260, y: rootPos.y } : { x: rootPos.x, y: minY - 145 })
          : (layoutDir === 'TB' ? { x: rootPos.x, y: rootPos.y - 155 } : { x: rootPos.x - 280, y: rootPos.y }),
        data: {
          decisionId: detail.decision.decision_id,
          decisionType: detail.decision.decision_type,
          status: detail.decision.status,
          direction: decDirection,
        },
      }
      const decisionEdge: Edge = {
        id: `dec-${detail.decision.decision_id}-root-${detail.decision.root_work_id}`,
        source: decNodeId,
        target: detail.decision.root_work_id,
        type: 'smoothstep',
        animated: true,
        markerEnd: { type: MarkerType.ArrowClosed, color: '#2563eb' },
        style: { stroke: '#2563eb', strokeWidth: 2 },
      }
      nodes = [decisionNode, ...nodes]
      edges = [decisionEdge, ...edges]
    }

    // If "+ People" layer is toggled, add Owner and Team nodes
    if (showPeople) {
      const maxLayer = Math.max(0, ...[...positioned.values()].map((p) => p.layer))
      const owners = new Set(visibleGraphNodes.flatMap((node) => (!node.restricted && node.owner_id ? [node.owner_id] : [])))
      const teams = new Set([...owners].flatMap((ownerId) => (byId[ownerId]?.team ? [byId[ownerId].team] : [])))

      const ownerRows = [...owners].map((ownerId, index): Node => ({
        id: `person:${ownerId}`,
        targetPosition: layoutDir === 'TB' ? Position.Top : Position.Left,
        sourcePosition: layoutDir === 'TB' ? Position.Bottom : Position.Right,
        position: layoutDir === 'TB'
          ? { x: index * 190, y: (maxLayer + 1) * 190 }
          : { x: (maxLayer + 1) * 310, y: index * 95 },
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
        targetPosition: layoutDir === 'TB' ? Position.Top : Position.Left,
        position: layoutDir === 'TB'
          ? { x: index * 190, y: (maxLayer + 2) * 190 }
          : { x: (maxLayer + 2) * 310, y: index * 95 },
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
  }, [
    graph,
    activeImpacts,
    effectiveEdges,
    customEdgeKeys,
    detail,
    decisions,
    decisionId,
    selectedWork,
    connectedNodeIds,
    connectedEdgeIds,
    status,
    team,
    kind,
    query,
    viewMode,
    showPeople,
    layoutDir,
    byId,
  ])

  const handleConnect = (conn: Connection) => {
    if (!editLinks || !conn.source || !conn.target) return
    if (conn.source === conn.target) return
    if (conn.source.includes(':') || conn.target.includes(':')) return
    const key = `${conn.source}-${conn.target}`
    if (effectiveEdges.some((e) => `${e.source}-${e.target}` === key)) return
    setCustomEdges((prev) => [...prev, { source: conn.source!, target: conn.target! }])
    toast.success('Dependency link added', `${conn.source} → ${conn.target} (live impact updated)`)
  }

  const handleEdgeClick = (edge: Edge) => {
    if (!editLinks) return
    const key = `${edge.source}-${edge.target}`
    if (customEdgeKeys.has(key)) {
      setCustomEdges((prev) => prev.filter((e) => `${e.source}-${e.target}` !== key))
      toast.info('Simulated link removed', `${edge.source} → ${edge.target}`)
    } else if (!edge.source.includes(':') && !edge.target.includes(':')) {
      setRemovedEdgeKeys((prev) => new Set([...prev, key]))
      toast.info('Link hidden in simulation', `${edge.source} → ${edge.target}`)
    }
  }

  // Curate the 10 most important decisions (distinct programs & types, plus any user-created D* or URL-selected decision)
  const curatedDecisions = useMemo(() => {
    const priorityIds = ['B008', 'B010', 'B001', 'B002', 'B005', 'B006', 'B011', 'B021', 'B024', 'B032']
    const byIdMap = new Map(decisions.map((d) => [d.decision_id, d]))
    const picked: typeof decisions = []
    const seen = new Set<string>()

    const add = (d: (typeof decisions)[number] | undefined) => {
      if (d && !seen.has(d.decision_id)) {
        seen.add(d.decision_id)
        picked.push(d)
      }
    }

    // 1. User-created decisions (D001, D002, ...) and active URL decision
    for (const d of decisions) {
      if (d.decision_id.startsWith('D') || d.decision_id === urlDecision) add(d)
    }

    // 2. Priority curated decisions up to 10 total
    for (const id of priorityIds) {
      if (picked.length >= 10) break
      add(byIdMap.get(id))
    }

    // 3. Fill remaining slots with distinct programs if fewer than 10
    const seenPrograms = new Set(picked.map((d) => d.program_id))
    for (const d of decisions) {
      if (picked.length >= 10) break
      if (!seenPrograms.has(d.program_id)) {
        seenPrograms.add(d.program_id)
        add(d)
      }
    }

    return picked
  }, [decisions, urlDecision])

  const approvedDecisions = curatedDecisions.filter((d) => d.status !== 'Draft' && d.processed)
  const draftDecisions = curatedDecisions.filter((d) => d.status === 'Draft')

  // Selected node details
  const selectedNode = graph?.nodes.find((n) => n.work_id === selectedWork)
  const selectedImpact = activeImpacts.find((item) => item.work_id === selectedWork)
  const selectedNotification = selectedWork
    ? activeNotifications.find((n) => n.work_ids.includes(selectedWork))
    : undefined
  const selectedOwner = selectedNode && !selectedNode.restricted && selectedNode.owner_id
    ? byId[selectedNode.owner_id]
    : undefined

  // Recipients count
  const notifiedRecipientsCount = detail?.recipients?.length ?? activeNotifications.length

  const metrics = [
    ['Impacted', activeImpacts.length],
    ['Direct', activeImpacts.filter((x) => x.kind === 'direct').length],
    ['Indirect', activeImpacts.filter((x) => x.kind === 'indirect').length],
    ['Recipients', notifiedRecipientsCount],
  ] as const

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ws-900">Impact Explorer</h1>
          <p className="mt-0.5 text-xs text-ws-500">
            Trace how a decision ripples from its root work item across downstream dependencies.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {decisionId && (
            <Link
              to={`/decisions?decision=${encodeURIComponent(decisionId)}`}
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              Open in Decisions →
            </Link>
          )}
        </div>
      </div>

      {/* Focused Control Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-ws-200 bg-white p-2.5 shadow-sm">
        <select
          aria-label="Decision"
          className={`${selectClass} min-w-64`}
          value={decisionId}
          onChange={(e) => onSelectDecision(e.target.value)}
        >
          <option value="">Choose a decision…</option>
          {approvedDecisions.length > 0 && (
            <optgroup label="Key Decisions (Top 10)">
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

        {/* Impact Path vs Full Program toggle */}
        <div className="inline-flex rounded-lg border border-ws-200 bg-ws-50 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('impact')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              viewMode === 'impact' ? 'bg-white text-ws-900 shadow-xs' : 'text-ws-600 hover:text-ws-900'
            }`}
          >
            Impact Path
          </button>
          <button
            type="button"
            onClick={() => setViewMode('full')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              viewMode === 'full' ? 'bg-white text-ws-900 shadow-xs' : 'text-ws-600 hover:text-ws-900'
            }`}
          >
            Full Program
          </button>
        </div>

        <input
          aria-label="Search graph"
          className={`${inputClass} w-44`}
          placeholder="Search work items…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        {viewMode === 'full' && (
          <>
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
          </>
        )}

        <label className="flex items-center gap-1.5 text-xs font-medium text-ws-700 bg-white border border-ws-200 rounded-lg px-2.5 py-1.5 cursor-pointer hover:bg-ws-50">
          <input
            type="checkbox"
            checked={showPeople}
            onChange={(e) => setShowPeople(e.target.checked)}
            className="rounded text-brand-600 focus:ring-brand-500"
          />
          + Owners
        </label>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setLayoutDir((d) => (d === 'LR' ? 'TB' : 'LR'))}
          title="Toggle graph orientation"
          leadingIcon={layoutDir === 'LR' ? <ArrowDownUp size={13} /> : <ArrowLeftRight size={13} />}
        >
          {layoutDir === 'LR' ? 'Vertical' : 'Horizontal'}
        </Button>

        <Button
          variant={editLinks ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setEditLinks((v) => !v)}
          title="Drag between node handles to simulate new dependency links"
          leadingIcon={<Link2 size={13} />}
        >
          {editLinks ? 'Linking On' : 'Link Nodes'}
        </Button>

        {hasSimulatedLinks && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setCustomEdges([])
              setRemovedEdgeKeys(new Set())
            }}
            leadingIcon={<RotateCcw size={13} />}
          >
            Reset Links
          </Button>
        )}

        {(query || team !== 'all' || status !== 'all' || kind !== 'all' || selectedWork) && (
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
            Reset
          </Button>
        )}
      </div>

      {/* Reversal or Draft Notice Banner */}
      {detail?.decision.status === 'Reversed' && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 font-medium flex items-center justify-between">
          <span>Reversed decision {detail.reverses ?? detail.decision.reverses_id} (Rule R5): prior actions reconciled.</span>
          <span className="font-semibold uppercase tracking-wider">Reversed</span>
        </div>
      )}
      {isDraft && (
        <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs text-brand-900 font-medium flex items-center justify-between">
          <span>Draft preview for {detail?.decision.decision_id} — nothing is committed until approved.</span>
          <span className="font-semibold uppercase tracking-wider">Draft Preview</span>
        </div>
      )}

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {metrics.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between rounded-xl border border-ws-200 bg-white px-4 py-2.5 shadow-sm">
            <span className="text-xs text-ws-500 font-medium">{label}</span>
            <strong className="text-lg font-bold text-ws-900">{value}</strong>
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
                nodesConnectable={editLinks}
                onConnect={handleConnect}
                onEdgeClick={(_, edge) => handleEdgeClick(edge)}
                onNodeClick={(_, node) => {
                  if (node.id.startsWith('decision:')) {
                    onSelectDecision(node.id.replace('decision:', ''))
                    return
                  }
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
                <FitViewOnChange trigger={`${decisionId}:${layout.nodes.length}:${layout.edges.length}:${showPeople}:${viewMode}:${layoutDir}`} />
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
                      <span className="text-ws-500">Decision ID:</span>
                      <strong className="text-ws-800">{decisionId}</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-ws-500">Recipient:</span>
                      <strong className="text-ws-800">
                        {selectedNode.restricted
                          ? 'Restricted'
                          : `${selectedNode.owner_id ?? 'Unassigned'}${selectedOwner ? ` (${selectedOwner.role})` : ''}`}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-ws-500">Notification:</span>
                      <span className={selectedImpact.notify_owner ? 'text-brand-700 font-medium' : 'text-amber-700 font-medium'}>
                        {!selectedImpact.notify_owner
                          ? 'Excluded (R3)'
                          : selectedNotification
                          ? 'Delivered'
                          : isDraft
                          ? 'Pending approval'
                          : 'Not sent'}
                      </span>
                    </div>
                    {selectedNotification && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-ws-500">Viewed:</span>
                          <span className={selectedNotification.viewed_at ? 'text-emerald-700 font-semibold' : 'text-ws-600 font-medium'}>
                            {selectedNotification.viewed_at ? 'Yes' : 'No'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-ws-500">Action:</span>
                          <StatusBadge size="sm">{selectedNotification.status}</StatusBadge>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-ws-500">Last updated:</span>
                          <span className="text-[10px] font-mono text-ws-600">
                            {(selectedNotification.updated_at ?? selectedNotification.created_at ?? '—').slice(0, 19).replace('T', ' ')}
                          </span>
                        </div>
                      </>
                    )}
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
