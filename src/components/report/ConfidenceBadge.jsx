/**
 * ConfidenceBadge — Badge de confiance pour les sections du rapport.
 *
 * Props :
 *   level : "high" | "medium" | "low"
 */

const BADGE_CONFIG = {
  high: {
    label: '✅ Fiable',
    className: 'bg-rp-success/20 text-rp-success border-rp-success/30',
    title: "L'IA est très confiante dans cette analyse",
  },
  medium: {
    label: '⚠️ Probable',
    className: 'bg-rp-warning/20 text-rp-warning border-rp-warning/30',
    title: 'Analyse probable, à vérifier manuellement',
  },
  low: {
    label: '🔍 Incertain',
    className: 'bg-rp-danger/20 text-rp-danger border-rp-danger/30',
    title: 'Analyse incertaine, données insuffisantes',
  },
}

export default function ConfidenceBadge({ level }) {
  if (!level) return null
  const config = BADGE_CONFIG[level]
  if (!config) return null

  return (
    <span
      className={`${config.className} rounded-full px-2.5 py-0.5 text-xs font-rp font-medium border inline-flex items-center gap-1`}
      title={config.title}
    >
      {config.label}
    </span>
  )
}
