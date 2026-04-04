/**
 * Sparkline — Mini bar chart 7 jours pour les tendances hashtags.
 * Couleurs selon l'intensité : rouge=spike, orange=forte, bleu=normal, gris=obsolète.
 */
export default function Sparkline({ data = [], color = 'primary' }) {
  const max = Math.max(...data, 1)

  const colorMap = {
    spike: '#dc2626',   // rouge
    strong: '#E85D22',  // orange primary
    normal: '#006195',  // bleu tertiary
    fading: '#9ca3af',  // gris
  }

  const barColor = colorMap[color] || colorMap.strong

  return (
    <div className="flex items-end gap-[3px] h-8">
      {data.map((val, i) => {
        const height = Math.max((val / max) * 100, 8)
        return (
          <div
            key={i}
            className="w-[5px] rounded-sm transition-all"
            style={{
              height: `${height}%`,
              backgroundColor: barColor,
              opacity: 0.5 + (val / max) * 0.5,
            }}
          />
        )
      })}
    </div>
  )
}
