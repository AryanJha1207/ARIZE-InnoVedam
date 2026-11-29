import React, { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ReactFlow, ReactFlowProvider, Background, Controls, MiniMap, MarkerType, type Edge, type Node } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Button } from '@/components/ui/Button'
import { Redacted } from '@/components/ui/Redacted'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useDecisions, useDecision, useProgramGraph } from '@/state/hooks'
import { useSession } from '@/state/user'
import type { GraphNode } from '@/types'

const inputClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800'
const selectClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800'

const ImpactExplorer: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const { data: decisions = [] } = useDecisions()
  const initial = params.get('decision') ?? decisions.find((d) => d.status === 'Approved' && d.processed)?.decision_id ?? ''
  const [decisionId, setDecisionId] = useState(initial)
  const [query, setQuery] = useState('')
  const [team, setTeam] = useState('all')
  const [status, setStatus] = useState('all')
  const [kind, setKind] = useState('all')
  const [showPeople, setShowPeople] = useState(false)
  const [selectedWork, setSelectedWork] = useState<string | null>(null)
  const [tab, setTab] = useState('Recipients')
  const { data: detail } = useDecision(decisionId || null)
  const { data: graph } = useProgramGraph(detail?.decision.program_id)
  const { byId } = useSession()
  const onSelectDecision = (id: string) => { setDecisionId(id); setSelectedWork(null); const next = new URLSearchParams(params); next.set('decision', id); setParams(next) }

  const layout = useMemo(() => {
    if (!graph) return { nodes: [] as Node[], edges: [] as Edge[], work: [] as GraphNode[] }
    const impacts = new Map(detail?.impact.map((row) => [row.work_id, row]) ?? [])
    const depths = new Map<string, number>()
    const root = detail?.decision.root_work_id
    if (root && root !== 'REDACTED') {
      depths.set(root, 0)
      const queue = [root]
      while (queue.length) {
        const current = queue.shift()!
        for (const edge of graph.edges.filter((item) => item.source === current)) {
          const nextDepth = (depths.get(current) ?? 0) + 1
          if (!depths.has(edge.target) || depths.get(edge.target)! > nextDepth) { depths.set(edge.target, nextDepth); queue.push(edge.target) }
        }
      }
    }
    const visibleGraphNodes = graph.nodes.filter((node) => (status === 'all' || node.status === status) && (team === 'all' || node.team === team) && (kind === 'all' || impacts.get(node.work_id)?.kind === kind) && (!query || `${node.work_id} ${node.restricted ? '' : node.deliverable ?? ''} ${node.restricted ? '' : node.team ?? ''}`.toLowerCase().includes(query.toLowerCase())))
    const ids = new Set(visibleGraphNodes.map((node) => node.work_id))
    const columnCount = new Map<number, number>()
    const workNodes: Node[] = visibleGraphNodes.map((node) => {
      const impact = impacts.get(node.work_id)
      const depth = impact?.depth ?? depths.get(node.work_id) ?? 0
      const row = columnCount.get(depth) ?? 0
      columnCount.set(depth, row + 1)
      return { id: node.work_id, position: { x: depth * 260, y: row * 112 }, data: { label: <div className={`min-w-48 rounded-lg border bg-white p-3 shadow-sm ${impact?.notify_owner === false ? 'border-dashed border-warning-500' : 'border-ws-200'}`}><div className="flex items-center justify-between gap-2"><strong>{node.restricted ? 'Restricted' : node.work_id}</strong>{impact && <span className="text-xs text-ws-500">{impact.kind}</span>}</div><p className="mt-1 max-w-56 truncate text-xs text-ws-600">{node.restricted ? 'Restricted' : node.deliverable ?? 'Work item'}</p><div className="mt-2 flex gap-2 text-[11px] text-ws-500"><span>{node.status}</span>{impact && <span>depth {impact.depth}</span>}</div></div> } }
    })
    let nodes = workNodes
    let edges: Edge[] = graph.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)).map((edge) => ({ id: `${edge.source}-${edge.target}`, source: edge.source, target: edge.target, markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: 'var(--ws-400)' } }))
    if (showPeople) {
      const owners = new Set(visibleGraphNodes.flatMap((node) => node.restricted || !node.owner_id ? [] : [node.owner_id]))
      const teams = new Set([...owners].flatMap((ownerId) => byId[ownerId]?.team ? [byId[ownerId].team] : []))
      const ownerRows = [...owners].map((ownerId, index): Node => ({ id: `person:${ownerId}`, position: { x: (Math.max(0, ...depths.values()) + 1) * 260, y: index * 108 }, data: { label: <div className="min-w-40 rounded-lg border border-ws-200 bg-white p-3"><strong>{byId[ownerId]?.employee_id ?? ownerId}</strong><p className="text-xs text-ws-500">{byId[ownerId]?.role ?? ''}</p></div> } }))
      const teamRows = [...teams].map((name, index): Node => ({ id: `team:${name}`, position: { x: (Math.max(0, ...depths.values()) + 2) * 260, y: index * 108 }, data: { label: <div className="min-w-40 rounded-lg border border-ws-200 bg-ws-50 p-3"><strong>{name}</strong><p className="text-xs text-ws-500">Team</p></div> } }))
      const ownerEdges = visibleGraphNodes.flatMap((node) => !node.restricted && node.owner_id && ids.has(node.work_id) ? [{ id: `${node.work_id}-person-${node.owner_id}`, source: node.work_id, target: `person:${node.owner_id}`, style: { stroke: 'var(--ws-300)' } }] : [])
      const teamEdges = [...owners].flatMap((ownerId) => byId[ownerId]?.team ? [{ id: `person-${ownerId}-team-${byId[ownerId].team}`, source: `person:${ownerId}`, target: `team:${byId[ownerId].team}`, style: { stroke: 'var(--ws-300)' } }] : [])
      nodes = [...nodes, ...ownerRows, ...teamRows]
      edges = [...edges, ...ownerEdges, ...teamEdges]
    }
    return { nodes, edges, work: visibleGraphNodes }
  }, [graph, detail, query, team, status, kind, showPeople, byId])

  const selected = detail?.impact.find((item) => item.work_id === selectedWork)
  const graphNode = graph?.nodes.find((item) => item.work_id === selectedWork)
  const approved = decisions.filter((d) => d.status === 'Approved' && d.processed)
  const drafts = decisions.filter((d) => d.status === 'Draft')
  const restricted = detail?.decision.visibility === 'Confidential' && detail.decision.root_work_id === 'REDACTED'
  const metrics = [
    ['Items impacted', detail?.impact.length ?? 0], ['Direct', detail?.impact.filter((x) => x.kind === 'direct').length ?? 0], ['Indirect', detail?.impact.filter((x) => x.kind === 'indirect').length ?? 0], ['Closed traversed', detail?.impact.filter((x) => x.work_status === 'Closed').length ?? 0], ['Recipients', detail?.recipients.length ?? 0], ['Redacted notices', detail?.notifications.filter((x) => x.content.redacted).length ?? 0],
  ] as const

  return <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
    <div><h1 className="text-2xl font-semibold text-ws-900">Impact Explorer</h1><p className="mt-1 text-sm text-ws-500">Program dependencies with the selected decision scope.</p></div>
    <div className="flex flex-wrap gap-2"><select aria-label="Decision" className={`${selectClass} min-w-72`} value={decisionId} onChange={(e) => onSelectDecision(e.target.value)}><option value="">Choose a decision</option>{approved.map((d) => <option key={d.decision_id} value={d.decision_id}>{d.decision_id} · {d.decision_type}</option>)}{drafts.map((d) => <option key={d.decision_id} value={d.decision_id}>{d.decision_id} · Preview</option>)}</select><input aria-label="Search graph" className={inputClass} placeholder="Search work items" value={query} onChange={(e) => setQuery(e.target.value)} /><select aria-label="Team filter" className={selectClass} value={team} onChange={(e) => setTeam(e.target.value)}><option value="all">All teams</option>{[...new Set(graph?.nodes.flatMap((x) => x.restricted || !x.team ? [] : [x.team]) ?? [])].map((x) => <option key={x}>{x}</option>)}</select><select aria-label="Status filter" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">Open and closed</option><option>Open</option><option>Closed</option></select><select aria-label="Impact kind" className={selectClass} value={kind} onChange={(e) => setKind(e.target.value)}><option value="all">All kinds</option><option value="root">Root</option><option value="direct">Direct</option><option value="indirect">Indirect</option></select><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showPeople} onChange={(e) => setShowPeople(e.target.checked)} />+ People</label><Button variant="secondary" onClick={() => { setQuery(''); setTeam('all'); setStatus('all'); setKind('all'); setSelectedWork(null) }}>Reset</Button></div>
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">{metrics.map(([label, value]) => <div key={label} className="rounded-xl border border-ws-200 bg-white p-3"><p className="text-xs text-ws-500">{label}</p><strong className="text-xl">{value}</strong></div>)}</div>
    {!decisionId ? <div className="rounded-xl border border-ws-200 bg-white p-12 text-center text-sm text-ws-500">No decision selected. Choose an approved decision or a draft preview.</div> : detail?.decision.status === 'Draft' ? <div className="rounded-xl border border-ws-200 bg-white p-12 text-center text-sm text-ws-600">This draft has no impact analysis. Open Decisions and preview impact first.</div> : restricted && detail?.impact.length === 0 ? <div className="rounded-xl border border-ws-200 bg-white p-12 text-center text-sm text-ws-600">Nothing in this decision is assigned to you.</div> : <div className="grid gap-4 xl:grid-cols-[1fr_300px]"><div className="h-[580px] overflow-hidden rounded-xl border border-ws-200 bg-white"><ReactFlowProvider><ReactFlow nodes={layout.nodes} edges={layout.edges} onNodeClick={(_, node) => setSelectedWork(node.id)} onPaneClick={() => setSelectedWork(null)} fitView minZoom={0.3} maxZoom={1.8} proOptions={{ hideAttribution: true }}><Background /><Controls /><MiniMap /></ReactFlow></ReactFlowProvider></div><aside className="space-y-4 rounded-xl border border-ws-200 bg-white p-4"><h2 className="font-semibold">{selectedWork ? 'Selected work item' : 'Decision scope'}</h2>{selectedWork ? graphNode?.restricted ? <Redacted /> : <><p><strong>{selectedWork}</strong> · {graphNode?.deliverable}</p><p>{graphNode?.team} · {graphNode?.status}</p>{selected && <><StatusBadge>{selected.kind}</StatusBadge><p>Depth {selected.depth} · {selected.path.join(' → ')}</p><p>{selected.reason}</p><p>{selected.notify_owner ? 'Owner notified' : 'Closed item traversed; owner not notified (R3)'}</p></>}</> : <p className="text-sm text-ws-500">Select a node to inspect its returned impact details.</p>}<div className="space-y-2">{['Recipients', 'Excluded', 'Path'].map((name) => <button key={name} className={`mr-2 rounded px-2 py-1 text-xs ${tab === name ? 'bg-brand-100 text-brand-700' : 'bg-ws-100'}`} onClick={() => setTab(name)}>{name}</button>)}{tab === 'Recipients' && detail?.notifications.map((n) => <p key={n.notification_id} className="border-b border-ws-100 py-2 text-xs">{n.recipient_id} · {n.status}{n.content.redacted ? ' · Redacted' : ''}</p>)}{tab === 'Excluded' && detail?.excluded.map((x) => <p key={x.work_id} className="border-b border-ws-100 py-2 text-xs">{x.work_id} · {x.reason}</p>)}{tab === 'Path' && <p className="text-xs">{selected?.path.join(' → ') ?? 'Select an impacted node.'}</p>}</div>{detail?.decision.status === 'Reversed' && <p className="rounded bg-warning-50 p-2 text-xs">Same scope as {detail.reverses ?? detail.decision.reverses_id} (R5).</p>}</aside></div>}
  </div>
}

export default ImpactExplorer
