import React, { useMemo, useEffect } from 'react'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  useReactFlow,
  MarkerType,
  type Node,
  type Edge,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Network } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { ImpactFlowNode } from './ImpactNode'
import type { ImpactNodeData, ImpactEdgeData } from '../data'

const nodeTypes = {
  impactNode: ImpactFlowNode,
}

interface ImpactGraphInnerProps {
  nodesData: ImpactNodeData[]
  edgesData: ImpactEdgeData[]
  selectedNodeId: string | null
  isReversedScenario: boolean
  resetTrigger: number
  onSelectNode: (nodeId: string | null) => void
  onResetFilters: () => void
}

const ImpactGraphInner: React.FC<ImpactGraphInnerProps> = ({
  nodesData,
  edgesData,
  selectedNodeId,
  isReversedScenario,
  resetTrigger,
  onSelectNode,
  onResetFilters,
}) => {
  const { fitView } = useReactFlow()

  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.16, duration: 300 })
    }, 50)
    return () => clearTimeout(timer)
  }, [fitView, resetTrigger, nodesData.length])

  // Compute connected node & edge IDs when a node is selected
  const { connectedNodeIds, connectedEdgeIds } = useMemo(() => {
    const cNodes = new Set<string>()
    const cEdges = new Set<string>()
    if (!selectedNodeId) return { connectedNodeIds: cNodes, connectedEdgeIds: cEdges }

    cNodes.add(selectedNodeId)

    // BFS upstream & downstream
    const queue = [selectedNodeId]
    const visited = new Set<string>([selectedNodeId])

    // Downstream
    while (queue.length > 0) {
      const curr = queue.shift()!
      for (const e of edgesData) {
        if (e.source === curr) {
          cEdges.add(e.id)
          cNodes.add(e.target)
          if (!visited.has(e.target)) {
            visited.add(e.target)
            queue.push(e.target)
          }
        }
      }
    }

    // Upstream
    const upQueue = [selectedNodeId]
    const upVisited = new Set<string>([selectedNodeId])
    while (upQueue.length > 0) {
      const curr = upQueue.shift()!
      for (const e of edgesData) {
        if (e.target === curr) {
          cEdges.add(e.id)
          cNodes.add(e.source)
          if (!upVisited.has(e.source)) {
            upVisited.add(e.source)
            upQueue.push(e.source)
          }
        }
      }
    }

    return { connectedNodeIds: cNodes, connectedEdgeIds: cEdges }
  }, [selectedNodeId, edgesData])

  const rfNodes: Node[] = useMemo(
    () =>
      nodesData.map((n) => ({
        id: n.id,
        type: 'impactNode',
        position: n.position,
        data: {
          ...n,
          isSelected: selectedNodeId === n.id,
          isConnected: selectedNodeId ? connectedNodeIds.has(n.id) : false,
          isDimmed: selectedNodeId ? !connectedNodeIds.has(n.id) : false,
          isReversedScenario,
        },
      })),
    [nodesData, selectedNodeId, connectedNodeIds, isReversedScenario]
  )

  const rfEdges: Edge[] = useMemo(
    () =>
      edgesData.map((e) => {
        const isHighlighted = selectedNodeId ? connectedEdgeIds.has(e.id) : false
        const isDimmed = selectedNodeId ? !connectedEdgeIds.has(e.id) : false
        const isDirect = e.impactType === 'direct'
        const stroke = isReversedScenario
          ? '#78909C'
          : isHighlighted
          ? '#0D5B52'
          : isDirect
          ? '#147368'
          : '#477CA5'

        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.label,
          animated: isHighlighted || (!selectedNodeId && isDirect && !isReversedScenario),
          style: {
            stroke,
            strokeWidth: isHighlighted ? 2.5 : 1.75,
            strokeDasharray: isDirect ? undefined : '5 4',
            opacity: isDimmed ? 0.2 : 1,
          },
          labelStyle: { fontSize: 10, fill: '#526477', fontWeight: 600 },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: stroke,
            width: 16,
            height: 16,
          },
        }
      }),
    [edgesData, selectedNodeId, connectedEdgeIds, isReversedScenario]
  )

  if (nodesData.length === 0) {
    return (
      <div className="h-[560px] flex items-center justify-center bg-ws-50/50 rounded-xl border border-ws-200">
        <EmptyState
          icon={Network}
          title="No graph nodes match your filters"
          description="Try clearing or broadening your search, team, severity, or impact-type filters."
          action={{ label: 'Reset Filters', onClick: onResetFilters }}
        />
      </div>
    )
  }

  return (
    <div className="h-[560px] w-full rounded-xl border border-ws-200 bg-white overflow-hidden shadow-sm">
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        onPaneClick={() => onSelectNode(null)}
        fitView
        minZoom={0.35}
        maxZoom={1.75}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#DCE5E8" gap={18} size={1} />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          nodeColor={(n) => {
            const d = n.data as unknown as ImpactNodeData
            if (d?.severity === 'critical') return '#C34F55'
            if (d?.severity === 'high') return '#B7791F'
            if (d?.impactType === 'indirect') return '#477CA5'
            return '#0D5B52'
          }}
          maskColor="rgba(245, 247, 248, 0.78)"
          className="!border !border-ws-200 !rounded-lg !shadow-sm"
        />
      </ReactFlow>
    </div>
  )
}

export const ImpactGraph: React.FC<ImpactGraphInnerProps> = (props) => (
  <ReactFlowProvider>
    <ImpactGraphInner {...props} />
  </ReactFlowProvider>
)
