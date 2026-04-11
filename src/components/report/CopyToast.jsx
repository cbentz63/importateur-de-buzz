import { useState, useCallback, useEffect } from 'react'
import { Check } from 'lucide-react'

/**
 * Hook réutilisable : copier dans le clipboard + toast.
 *
 * Usage :
 *   const { copy, toast } = useCopyToClipboard()
 *   <button onClick={() => copy('#FBE7E7')}>Copier</button>
 *   {toast}
 */
export function useCopyToClipboard() {
  const [message, setMessage] = useState(null)

  const copy = useCallback((text, label = 'Copié !') => {
    navigator.clipboard.writeText(text).catch(() => {})
    setMessage(label)
  }, [])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 1500)
    return () => clearTimeout(timer)
  }, [message])

  const toast = message ? (
    <div className="fixed bottom-6 right-6 z-[200] animate-fade-in-up">
      <div className="flex items-center gap-2 bg-rp-bg2 border border-rp-success/30 text-rp-success rounded-xl px-4 py-2.5 shadow-rp font-rp text-sm">
        <Check size={16} strokeWidth={2.5} />
        {message}
      </div>
    </div>
  ) : null

  return { copy, toast }
}

export default useCopyToClipboard
