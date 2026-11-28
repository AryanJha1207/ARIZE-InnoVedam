import React, { useState } from 'react'
import { motion } from 'motion/react'
import { Sparkles, Copy, Check, ChevronUp, Bot, Shield } from 'lucide-react'
import { Button } from '@/components/common/Button'
import { Tooltip } from '@/components/common/Tooltip'
import type { ExplainResponse } from '@/types'

interface ExplainPanelProps {
  data: ExplainResponse | null
  loading: boolean
  onClose: () => void
}

export const ExplainPanel: React.FC<ExplainPanelProps> = ({ data, loading, onClose }) => {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    if (!data?.text) return
    navigator.clipboard.writeText(data.text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.18 }}
      className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-[8px] p-4 text-xs space-y-3"
    >
      <div className="flex items-center justify-between border-b border-border/60 pb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent shrink-0" />
          <h4 className="font-semibold text-ink uppercase tracking-wider text-[11px]">
            Plain-Language Explanation
          </h4>
        </div>

        <div className="flex items-center gap-2">
          {data?.source && (
            <Tooltip content="Explanation derived strictly from viewer-permitted scope">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-surface border border-border text-ink-muted">
                {data.source === 'llm' ? (
                  <Bot className="w-2.5 h-2.5 text-accent" />
                ) : (
                  <Shield className="w-2.5 h-2.5 text-[#15653A]" />
                )}
                <span className="capitalize">{data.source === 'llm' ? 'Language model' : 'Template'}</span>
              </span>
            </Tooltip>
          )}

          <Button
            size="sm"
            variant="ghost"
            onClick={handleCopy}
            disabled={!data?.text}
            leadingIcon={copied ? <Check className="w-3 h-3 text-[#15653A]" /> : <Copy className="w-3 h-3" />}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>

          <button
            type="button"
            onClick={onClose}
            className="text-ink-muted hover:text-ink p-1 rounded"
            aria-label="Close explanation"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2 py-2">
          <div className="w-full h-3 bg-slate-200 rounded animate-pulse" />
          <div className="w-4/5 h-3 bg-slate-200 rounded animate-pulse" />
        </div>
      ) : (
        <p className="text-xs text-ink leading-relaxed font-normal">{data?.text}</p>
      )}
    </motion.div>
  )
}
