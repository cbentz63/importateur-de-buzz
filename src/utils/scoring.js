/**
 * Formules de scoring — Importateur de Buzz
 */

/**
 * Trend Score (hashtags, max 100)
 * Rank 15pts + Momentum/rankDiff 25pts + Freshness/markedAsNew 20pts
 * + Volume/viewCount 15pts + Quality/viewsPerVideo 25pts
 */
export function calculateTrendScore(trend) {
  const { rank, rankDiff = 0, markedAsNew = false, viewCount = 0, videoCount = 0, trendingHistogram } = trend

  // Rank score (15 pts) — plus le rang est bas, mieux c'est
  const rankScore = rank <= 3 ? 15 : rank <= 5 ? 12 : rank <= 10 ? 8 : rank <= 20 ? 4 : 2

  // Momentum score (25 pts) — basé sur rankDiff (montée dans le classement)
  const momentumScore = rankDiff > 10 ? 25 : rankDiff > 5 ? 20 : rankDiff > 2 ? 15 : rankDiff > 0 ? 10 : rankDiff === 0 ? 5 : 2

  // Freshness score (20 pts) — nouveau = bonus
  const freshnessScore = markedAsNew ? 20 : rankDiff > 5 ? 14 : rankDiff > 0 ? 8 : 4

  // Volume score (15 pts) — nombre de vues total
  const volumeScore = viewCount > 1_000_000_000 ? 15 : viewCount > 100_000_000 ? 12 : viewCount > 10_000_000 ? 9 : viewCount > 1_000_000 ? 6 : 3

  // Quality score (25 pts) — vues par vidéo
  const viewsPerVideo = videoCount > 0 ? viewCount / videoCount : 0
  const qualityScore = viewsPerVideo > 1_000_000 ? 25 : viewsPerVideo > 500_000 ? 20 : viewsPerVideo > 100_000 ? 15 : viewsPerVideo > 10_000 ? 10 : 5

  const total = Math.round(rankScore + momentumScore + freshnessScore + volumeScore + qualityScore)
  return Math.min(total, 100)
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
  if (ratio > 5) return 'spike'    // rouge
  if (ratio > 1.5) return 'strong' // orange
  if (ratio > 0.5) return 'normal' // bleu
  return 'fading'                   // gris
}

/**
 * Extrait les valeurs de sparkline depuis l'histogram Apify.
 * Retourne un tableau de 7 valeurs normalisées (0-1).
 */
export function extractSparkline(histogram) {
  if (!histogram || histogram.length === 0) return [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]

  // Extraire les valeurs numériques
  let values = histogram.map(h => typeof h === 'number' ? h : (h?.value || 0))

  // Prendre les 7 dernières valeurs (ou padder si moins)
  if (values.length > 7) values = values.slice(-7)
  while (values.length < 7) values.unshift(0)

  // Normaliser entre 0 et 1
  const max = Math.max(...values, 1)
  return values.map(v => v / max)
}

/**
 * Priority Score (vidéos, max 100)
 */
export function calculatePriorityScore({ views = 0, likes = 0, comments = 0, shares = 0, saves = 0, followers = 0 }) {
  const engagementRate = views > 0 ? ((likes + comments + shares + saves) / views) * 100 : 0
  const viewsScore = Math.min(views / 100_000, 1) * 25
  const sharesScore = Math.min(shares / 1_000, 1) * 20
  const savesScore = Math.min(saves / 1_000, 1) * 25
  const overperformScore = followers > 0 ? Math.min((views / followers) / 10, 1) * 20 : 10
  const engagementScore = Math.min(engagementRate / 10, 1) * 10

  return Math.round(viewsScore + sharesScore + savesScore + overperformScore + engagementScore)
}
