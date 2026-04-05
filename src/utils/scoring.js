/**
 * Formules de scoring — Importateur de Buzz
 */

function formatNum(n) {
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + 'B'
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return n.toString()
}

/**
 * Trend Score (hashtags, max 100)
 * Retourne { total, details[] }
 */
export function calculateTrendScore(trend) {
  const { rank, rankDiff = 0, markedAsNew = false, viewCount = 0, videoCount = 0 } = trend

  const rankScore = rank <= 3 ? 15 : rank <= 5 ? 12 : rank <= 10 ? 8 : rank <= 20 ? 4 : 2
  const momentumScore = rankDiff > 10 ? 25 : rankDiff > 5 ? 20 : rankDiff > 2 ? 15 : rankDiff > 0 ? 10 : rankDiff === 0 ? 5 : 2
  const freshnessScore = markedAsNew ? 20 : rankDiff > 5 ? 14 : rankDiff > 0 ? 8 : 4
  const volumeScore = viewCount > 1_000_000_000 ? 15 : viewCount > 100_000_000 ? 12 : viewCount > 10_000_000 ? 9 : viewCount > 1_000_000 ? 6 : 3
  const viewsPerVideo = videoCount > 0 ? viewCount / videoCount : 0
  const qualityScore = viewsPerVideo > 1_000_000 ? 25 : viewsPerVideo > 500_000 ? 20 : viewsPerVideo > 100_000 ? 15 : viewsPerVideo > 10_000 ? 10 : 5

  const total = Math.min(Math.round(rankScore + momentumScore + freshnessScore + volumeScore + qualityScore), 100)

  const details = [
    { label: 'Rang', score: rankScore, max: 15, rawValue: `#${rank}` },
    { label: 'Momentum', score: momentumScore, max: 25, rawValue: rankDiff > 0 ? `+${rankDiff} places` : rankDiff === 0 ? 'Stable' : `${rankDiff} places` },
    { label: 'Fraîcheur', score: freshnessScore, max: 20, rawValue: markedAsNew ? 'Nouveau' : 'Existant' },
    { label: 'Volume', score: volumeScore, max: 15, rawValue: `${formatNum(viewCount)} vues` },
    { label: 'Qualité', score: qualityScore, max: 25, rawValue: `${formatNum(Math.round(viewsPerVideo))} vues/vidéo` },
  ]

  return { total, details }
}

/**
 * Version simple qui retourne juste le score (pour compatibilité)
 */
export function calculateTrendScoreSimple(trend) {
  return calculateTrendScore(trend).total
}

/**
 * Détermine la couleur de la sparkline basée sur l'accélération.
 */
export function getSparklineColor(histogram) {
  if (!histogram || histogram.length < 3) return 'normal'

  const values = histogram.map(h => typeof h === 'number' ? h : (h?.value || 0))
  if (values.length < 3) return 'normal'

  const lastValues = values.slice(-2)
  const firstValues = values.slice(0, Math.min(3, values.length))
  const avgLast = lastValues.reduce((a, b) => a + b, 0) / lastValues.length
  const avgFirst = firstValues.reduce((a, b) => a + b, 0) / firstValues.length

  if (avgFirst === 0) return avgLast > 0 ? 'spike' : 'fading'

  const ratio = avgLast / avgFirst
  if (ratio > 5) return 'spike'
  if (ratio > 1.5) return 'strong'
  if (ratio > 0.5) return 'normal'
  return 'fading'
}

/**
 * Extrait les valeurs de sparkline depuis l'histogram Apify.
 */
export function extractSparkline(histogram) {
  if (!histogram || histogram.length === 0) return [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
  let values = histogram.map(h => typeof h === 'number' ? h : (h?.value || 0))
  if (values.length > 7) values = values.slice(-7)
  while (values.length < 7) values.unshift(0)
  const max = Math.max(...values, 1)
  return values.map(v => v / max)
}

/**
 * Priority Score (vidéos, max 100)
 * Retourne { total, details[] }
 */
export function calculatePriorityScore({ views = 0, likes = 0, comments = 0, shares = 0, saves = 0, followers = 0 }) {
  const engagementRate = views > 0 ? ((likes + comments + shares + saves) / views) * 100 : 0
  const viewsScore = Math.round(Math.min(views / 100_000, 1) * 25)
  const sharesScore = Math.round(Math.min(shares / 1_000, 1) * 20)
  const savesScore = Math.round(Math.min(saves / 1_000, 1) * 25)
  const overperformScore = Math.round(followers > 0 ? Math.min((views / followers) / 10, 1) * 20 : 10)
  const engagementScore = Math.round(Math.min(engagementRate / 10, 1) * 10)

  const total = Math.min(viewsScore + sharesScore + savesScore + overperformScore + engagementScore, 100)

  const details = [
    { label: 'Vues', score: viewsScore, max: 25, rawValue: formatNum(views) },
    { label: 'Partages', score: sharesScore, max: 20, rawValue: formatNum(shares) },
    { label: 'Saves', score: savesScore, max: 25, rawValue: formatNum(saves) },
    { label: 'Overperform', score: overperformScore, max: 20, rawValue: followers > 0 ? `${(views / followers).toFixed(1)}x` : 'N/A' },
    { label: 'Engagement', score: engagementScore, max: 10, rawValue: `${engagementRate.toFixed(1)}%` },
  ]

  return { total, details }
}

/**
 * Version simple du Priority Score (pour compatibilité)
 */
export function calculatePriorityScoreSimple(metrics) {
  return calculatePriorityScore(metrics).total
}

/**
 * Label qualitatif du score
 */
export function getScoreLabel(score) {
  if (score >= 80) return { label: 'Pépite', description: 'potentiel exceptionnel' }
  if (score >= 60) return { label: 'Fort', description: 'bon potentiel viral' }
  if (score >= 40) return { label: 'Moyen', description: 'potentiel limité' }
  if (score >= 20) return { label: 'Faible', description: 'peu d\'intérêt' }
  return { label: 'Ignoré', description: 'pas de potentiel' }
}
