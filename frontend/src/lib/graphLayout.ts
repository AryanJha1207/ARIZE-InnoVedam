import type { GraphEdge, GraphNode, ImpactItem } from '@/types'

export type LayoutDirection = 'LR' | 'TB'

export interface PositionedNode {
  x: number
  y: number
  layer: number
}

/**
 * Computes a clean layered DAG layout with barycenter crossing minimization
 * and centered column/row alignment for LR or TB orientation.
 */
export function computeLayeredGraphLayout(
  nodes: GraphNode[],
  edges: GraphEdge[],
  direction: LayoutDirection = 'LR',
  preferredDepths?: Map<string, number>,
): Map<string, PositionedNode> {
  const positions = new Map<string, PositionedNode>()
  if (nodes.length === 0) return positions

  const nodeIds = new Set(nodes.map((n) => n.work_id))
  const inDegree = new Map<string, number>()
  const outEdges = new Map<string, string[]>()
  const inEdges = new Map<string, string[]>()

  for (const n of nodes) {
    inDegree.set(n.work_id, 0)
    outEdges.set(n.work_id, [])
    inEdges.set(n.work_id, [])
  }

  for (const e of edges) {
    if (!nodeIds.has(e.source) || !nodeIds.has(e.target) || e.source === e.target) continue
    outEdges.get(e.source)!.push(e.target)
    inEdges.get(e.target)!.push(e.source)
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1)
  }

  // 1. Longest-path topological layering
  const layerOf = new Map<string, number>()
  const queue: string[] = []
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) {
      layerOf.set(id, preferredDepths?.get(id) ?? 0)
      queue.push(id)
    }
  }

  const visited = new Set<string>()
  while (queue.length > 0) {
    const curr = queue.shift()!
    visited.add(curr)
    const currLayer = layerOf.get(curr) ?? 0
    for (const next of outEdges.get(curr) ?? []) {
      const candidate = Math.max(currLayer + 1, preferredDepths?.get(next) ?? 0)
      layerOf.set(next, Math.max(layerOf.get(next) ?? 0, candidate))
      const rem = (inDegree.get(next) ?? 1) - 1
      inDegree.set(next, rem)
      if (rem === 0) queue.push(next)
    }
  }

  // Handle any cyclic/remaining nodes gracefully
  for (const n of nodes) {
    if (!visited.has(n.work_id)) {
      layerOf.set(n.work_id, preferredDepths?.get(n.work_id) ?? 0)
    }
  }

  // 2. Group by layer
  const layers = new Map<number, string[]>()
  for (const n of nodes) {
    const l = layerOf.get(n.work_id) ?? 0
    const bucket = layers.get(l) ?? []
    bucket.push(n.work_id)
    layers.set(l, bucket)
  }

  const sortedLayerKeys = [...layers.keys()].sort((a, b) => a - b)

  // 3. Barycenter ordering (2 forward + 2 backward passes) to minimize edge crossings
  const orderIndex = new Map<string, number>()
  const refreshOrderIndex = () => {
    for (const key of sortedLayerKeys) {
      const list = layers.get(key) ?? []
      list.forEach((id, idx) => orderIndex.set(id, idx))
    }
  }
  refreshOrderIndex()

  for (let pass = 0; pass < 2; pass++) {
    // Forward pass
    for (let i = 1; i < sortedLayerKeys.length; i++) {
      const key = sortedLayerKeys[i]
      const list = layers.get(key) ?? []
      list.sort((a, b) => {
        const predsA = inEdges.get(a) ?? []
        const predsB = inEdges.get(b) ?? []
        const avgA = predsA.length ? predsA.reduce((s, p) => s + (orderIndex.get(p) ?? 0), 0) / predsA.length : (orderIndex.get(a) ?? 0)
        const avgB = predsB.length ? predsB.reduce((s, p) => s + (orderIndex.get(p) ?? 0), 0) / predsB.length : (orderIndex.get(b) ?? 0)
        return avgA - avgB
      })
      refreshOrderIndex()
    }
    // Backward pass
    for (let i = sortedLayerKeys.length - 2; i >= 0; i--) {
      const key = sortedLayerKeys[i]
      const list = layers.get(key) ?? []
      list.sort((a, b) => {
        const succA = outEdges.get(a) ?? []
        const succB = outEdges.get(b) ?? []
        const avgA = succA.length ? succA.reduce((s, p) => s + (orderIndex.get(p) ?? 0), 0) / succA.length : (orderIndex.get(a) ?? 0)
        const avgB = succB.length ? succB.reduce((s, p) => s + (orderIndex.get(p) ?? 0), 0) / succB.length : (orderIndex.get(b) ?? 0)
        return avgA - avgB
      })
      refreshOrderIndex()
    }
  }

  // 4. Assign centered coordinates
  const gapPrimary = direction === 'LR' ? 310 : 190
  const gapSecondary = direction === 'LR' ? 145 : 270
  const maxCount = Math.max(1, ...sortedLayerKeys.map((k) => (layers.get(k) ?? []).length))
  const totalSpan = (maxCount - 1) * gapSecondary

  for (const key of sortedLayerKeys) {
    const list = layers.get(key) ?? []
    const layerSpan = (list.length - 1) * gapSecondary
    const offset = (totalSpan - layerSpan) / 2
    list.forEach((id, idx) => {
      const primary = key * gapPrimary
      const secondary = offset + idx * gapSecondary
      positions.set(id, {
        x: direction === 'LR' ? primary : secondary,
        y: direction === 'LR' ? secondary : primary,
        layer: key,
      })
    })
  }

  return positions
}

/**
 * Simulates downstream ripple propagation from a root work item over the current graph edges.
 * Used for live "what-if" link simulation and mini-graph preview in DecisionComposer.
 */
export function simulateImpactBFS(
  rootWorkId: string,
  nodes: GraphNode[],
  edges: GraphEdge[],
): ImpactItem[] {
  if (!rootWorkId || rootWorkId === 'REDACTED') return []
  const nodeMap = new Map(nodes.map((n) => [n.work_id, n]))
  if (!nodeMap.has(rootWorkId)) return []

  const adj = new Map<string, string[]>()
  for (const e of edges) {
    const list = adj.get(e.source) ?? []
    list.push(e.target)
    adj.set(e.source, list)
  }

  const visited = new Map<string, { depth: number; via: string | null; path: string[] }>()
  visited.set(rootWorkId, { depth: 0, via: null, path: [rootWorkId] })
  const queue = [rootWorkId]

  while (queue.length > 0) {
    const curr = queue.shift()!
    const currMeta = visited.get(curr)!
    for (const next of adj.get(curr) ?? []) {
      if (!visited.has(next) && nodeMap.has(next)) {
        visited.set(next, {
          depth: currMeta.depth + 1,
          via: curr,
          path: [...currMeta.path, next],
        })
        queue.push(next)
      }
    }
  }

  const results: ImpactItem[] = []
  for (const [wid, meta] of visited.entries()) {
    const node = nodeMap.get(wid)!
    const kind: ImpactItem['kind'] = meta.depth === 0 ? 'root' : meta.depth === 1 ? 'direct' : 'indirect'
    results.push({
      work_id: wid,
      depth: meta.depth,
      kind,
      via_work_id: meta.via,
      path: meta.path,
      owner_id: node.owner_id ?? 'Unassigned',
      work_status: node.status,
      notify_owner: node.status !== 'Closed',
      reason: meta.depth === 0 ? 'root' : meta.path.join(' -> '),
    })
  }

  return results
}
