import { useCopyToClipboard } from './CopyToast'

/**
 * ColorPalette — Affiche des carrés de couleur cliquables + bande gradient.
 *
 * Props :
 *   colors : string[] — tableau de hex (ex: ["#FBE7E7", "#F8D0CD"])
 *   label  : string   — titre optionnel
 */
export default function ColorPalette({ colors, label }) {
  const { copy, toast } = useCopyToClipboard()

  if (!colors || colors.length === 0) return null

  const gradient = `linear-gradient(to right, ${colors.join(', ')})`

  return (
    <div>
      {label && <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-3">{label}</p>}

      {/* Carrés de couleur */}
      <div className="flex items-end gap-3 flex-wrap">
        {colors.map((hex, i) => (
          <button
            key={i}
            onClick={() => copy(hex, `${hex} copié !`)}
            className="group flex flex-col items-center gap-1.5"
            title={`Copier ${hex}`}
            style={{ animationDelay: `${i * 0.06}s` }}
          >
            <div
              className="w-10 h-10 rounded-lg border border-white/10 cursor-pointer transition-transform duration-200 group-hover:scale-110 group-hover:shadow-rp-glow animate-scale-in"
              style={{ backgroundColor: hex, animationDelay: `${i * 0.06}s`, animationFillMode: 'both' }}
            />
            <span className="font-rp-mono text-[10px] text-rp-muted group-hover:text-rp-text transition-colors">
              {hex}
            </span>
          </button>
        ))}
      </div>

      {/* Bande gradient */}
      <div
        className="h-2 rounded-full mt-3"
        style={{ background: gradient }}
      />

      {toast}
    </div>
  )
}
