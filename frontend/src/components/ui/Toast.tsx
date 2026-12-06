import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import type { ToastMessage } from './useToasts'

const icons = { success: CheckCircle2, info: Info, danger: AlertTriangle }

export function ToastRegion({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: number) => void }) {
  return <div className="toast-region" role="region" aria-label="Meldingen">
    {toasts.map((toast) => {
      const Icon = icons[toast.tone]
      return <div key={toast.id} className={`toast toast-${toast.tone}`} role={toast.tone === 'danger' ? 'alert' : 'status'}>
        <Icon size={18} aria-hidden />
        <span>{toast.text}</span>
        <button type="button" className="toast-close" aria-label="Melding sluiten" onClick={() => onDismiss(toast.id)}><X size={15} /></button>
      </div>
    })}
  </div>
}
