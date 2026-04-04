import { useState } from 'react'
import { HelpCircle, X, ExternalLink, Play } from 'lucide-react'
import { getSupabase } from '../lib/supabase'

/**
 * Convertit une URL Vimeo standard ou privée en URL embed.
 * https://vimeo.com/1180055332/765afad629 → https://player.vimeo.com/video/1180055332?h=765afad629
 * https://vimeo.com/123456789 → https://player.vimeo.com/video/123456789
 */
function toVimeoEmbed(url) {
  if (!url) return null
  // Déjà un embed
  if (url.includes('player.vimeo.com')) return url

  const match = url.match(/vimeo\.com\/(\d+)(?:\/([a-zA-Z0-9]+))?/)
  if (!match) return url

  const videoId = match[1]
  const hash = match[2]
  return hash
    ? `https://player.vimeo.com/video/${videoId}?h=${hash}`
    : `https://player.vimeo.com/video/${videoId}`
}

/**
 * HelpButton — Bouton aide contextuelle.
 *
 * Props :
 * - sectionId : string — charge le contenu depuis help_content en base
 * - title, description, vimeoUrl, actionUrl, actionLabel : string — fallback statique si pas de sectionId ou si Supabase indisponible
 * - variant : 'icon' | 'pill'
 * - pillLabel : string — texte du pill (défaut: "Comment ça marche ?")
 */
export default function HelpButton({
  sectionId,
  title: fallbackTitle,
  description: fallbackDesc,
  vimeoUrl: fallbackVimeo,
  actionUrl: fallbackActionUrl,
  actionLabel: fallbackActionLabel,
  variant = 'icon',
  pillLabel = 'Comment ça marche ?',
}) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [content, setContent] = useState(null)

  const handleOpen = async () => {
    setOpen(true)

    // Si on a un sectionId et pas encore de contenu chargé, fetch depuis Supabase
    if (sectionId && !content) {
      const supabase = getSupabase()
      if (supabase) {
        setLoading(true)
        const { data } = await supabase
          .from('help_content')
          .select('*')
          .eq('section_id', sectionId)
          .single()
        if (data) setContent(data)
        setLoading(false)
      }
    }
  }

  // Résoudre le contenu : DB > fallback props
  const title = content?.title || fallbackTitle || 'Aide'
  const description = content?.description || fallbackDesc
  const vimeoUrl = toVimeoEmbed(content?.vimeo_url || fallbackVimeo)
  const actionUrl = content?.action_url || fallbackActionUrl
  const actionLabel = content?.action_label || fallbackActionLabel

  return (
    <>
      {/* Trigger */}
      {variant === 'pill' ? (
        <button
          onClick={handleOpen}
          className="inline-flex items-center gap-1.5 text-sm text-primary font-body font-medium bg-primary/10 px-3 py-1.5 rounded-full hover:bg-primary/15 transition-colors"
        >
          <HelpCircle size={14} strokeWidth={1.5} />
          {pillLabel}
        </button>
      ) : (
        <button
          onClick={handleOpen}
          className="text-on-surface-variant/40 hover:text-primary transition-colors"
          title={fallbackTitle || 'Aide'}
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
          {/* Backdrop glassmorphism */}
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

          {/* Content */}
          <div
            className="relative bg-surface/95 backdrop-blur-xl rounded-2xl p-8 shadow-ambient-hover w-full max-w-[800px] max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close */}
            <button
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 text-on-surface-variant/40 hover:text-on-surface transition-colors"
            >
              <X size={20} strokeWidth={1.5} />
            </button>

            {loading ? (
              <div className="py-8 text-center">
                <p className="text-sm text-on-surface-variant font-body">Chargement...</p>
              </div>
            ) : (
              <>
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

                {/* Vimeo embed ou placeholder */}
                <div className="mt-6 rounded-xl overflow-hidden bg-on-surface/5 aspect-video">
                  {vimeoUrl ? (
                    <iframe
                      src={vimeoUrl}
                      className="w-full h-full"
                      frameBorder="0"
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                      title={title}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-on-surface/10 flex items-center justify-center">
                        <Play size={20} strokeWidth={1.5} className="text-on-surface-variant/40 ml-0.5" />
                      </div>
                      <p className="text-xs text-on-surface-variant/40 font-body">
                        Vidéo tutoriel — bientôt disponible
                      </p>
                    </div>
                  )}
                </div>

                {/* Action button */}
                {actionUrl && (
                  <a
                    href={actionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-5 py-3 rounded-lg transition-colors"
                  >
                    {actionLabel || 'Ouvrir'}
                    <ExternalLink size={16} strokeWidth={1.5} />
                  </a>
                )}

                {/* Fermer */}
                <button
                  onClick={() => setOpen(false)}
                  className="mt-4 w-full py-2.5 rounded-lg text-sm font-body font-medium text-on-surface-variant hover:bg-surface-container transition-colors"
                >
                  Fermer
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
