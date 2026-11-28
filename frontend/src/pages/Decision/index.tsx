import { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router'
import { mutate } from 'swr'
import { DecisionList } from './DecisionList'
import { DecisionDetailView } from './DetailView'
import { DecisionComposer } from './DecisionComposer'
import { endpoints } from '@/api/client'

export default function DecisionsWorkspace() {
  const { id } = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [highlightedId, setHighlightedId] = useState<string | null>(null)

  // ?new=1 opens the composer sheet
  const isComposerOpen = searchParams.get('new') === '1'

  // Track window width for 1100px breakpoint
  const [isMobile, setIsMobile] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 1100 : false
  )

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1100)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const handleSelect = (selectedId: string) => {
    const query = searchParams.toString() ? `?${searchParams.toString()}` : ''
    navigate(`/decisions/${selectedId}${query}`)
  }

  const handleBackToList = () => {
    const query = searchParams.toString() ? `?${searchParams.toString()}` : ''
    navigate(`/decisions${query}`)
  }

  const handleCloseComposer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('new')
      return next
    })
  }

  const handleComposerSuccess = (newDecisionId: string) => {
    handleCloseComposer()
    // Revalidate decisions list cache
    mutate(
      (key) => Array.isArray(key) && key[0] === endpoints.decisions,
      undefined,
      { revalidate: true }
    )
    // Briefly highlight the new row
    setHighlightedId(newDecisionId)
    setTimeout(() => setHighlightedId(null), 1500)
    navigate(`/decisions/${newDecisionId}`)
  }

  return (
    <>
      {isMobile ? (
        id ? (
          <div className="h-[calc(100vh-3.5rem)] overflow-hidden bg-canvas">
            <DecisionDetailView id={id} onBack={handleBackToList} isMobile={true} />
          </div>
        ) : (
          <div className="h-[calc(100vh-3.5rem)] overflow-hidden bg-surface">
            <DecisionList
              selectedId={id}
              onSelect={handleSelect}
              highlightedId={highlightedId}
            />
          </div>
        )
      ) : (
        <div className="h-[calc(100vh-3.5rem)] flex min-w-0 bg-canvas overflow-hidden">
          {/* Left List Pane: 380px fixed width, independent scroll */}
          <div className="w-[380px] shrink-0 h-full border-r border-border bg-surface overflow-hidden">
            <DecisionList
              selectedId={id}
              onSelect={handleSelect}
              highlightedId={highlightedId}
            />
          </div>

          {/* Right Detail Pane: fills remaining width, independent scroll */}
          <div className="flex-1 h-full min-w-0 bg-canvas overflow-hidden">
            <DecisionDetailView id={id} isMobile={false} />
          </div>
        </div>
      )}

      {/* Decision Composer Slide-over Sheet */}
      <DecisionComposer
        open={isComposerOpen}
        onClose={handleCloseComposer}
        onSuccess={handleComposerSuccess}
      />
    </>
  )
}
