import React from 'react'
import { AlertTriangle } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'

interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
}) => (
  <Modal
    open={open}
    onClose={onClose}
    size="sm"
    footer={
      <>
        <Button variant="secondary" size="md" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          size="md"
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </>
    }
  >
    <div className="flex gap-4">
      {danger && (
        <div className="w-10 h-10 rounded-xl bg-danger-50 flex items-center justify-center shrink-0">
          <AlertTriangle size={20} className="text-danger-600" />
        </div>
      )}
      <div>
        <h3 className="text-sm font-semibold text-ws-900 mb-1">{title}</h3>
        <p className="text-sm text-ws-500 leading-relaxed">{message}</p>
      </div>
    </div>
  </Modal>
)
