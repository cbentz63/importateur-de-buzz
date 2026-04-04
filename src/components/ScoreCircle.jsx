/**
 * ScoreCircle — Cercle coloré avec score numérique.
 * Vert > 70, Orange 40-70, Gris < 40.
 */
export default function ScoreCircle({ score, size = 44 }) {
  const getColor = (s) => {
    if (s >= 70) return { bg: 'bg-primary', text: 'text-on-primary' }
    if (s >= 40) return { bg: 'bg-primary/20', text: 'text-primary' }
    return { bg: 'bg-surface-container-high', text: 'text-on-surface-variant' }
  }

  const { bg, text } = getColor(score)

  return (
    <div
      className={`${bg} ${text} rounded-full flex items-center justify-center font-body font-semibold text-sm`}
      style={{ width: size, height: size }}
    >
      {score}
    </div>
  )
}
