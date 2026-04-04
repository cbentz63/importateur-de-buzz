import { useState } from 'react'
import { HelpCircle, X } from 'lucide-react'

export default function HelpButton({ title, description, vimeoUrl, variant = 'icon' }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      {/* Trigger */}
      {variant === 'pill' ? (
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 text-sm text-primary font-body font-medium bg-primary/10 px-3 py-1.5 rounded-full hover:bg-primary/15 transition-colors"
        >
          <HelpCircle size={14} strokeWidth={1.5} />
          Comment ça marche ?
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="text-on-surface-variant/40 hover:text-primary transition-colors"
          title={title}
        >
          <HelpCircle size={20} strokeWidth={1.5} />
        </button>
      )}

      {/* Modal */}
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-8"
          onClick={() => setOpen(false)}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-on-surface/40 backdrop-blur-sm" />

          {/* Content */}
          <div
            className="relative bg-surface/95 backdrop-blur-xl rounded-2xl p-8 shadow-ambient-hover max-w-lg w-full"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close */}
            <button
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 text-on-surface-variant/40 hover:text-on-surface transition-colors"
            >
              <X size={20} strokeWidth={1.5} />
            </button>

            {/* Title */}
            <h2 className="font-headline font-black text-xl text-on-surface tracking-tight pr-8">
              {title}
            </h2>

            {/* Description */}
            {description && (
              <p className="mt-3 text-on-surface-variant font-body text-sm leading-relaxed">
                {description}
              </p>
            )}

            {/* Vimeo embed */}
            {vimeoUrl && (
              <div className="mt-6 rounded-xl overflow-hidden bg-on-surface/5 aspect-video">
                <iframe
                  src={vimeoUrl}
                  className="w-full h-full"
                  frameBorder="0"
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                  title={title}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
