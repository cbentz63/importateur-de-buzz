import { useState, useRef } from 'react'
import { Search, RefreshCw, Link2, ArrowRight, Eye, Heart, Share2, Bookmark, AlertCircle, Loader2, Settings as SettingsIcon, TrendingUp, TrendingDown, Minus, ExternalLink } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import HelpButton from '../components/HelpButton'
import Sparkline from '../components/Sparkline'
import ScoreCircle from '../components/ScoreCircle'
import { hasApifyToken, runTrendsScraper, runTikTokScraper, waitForRun, getDataset } from '../utils/apify'
import { calculateTrendScore, calculatePriorityScore, getSparklineColor, extractSparkline } from '../utils/scoring'
import { getSupabase } from '../lib/supabase'
import { saveScanCache, getScanCache } from '../utils/cache'

// Charger les résultats hashtags depuis le cache localStorage
function loadHashtagCache(country) {
  try {
    const raw = localStorage.getItem(`radar_hashtags_${country}`)
    if (!raw) return null
    const entry = JSON.parse(raw)
    if (!entry?.results || !entry?.timestamp) return null
    return entry
  } catch { return null }
}

function saveHashtagCache(country, results) {
  try {
    localStorage.setItem(`radar_hashtags_${country}`, JSON.stringify({ timestamp: Date.now(), results, country }))
  } catch { /* localStorage plein */ }
}

const COUNTRIES = [
  { code: 'FR', label: 'FR (France)', flag: '🇫🇷' },
  { code: 'US', label: 'US (United States)', flag: '🇺🇸' },
  { code: 'GB', label: 'GB (United Kingdom)', flag: '🇬🇧' },
  { code: 'DE', label: 'DE (Germany)', flag: '🇩🇪' },
  { code: 'ES', label: 'ES (Spain)', flag: '🇪🇸' },
  { code: 'IT', label: 'IT (Italy)', flag: '🇮🇹' },
  { code: 'BR', label: 'BR (Brazil)', flag: '🇧🇷' },
  { code: 'JP', label: 'JP (Japan)', flag: '🇯🇵' },
]

const SORT_OPTIONS = [
  { value: '1', label: 'Plus likés' },
  { value: '0', label: 'Pertinence' },
  { value: '3', label: 'Date' },
]

const PERIOD_OPTIONS = [
  { value: '0', label: 'Tout' },
  { value: '1', label: 'Cette semaine' },
  { value: '2', label: 'Ce mois' },
  { value: '3', label: '3 mois' },
  { value: '4', label: '6 mois' },
]

function formatNumber(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return n.toString()
}

// ─── Onglet Hashtags ───

function TabHashtags() {
  const navigate = useNavigate()
  const [country, setCountry] = useState('FR')
  const [count, setCount] = useState('5')
  const [loading, setLoading] = useState(false)
  const [loadingMsg, setLoadingMsg] = useState('')
  const [error, setError] = useState('')
  const [exploringTag, setExploringTag] = useState(null)

  // Charger depuis le cache au montage
  const cached = loadHashtagCache(country)
  const [results, setResults] = useState(cached?.results || [])
  const [isLiveData, setIsLiveData] = useState(!!cached)
  const [lastUpdate, setLastUpdate] = useState(cached ? new Date(cached.timestamp) : null)

  const handleExplore = async (hashtagName) => {
    if (!hasApifyToken()) {
      setError('TOKEN_MISSING')
      return
    }

    const cleanName = hashtagName.replace(/^#/, '')

    // Vérifier le cache
    const cached = getScanCache('hashtag', cleanName, country)
    if (cached) {
      console.log('[Explorer] Cache trouvé pour', cleanName, '| résultats:', cached.results?.length, '| âge:', cached.ageLabel)
      if (cached.results?.length > 0) {
        navigate('/videos', { state: { videos: cached.results, source: hashtagName, country, cached: true, cacheAge: cached.ageLabel, cacheFresh: cached.isFresh } })
        return
      }
      // Cache vide → ignorer et relancer le scrape
      console.log('[Explorer] Cache vide, on relance le scrape')
    }

    setExploringTag(hashtagName)

    try {
      // 1. Lancer le TikTok Scraper sur ce hashtag
      console.log('[Explorer] Lancement scraper pour:', cleanName, '| country:', country)
      const { runId, error: runError } = await runTikTokScraper({
        hashtags: [cleanName],
        resultsPerPage: 10,
        proxyCountryCode: country,
      })
      if (runError) { console.error('[Explorer] Erreur lancement:', runError); setError(runError); setExploringTag(null); return }
      console.log('[Explorer] Run lancé, runId:', runId)

      // 2. Polling asynchrone
      const { status, datasetId, error: waitError } = await waitForRun(runId, { interval: 5000, maxAttempts: 60 })
      console.log('[Explorer] Polling terminé — status:', status, '| datasetId:', datasetId, '| error:', waitError)
      if (waitError || status !== 'SUCCEEDED') {
        setError(waitError || `Exploration échouée (${status})`)
        setExploringTag(null)
        return
      }

      // 3. Récupérer
      const { items, error: dataError } = await getDataset(datasetId)
      console.log('[Explorer] Dataset récupéré —', items?.length || 0, 'items | error:', dataError)
      if (items?.length > 0) console.log('[Explorer] Premier item:', JSON.stringify(items[0], null, 2).slice(0, 500))
      if (dataError || !items || items.length === 0) {
        setError(dataError || 'Aucune vidéo trouvée.')
        setExploringTag(null)
        return
      }

      // 4. Mapper les vidéos
      const videos = items.map((v, idx) => {
        const views = Number(v.playCount ?? v.views ?? v.videoMeta?.playCount ?? 0)
        const likes = Number(v.diggCount ?? v.likes ?? v.videoMeta?.diggCount ?? 0)
        const comments = Number(v.commentCount ?? v.comments ?? 0)
        const shares = Number(v.shareCount ?? v.shares ?? 0)
        const saves = Number(v.collectCount ?? v.saves ?? 0)
        const followers = Number(v.authorMeta?.fans ?? v.author?.fans ?? 0)
        const { total: score, details: scoreDetails } = calculatePriorityScore({ views, likes, comments, shares, saves, followers })

        return {
          id: v.id || `v-${idx}`,
          account: v.authorMeta?.name ? `@${v.authorMeta.name}` : (v.author?.uniqueId ? `@${v.author.uniqueId}` : 'Inconnu'),
          subtitle: v.authorMeta?.nickName || v.author?.nickname || '',
          views, likes, shares, saves, comments, followers,
          score, scoreDetails, enriched: followers > 0,
          thumbnail: v.videoMeta?.coverUrl || v.covers?.default || null,
          caption: v.text || v.desc || '',
          duration: v.videoMeta?.duration || v.video?.duration || 0,
          musicId: v.musicMeta?.musicId || null,
          musicName: v.musicMeta?.musicName || null,
          musicAuthor: v.musicMeta?.musicAuthor || null,
          musicOriginal: v.musicMeta?.musicOriginal ?? null,
          videoUrl: v.webVideoUrl || v.video?.playAddr || null,
          hashtags: v.hashtags || [],
          raw: v,
        }
      }).sort((a, b) => b.score - a.score)

      // 5. Sauvegarder dans Supabase
      const supabase = getSupabase()
      if (supabase && videos.length > 0) {
        try {
          const { data: topicData } = await supabase
            .from('search_topics')
            .insert({
              search_query: hashtagName,
              country,
              max_results: 10,
              status: 'done',
              results_count: videos.length,
              source_type: 'from_trend',
              scraped_at: new Date().toISOString(),
              last_run_at: new Date().toISOString(),
              apify_run_id: runId,
              apify_dataset_id: datasetId,
            })
            .select('id')
            .single()

          if (topicData?.id) {
            const candidates = videos.map(v => ({
              search_topic_id: topicData.id,
              video_external_id: v.raw.id || null,
              clean_url: v.videoUrl,
              thumbnail_url: v.thumbnail,
              account: v.account,
              followers: v.followers,
              views: v.views,
              likes: v.likes,
              comments: v.comments,
              shares: v.shares,
              saves: v.saves,
              engagement_rate: v.views > 0 ? ((v.likes + v.comments + v.shares + v.saves) / v.views) * 100 : 0,
              priority_score: v.score,
              is_enriched: v.enriched,
              caption: v.caption,
              duration: v.duration,
              music_id: v.musicId,
              music_name: v.musicName,
              music_author: v.musicAuthor,
              music_original: v.musicOriginal,
              hashtags: v.raw.hashtags?.map(h => h.name || h).join(', ') || null,
              scraped_at: new Date().toISOString(),
            }))
            await supabase.from('video_candidates').insert(candidates)
          }
        } catch {
          // Supabase optionnel
        }
      }

      // 6. Sauvegarder dans le cache + naviguer
      saveScanCache('hashtag', cleanName, country, videos)
      setExploringTag(null)
      navigate('/videos', { state: { videos, source: hashtagName, country } })
    } catch (err) {
      setError(`Erreur inattendue : ${err.message}`)
      setExploringTag(null)
    }
  }

  const handleScan = async () => {
    setError('')

    // Vérifier le token Apify
    if (!hasApifyToken()) {
      setError('TOKEN_MISSING')
      return
    }

    setLoading(true)
    setLoadingMsg('Lancement du scraping...')

    // 1. Lancer le scraper
    const { runId, error: runError } = await runTrendsScraper({ country, count: parseInt(count) })
    if (runError) {
      setError(runError)
      setLoading(false)
      return
    }

    // 2. Attendre la fin
    setLoadingMsg('Scraping en cours — analyse des tendances...')
    const { status, datasetId, error: waitError } = await waitForRun(runId)
    if (waitError || status !== 'SUCCEEDED') {
      setError(waitError || `Scraping échoué (${status})`)
      setLoading(false)
      return
    }

    // 3. Récupérer les données
    setLoadingMsg('Récupération des résultats...')
    const { items, error: dataError } = await getDataset(datasetId)
    if (dataError || !items) {
      setError(dataError || 'Aucune donnée retournée.')
      setLoading(false)
      return
    }

    // 4. Mapper et scorer les résultats
    // Apify Trends Scraper peut retourner les données dans différents formats
    let rawItems = items

    // Dépiler si les données sont imbriquées
    if (rawItems.length === 1 && typeof rawItems[0] === 'object') {
      const first = rawItems[0]
      if (Array.isArray(first.hashtags)) rawItems = first.hashtags
      else if (Array.isArray(first.data)) rawItems = first.data
      else if (Array.isArray(first.results)) rawItems = first.results
      else if (Array.isArray(first.items)) rawItems = first.items
    }

    // Debug : log la structure des données brutes
    console.log('[Radar] Données brutes Apify:', rawItems.length, 'items. Premier:', rawItems[0])

    const mapped = rawItems
      .map((item, i) => {
        // Extraire le nom du hashtag depuis différents champs possibles
        const name = item.name || item.title || item.hashtag || item.id || ''
        if (!name) return null

        // Extraire les métriques avec fallbacks multiples
        const viewCount = Number(item.viewCount ?? item.views ?? item.view_count ?? item.videoViews ?? 0)
        const videoCount = Number(item.videoCount ?? item.posts ?? item.video_count ?? item.numberOfVideos ?? 0)
        const rankDiff = Number(item.rankDiff ?? item.rank_diff ?? item.rankChange ?? 0)
        const markedAsNew = Boolean(item.markedAsNew ?? item.isNew ?? item.marked_as_new ?? item.new ?? false)
        const histogram = item.trendingHistogram || item.histogram || item.trending_histogram || item.history || []

        const trend = { rank: item.rank || i + 1, rankDiff, markedAsNew, viewCount, videoCount, trendingHistogram: histogram }
        const { total: score, details: scoreDetails } = calculateTrendScore(trend)
        const viewsPerVideo = videoCount > 0 ? Math.round(viewCount / videoCount) : 0

        return {
          rank: trend.rank,
          name: name.startsWith('#') ? name : `#${name}`,
          score,
          scoreDetails,
          viewCount,
          viewsPerVideo,
          rankDiff,
          markedAsNew,
          sparkline: extractSparkline(histogram),
          color: getSparklineColor(histogram),
          raw: item,
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)

    console.log('[Radar] Résultats mappés:', mapped.length, mapped.slice(0, 2))

    // 5. Sauvegarder dans Supabase si disponible
    const supabase = getSupabase()
    if (supabase && mapped.length > 0) {
      try {
        // Créer l'entrée search_trends
        const { data: searchData } = await supabase
          .from('search_trends')
          .insert({
            trend_type: 'hashtag',
            country,
            max_results: parseInt(count),
            status: 'done',
            results_count: mapped.length,
            scraped_at: new Date().toISOString(),
            last_run_at: new Date().toISOString(),
            apify_run_id: runId,
            apify_dataset_id: datasetId,
          })
          .select('id')
          .single()

        if (searchData?.id) {
          // Insérer les trend_candidates
          const candidates = mapped.map(tag => ({
            search_trend_id: searchData.id,
            trend_name: tag.name,
            trend_type: 'hashtag',
            country,
            rank: tag.rank,
            rank_diff: tag.raw.rankDiff || 0,
            marked_as_new: tag.raw.markedAsNew || false,
            view_count: tag.raw.viewCount || tag.raw.views || 0,
            video_count: tag.raw.videoCount || tag.raw.posts || 0,
            views_per_video: tag.raw.videoCount > 0 ? Math.round((tag.raw.viewCount || 0) / tag.raw.videoCount) : 0,
            trending_histogram: tag.raw.trendingHistogram || tag.raw.histogram || null,
            trend_score: tag.score,
            trend_url: tag.raw.url || null,
            scraped_at: new Date().toISOString(),
          }))
          await supabase.from('trend_candidates').insert(candidates)
        }
      } catch {
        // Sauvegarde Supabase optionnelle — on continue même si ça échoue
      }
    }

    if (mapped.length === 0) {
      setError('Aucun hashtag trouvé dans les résultats. Les données brutes ont été loggées dans la console.')
      setLoading(false)
      return
    }

    setResults(mapped)
    setLastUpdate(new Date())
    setIsLiveData(true)
    saveHashtagCache(country, mapped)
    setLoading(false)
    setLoadingMsg('')
  }

  const selectClass = "px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface appearance-none outline-none focus:ring-2 focus:ring-primary/40 transition-all cursor-pointer"

  return (
    <div>
      {/* Barre paramètres */}
      <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
        <div className="flex items-end gap-6">
          <div className="flex-1">
            <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
              Pays
            </label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className={`${selectClass} w-full`}
            >
              {COUNTRIES.map(c => (
                <option key={c.code} value={c.code}>{c.label}</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
              Nombre de trends
            </label>
            <select
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className={`${selectClass} w-full`}
            >
              {[3, 5, 10, 15, 20].map(n => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
          <button
            onClick={handleScan}
            disabled={loading}
            className="bg-primary hover:bg-primary/90 disabled:opacity-60 text-on-primary font-body font-medium text-sm px-8 py-3 rounded-lg transition-colors whitespace-nowrap"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 size={16} className="animate-spin" />
                Scan en cours...
              </span>
            ) : 'Scanner les trends'}
          </button>
        </div>
      </div>

      {/* Message de chargement */}
      {loading && (
        <div className="mt-4 flex items-center gap-2 px-2">
          <Loader2 size={14} className="animate-spin text-primary" />
          <p className="text-xs text-on-surface-variant font-body">{loadingMsg}</p>
        </div>
      )}

      {/* Erreurs */}
      {error === 'TOKEN_MISSING' && (
        <div className="mt-4 bg-orange-50 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-orange-500" />
            <p className="text-sm text-orange-800 font-body">
              Configurez votre clé API Apify pour scanner les tendances.
            </p>
          </div>
          <button
            onClick={() => navigate('/settings')}
            className="flex items-center gap-1.5 text-sm font-body font-medium text-primary hover:text-primary/80 transition-colors"
          >
            <SettingsIcon size={14} strokeWidth={1.5} />
            Settings
          </button>
        </div>
      )}
      {error && error !== 'TOKEN_MISSING' && (
        <div className="mt-4 bg-error-container rounded-xl p-4 flex items-center gap-2">
          <AlertCircle size={16} className="text-error" />
          <p className="text-sm text-on-error-container font-body">{error}</p>
        </div>
      )}

      {/* État vide */}
      {results.length === 0 && !loading && !error && (
        <div className="mt-16 flex flex-col items-center justify-center text-center">
          <div className="w-20 h-20 rounded-full bg-surface-container flex items-center justify-center mb-6">
            <Search size={32} strokeWidth={1.5} className="text-on-surface-variant/30" />
          </div>
          <h3 className="font-headline font-black text-xl text-on-surface tracking-tight">
            SCANNEZ LES TRENDS
          </h3>
          <p className="mt-2 text-on-surface-variant font-body text-sm max-w-sm">
            Sélectionnez un pays et cliquez "Scanner les trends" pour détecter les hashtags tendance sur TikTok.
          </p>
        </div>
      )}

      {/* En-têtes colonnes */}
      {results.length > 0 && (
        <>
          <div className="mt-8 grid grid-cols-[36px_1fr_75px_85px_100px_110px_56px_90px] items-center px-5 gap-2">
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">#</span>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Hashtag</span>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">Vues</span>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right hidden xl:block">Vues/vid</span>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Momentum</span>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Tendance 7j</span>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Score</span>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">Action</span>
          </div>

          {/* Liste hashtags */}
          <div className="mt-3 space-y-2">
            {results.map((tag, i) => {
              const vc = tag.viewCount || 0
              const vpv = tag.viewsPerVideo || 0
              const rd = tag.rankDiff || 0
              const isNew = tag.markedAsNew || false
              return (
                <div
                  key={`${tag.name}-${i}`}
                  className="bg-surface-container-lowest rounded-xl px-5 py-4 shadow-ambient grid grid-cols-[36px_1fr_75px_85px_100px_110px_56px_90px] items-center gap-2"
                >
                  {/* Rang */}
                  <span className="text-sm font-body text-on-surface-variant/50">
                    #{tag.rank}
                  </span>

                  {/* Hashtag + lien TikTok */}
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-headline font-black text-base text-on-surface tracking-tight truncate">
                      {tag.name}
                    </span>
                    <a
                      href={`https://www.tiktok.com/tag/${encodeURIComponent(tag.name.replace(/^#/, ''))}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-on-surface-variant/30 hover:text-primary transition-colors shrink-0"
                      title="Voir sur TikTok"
                    >
                      <ExternalLink size={12} strokeWidth={1.5} />
                    </a>
                  </div>

                  {/* Vues */}
                  <span className={`text-sm font-body text-right ${
                    vc >= 10_000_000 ? 'text-green-600 font-bold' : vc >= 1_000_000 ? 'text-orange-500 font-medium' : 'text-on-surface-variant font-medium'
                  }`}>
                    {formatNumber(vc)}
                  </span>

                  {/* Vues/vidéo */}
                  <span className={`text-sm font-body text-right hidden xl:block ${
                    vpv >= 100_000 ? 'text-green-600 font-bold' : vpv >= 50_000 ? 'text-orange-500 font-medium' : 'text-on-surface-variant font-medium'
                  }`}>
                    {formatNumber(vpv)}
                  </span>

                  {/* Momentum */}
                  <div className="flex items-center justify-center gap-1">
                    {isNew ? (
                      <span className="bg-green-500 text-white text-[9px] font-body font-bold px-2.5 py-0.5 rounded-full uppercase">New</span>
                    ) : rd > 5 ? (
                      <span className="flex items-center gap-0.5 text-green-600 font-body text-sm font-medium">
                        <TrendingUp size={14} strokeWidth={2} /> +{rd}
                      </span>
                    ) : rd > 0 ? (
                      <span className="flex items-center gap-0.5 text-orange-500 font-body text-sm font-medium">
                        <TrendingUp size={14} strokeWidth={2} /> +{rd}
                      </span>
                    ) : rd === 0 ? (
                      <span className="flex items-center gap-0.5 text-on-surface-variant/40 font-body text-sm">
                        <Minus size={14} strokeWidth={2} /> 0
                      </span>
                    ) : (
                      <span className="flex items-center gap-0.5 text-red-500 font-body text-sm font-medium">
                        <TrendingDown size={14} strokeWidth={2} /> {rd}
                      </span>
                    )}
                  </div>

                  {/* Sparkline */}
                  <div className="flex justify-center">
                    <Sparkline data={tag.sparkline} color={tag.color} />
                  </div>

                  {/* Score */}
                  <div className="flex justify-center">
                    <ScoreCircle score={tag.score} details={tag.scoreDetails} scoreType="trend" />
                  </div>

                  {/* Action */}
                  <div className="flex justify-end">
                    <button
                      onClick={() => handleExplore(tag.name)}
                      disabled={!!exploringTag}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-body font-medium text-on-surface-variant bg-surface-container hover:bg-surface-container-high disabled:opacity-40 transition-colors"
                    >
                      {exploringTag === tag.name ? (
                        <>
                          <Loader2 size={12} className="animate-spin" />
                          Exploration...
                        </>
                      ) : (
                        <>
                          Explorer
                          <ArrowRight size={12} strokeWidth={1.5} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Footer */}
      <div className="mt-6 flex items-center justify-between px-2">
        <p className="text-xs text-on-surface-variant/50 font-body">
          {isLiveData && lastUpdate
            ? `Dernière mise à jour : ${lastUpdate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
            : isLiveData ? 'Données en direct' : 'Données de démonstration'}
        </p>
        <button
          onClick={handleScan}
          disabled={loading}
          className="flex items-center gap-1.5 text-xs font-body font-semibold text-primary uppercase tracking-wider hover:text-primary/80 transition-colors disabled:opacity-40"
        >
          <RefreshCw size={14} strokeWidth={1.5} className={loading ? 'animate-spin' : ''} />
          Rafraîchir
        </button>
      </div>
    </div>
  )
}

// ─── Onglet Mots-clés ───

function TabKeywords() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [country, setCountry] = useState('FR')
  const [sort, setSort] = useState('1')
  const [period, setPeriod] = useState('0')
  const [count, setCount] = useState('10')
  const [loading, setLoading] = useState(false)
  const [loadingMsg, setLoadingMsg] = useState('')
  const [error, setError] = useState('')
  const abortRef = useRef(null)

  const selectClass = "px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface appearance-none outline-none focus:ring-2 focus:ring-primary/40 transition-all cursor-pointer"

  const handleCancel = () => {
    if (abortRef.current) abortRef.current.abort()
    setLoading(false)
    setLoadingMsg('')
  }

  const handleSearch = async () => {
    if (!query.trim()) return
    setError('')

    if (!hasApifyToken()) {
      setError('TOKEN_MISSING')
      return
    }

    setLoading(true)
    setLoadingMsg('Lancement de la recherche...')

    // 1. Lancer le TikTok Scraper en mode search
    const { runId, error: runError } = await runTikTokScraper({
      searchQueries: [query.trim()],
      resultsPerPage: parseInt(count),
      proxyCountryCode: country,
      searchSorting: sort,
      searchDatePosted: period,
    })
    if (runError) { setError(runError); setLoading(false); return }

    // 2. Polling asynchrone (5s intervalle, 60 tentatives max = 5 min)
    abortRef.current = new AbortController()
    setLoadingMsg('Recherche en cours sur TikTok... (0s)')
    const { status, datasetId, error: waitError } = await waitForRun(runId, {
      interval: 5000,
      maxAttempts: 60,
      signal: abortRef.current.signal,
      onProgress: (sec) => setLoadingMsg(`Recherche en cours sur TikTok... (${sec}s)`),
    })
    if (waitError || status !== 'SUCCEEDED') {
      setError(waitError || `Recherche échouée (${status})`)
      setLoading(false)
      return
    }

    // 3. Récupérer les résultats
    setLoadingMsg('Récupération des résultats...')
    const { items, error: dataError } = await getDataset(datasetId)
    if (dataError || !items || items.length === 0) {
      setError(dataError || 'Aucune vidéo trouvée pour ce mot-clé.')
      setLoading(false)
      return
    }

    console.log('[Keywords] Données brutes Apify:', items.length, 'items. Premier:', items[0])

    // 4. Mapper les vidéos (même mapping que Explorer dans TabHashtags)
    const videos = items.map((v, idx) => {
      const views = Number(v.playCount ?? v.views ?? v.videoMeta?.playCount ?? 0)
      const likes = Number(v.diggCount ?? v.likes ?? v.videoMeta?.diggCount ?? 0)
      const comments = Number(v.commentCount ?? v.comments ?? 0)
      const shares = Number(v.shareCount ?? v.shares ?? 0)
      const saves = Number(v.collectCount ?? v.saves ?? 0)
      const followers = Number(v.authorMeta?.fans ?? v.author?.fans ?? 0)
      const { total: score, details: scoreDetails } = calculatePriorityScore({ views, likes, comments, shares, saves, followers })

      return {
        id: v.id || `v-${idx}`,
        account: v.authorMeta?.name ? `@${v.authorMeta.name}` : (v.author?.uniqueId ? `@${v.author.uniqueId}` : 'Inconnu'),
        subtitle: v.authorMeta?.nickName || v.author?.nickname || '',
        views, likes, shares, saves, comments, followers,
        score, scoreDetails, enriched: followers > 0,
        thumbnail: v.videoMeta?.coverUrl || v.covers?.default || v.video?.cover || null,
        caption: v.text || v.desc || '',
        duration: v.videoMeta?.duration || v.video?.duration || 0,
        createTime: v.createTime || v.created || null,
        musicId: v.musicMeta?.musicId || null,
        musicName: v.musicMeta?.musicName || null,
        musicAuthor: v.musicMeta?.musicAuthor || null,
        musicOriginal: v.musicMeta?.musicOriginal ?? null,
        videoUrl: v.webVideoUrl || v.video?.playAddr || null,
        hashtags: v.hashtags || [],
        raw: v,
      }
    }).sort((a, b) => b.score - a.score)

    // 5. Sauvegarder dans Supabase
    const supabase = getSupabase()
    if (supabase && videos.length > 0) {
      try {
        const { data: topicData } = await supabase
          .from('search_topics')
          .insert({
            search_query: query.trim(),
            country,
            max_results: parseInt(count),
            search_sorting: parseInt(sort),
            search_date_posted: parseInt(period),
            status: 'done',
            results_count: videos.length,
            source_type: 'manual',
            scraped_at: new Date().toISOString(),
            last_run_at: new Date().toISOString(),
            apify_run_id: runId,
            apify_dataset_id: datasetId,
          })
          .select('id')
          .single()

        if (topicData?.id) {
          const candidates = videos.map(v => ({
            search_topic_id: topicData.id,
            video_external_id: v.raw.id || null,
            clean_url: v.videoUrl,
            thumbnail_url: v.thumbnail,
            account: v.account,
            followers: v.followers,
            views: v.views,
            likes: v.likes,
            comments: v.comments,
            shares: v.shares,
            saves: v.saves,
            engagement_rate: v.views > 0 ? ((v.likes + v.comments + v.shares + v.saves) / v.views) * 100 : 0,
            priority_score: v.score,
            is_enriched: v.enriched,
            caption: v.caption,
            duration: v.duration,
            music_id: v.musicId,
            music_name: v.musicName,
            music_author: v.musicAuthor,
            music_original: v.musicOriginal,
            hashtags: v.raw.hashtags?.map(h => h.name || h).join(', ') || null,
            scraped_at: new Date().toISOString(),
          }))
          await supabase.from('video_candidates').insert(candidates)
        }
      } catch {
        // Supabase optionnel
      }
    }

    // 6. Naviguer vers la page Vidéos
    setLoading(false)
    saveScanCache('search', query.trim(), country, videos)
    navigate('/videos', { state: { videos, source: `🔍 ${query.trim()}`, sourceType: 'search', country } })
  }

  return (
    <div>
      <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
        <h3 className="font-headline font-black text-xs text-on-surface-variant uppercase tracking-widest mb-4">
          Rechercher des vidéos
        </h3>

        {/* Champ recherche */}
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ex: chat mignon, recette facile, unboxing..."
            className="w-full px-5 py-4 pr-12 rounded-xl bg-surface-container-highest/40 font-body text-sm text-on-surface placeholder:text-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/40 transition-all"
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <Search size={20} strokeWidth={1.5} className="absolute right-4 top-1/2 -translate-y-1/2 text-on-surface-variant/40" />
        </div>

        {/* Filtres */}
        <div className="mt-5 grid grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
              Pays
            </label>
            <select value={country} onChange={(e) => setCountry(e.target.value)} className={`${selectClass} w-full`}>
              {COUNTRIES.map(c => (
                <option key={c.code} value={c.code}>{c.flag} {c.label.split('(')[0].trim()}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
              Tri
            </label>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className={`${selectClass} w-full`}>
              {SORT_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
              Période
            </label>
            <select value={period} onChange={(e) => setPeriod(e.target.value)} className={`${selectClass} w-full`}>
              {PERIOD_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
              Nombre
            </label>
            <select value={count} onChange={(e) => setCount(e.target.value)} className={`${selectClass} w-full`}>
              {[5, 10, 15, 20, 30].map(n => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Rechercher + avertissement durée */}
        <div className="mt-5 space-y-2">
          <div className="flex items-center justify-end">
            <button
              onClick={handleSearch}
              disabled={!query.trim() || loading}
              className="flex items-center gap-2 bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed text-on-primary font-body font-medium text-sm px-6 py-3 rounded-lg transition-colors"
            >
              {loading ? (
                <><Loader2 size={16} className="animate-spin" /> Recherche en cours...</>
              ) : (
                <><Search size={16} strokeWidth={1.5} /> Rechercher</>
              )}
            </button>
          </div>
          <p className="text-[12px] text-on-surface-variant/50 font-body text-right">
            ℹ️ La recherche TikTok par mots-clés prend généralement 3 à 10 minutes. Vous pouvez laisser cette page ouverte.
          </p>
        </div>
      </div>

      {/* Loader avec compteur + barre indéterminée + bouton annuler */}
      {loading && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <Loader2 size={14} className="animate-spin text-primary" />
              <p className="text-xs text-on-surface-variant font-body">{loadingMsg}</p>
            </div>
            <button
              onClick={handleCancel}
              className="text-xs font-body font-medium text-on-surface-variant/50 hover:text-error transition-colors"
            >
              Annuler
            </button>
          </div>
          <div className="h-1 bg-surface-container-high rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full animate-pulse" style={{ width: '100%', animation: 'indeterminate 1.5s ease-in-out infinite' }} />
          </div>
        </div>
      )}

      {/* Erreurs */}
      {error === 'TOKEN_MISSING' && (
        <div className="mt-4 bg-orange-50 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-orange-500" />
            <p className="text-sm text-orange-800 font-body">Configurez votre clé API Apify pour rechercher.</p>
          </div>
          <button onClick={() => navigate('/settings')} className="flex items-center gap-1.5 text-sm font-body font-medium text-primary hover:text-primary/80 transition-colors">
            <SettingsIcon size={14} strokeWidth={1.5} /> Settings
          </button>
        </div>
      )}
      {error && error !== 'TOKEN_MISSING' && (
        <div className="mt-4 bg-error-container rounded-xl p-4 flex items-center gap-2">
          <AlertCircle size={16} className="text-error" />
          <p className="text-sm text-on-error-container font-body">{error}</p>
        </div>
      )}

      {/* État vide (seulement si pas loading et pas d'erreur) */}
      {!loading && !error && (
        <div className="mt-16 flex flex-col items-center justify-center text-center">
          <div className="w-20 h-20 rounded-full bg-surface-container flex items-center justify-center mb-6">
            <Search size={32} strokeWidth={1.5} className="text-on-surface-variant/30" />
          </div>
          <h3 className="font-headline font-black text-xl text-on-surface tracking-tight">
            PRÊT À EXPLORER ?
          </h3>
          <p className="mt-2 text-on-surface-variant font-body text-sm max-w-sm">
            Lancez une recherche pour voir les vidéos les plus performantes selon vos critères.
          </p>
        </div>
      )}
    </div>
  )
}

// ─── Onglet Import URL ───

const GENERIC_HASHTAGS = ['fyp', 'foryou', 'foryoupage', 'viral', 'trending', 'xyzbca', 'pourtoi', 'tiktok', 'trend', 'fypシ']

function classifyHashtags(hashtags) {
  if (!hashtags || hashtags.length === 0) return []

  const tags = hashtags.map(h => {
    const name = typeof h === 'string' ? h : (h.name || h.title || '')
    const clean = name.replace(/^#/, '').toLowerCase()
    const isGeneric = GENERIC_HASHTAGS.includes(clean)
    return { name: name.startsWith('#') ? name : `#${name}`, clean, isGeneric }
  }).filter(h => h.clean.length > 0)

  // Trouver le hashtag le plus spécifique (le plus long non-générique)
  const specific = tags.filter(t => !t.isGeneric).sort((a, b) => b.clean.length - a.clean.length)
  const recommendedClean = specific[0]?.clean

  return tags.map(t => ({
    name: t.name,
    clean: t.clean,
    status: t.isGeneric ? 'generic' : t.clean === recommendedClean ? 'recommended' : 'normal',
  }))
}

function TabImportUrl() {
  const navigate = useNavigate()
  const [url, setUrl] = useState('')
  const [video, setVideo] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingMsg, setLoadingMsg] = useState('')
  const [error, setError] = useState('')
  const [selectedTag, setSelectedTag] = useState(null)
  const [exploring, setExploring] = useState(false)
  const abortRef = useRef(null)

  const handleImport = async () => {
    if (!url.trim()) return
    setError('')
    setVideo(null)

    if (!hasApifyToken()) { setError('TOKEN_MISSING'); return }

    setLoading(true)
    setLoadingMsg('Import en cours... (0s)')

    // 1. Lancer le TikTok Scraper en mode URL
    const token = localStorage.getItem('apify_token')
    let runId
    try {
      const body = { postURLs: [url.trim()], resultsPerPage: 1 }
      console.log('=== BODY APIFY IMPORT URL ===', JSON.stringify(body, null, 2))
      const res = await fetch(`https://api.apify.com/v2/acts/clockworks~tiktok-scraper/runs?token=${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data?.error?.message || `Erreur ${res.status}`)
        setLoading(false)
        return
      }
      const data = await res.json()
      runId = data.data?.id
    } catch (err) {
      setError(`Erreur réseau — ${err.message}`)
      setLoading(false)
      return
    }

    // 2. Polling
    abortRef.current = new AbortController()
    const { status, datasetId, error: waitError } = await waitForRun(runId, {
      interval: 5000,
      maxAttempts: 60,
      signal: abortRef.current.signal,
      onProgress: (sec) => setLoadingMsg(`Import en cours... (${sec}s)`),
    })
    if (waitError || status !== 'SUCCEEDED') {
      setError(waitError || `Import échoué (${status})`)
      setLoading(false)
      return
    }

    // 3. Récupérer
    const { items, error: dataError } = await getDataset(datasetId)
    if (dataError || !items || items.length === 0) {
      setError(dataError || 'Aucune donnée retournée pour cette URL.')
      setLoading(false)
      return
    }

    console.log('[ImportURL] Données brutes:', JSON.stringify(items[0], null, 2).slice(0, 2000))

    // 4. Mapper la vidéo
    const v = items[0]
    const views = Number(v.playCount ?? v.views ?? 0)
    const likes = Number(v.diggCount ?? v.likes ?? 0)
    const comments = Number(v.commentCount ?? v.comments ?? 0)
    const shares = Number(v.shareCount ?? v.shares ?? 0)
    const saves = Number(v.collectCount ?? v.saves ?? 0)
    const followers = Number(v.authorMeta?.fans ?? 0)
    const { total: score, details: scoreDetails } = calculatePriorityScore({ views, likes, comments, shares, saves, followers })

    const rawHashtags = v.hashtags || v.challenges || []
    const hashtags = classifyHashtags(rawHashtags)
    const recommended = hashtags.find(h => h.status === 'recommended')

    const mapped = {
      id: v.id,
      account: v.authorMeta?.name ? `@${v.authorMeta.name}` : 'Inconnu',
      subtitle: v.authorMeta?.nickName || '',
      views, likes, shares, saves, comments, followers,
      score, scoreDetails, enriched: followers > 0,
      thumbnail: v.videoMeta?.coverUrl || v.covers?.default || null,
      videoUrl: v.webVideoUrl || null,
      duration: v.videoMeta?.duration || 0,
      createTime: v.createTime || null,
      hashtags,
      raw: v,
    }

    setVideo(mapped)
    setSelectedTag(recommended?.clean || null)
    setLoading(false)
    setLoadingMsg('')
  }

  const handleExploreHashtag = async () => {
    if (!selectedTag) return
    setExploring(true)

    const { runId, error: runError } = await runTikTokScraper({
      hashtags: [selectedTag],
      resultsPerPage: 10,
      proxyCountryCode: 'FR',
    })
    if (runError) { setError(runError); setExploring(false); return }

    const { status, datasetId, error: waitError } = await waitForRun(runId, { interval: 5000, maxAttempts: 60 })
    if (waitError || status !== 'SUCCEEDED') {
      setError(waitError || `Exploration échouée (${status})`)
      setExploring(false)
      return
    }

    const { items, error: dataError } = await getDataset(datasetId)
    if (dataError || !items || items.length === 0) {
      setError(dataError || 'Aucune vidéo trouvée.')
      setExploring(false)
      return
    }

    const videos = items.map((v, idx) => {
      const views = Number(v.playCount ?? v.views ?? 0)
      const likes = Number(v.diggCount ?? v.likes ?? 0)
      const comments = Number(v.commentCount ?? v.comments ?? 0)
      const shares = Number(v.shareCount ?? v.shares ?? 0)
      const saves = Number(v.collectCount ?? v.saves ?? 0)
      const followers = Number(v.authorMeta?.fans ?? 0)
      const { total: score, details: scoreDetails } = calculatePriorityScore({ views, likes, comments, shares, saves, followers })
      return {
        id: v.id || `v-${idx}`,
        account: v.authorMeta?.name ? `@${v.authorMeta.name}` : 'Inconnu',
        subtitle: v.authorMeta?.nickName || '',
        views, likes, shares, saves, comments, followers,
        score, scoreDetails, enriched: followers > 0,
        thumbnail: v.videoMeta?.coverUrl || v.covers?.default || null,
        createTime: v.createTime || null,
        videoUrl: v.webVideoUrl || null,
        musicId: v.musicMeta?.musicId || null,
        musicName: v.musicMeta?.musicName || null,
        musicAuthor: v.musicMeta?.musicAuthor || null,
        musicOriginal: v.musicMeta?.musicOriginal ?? null,
        raw: v,
      }
    }).sort((a, b) => b.score - a.score)

    setExploring(false)
    saveScanCache('hashtag', selectedTag, 'FR', videos)
    navigate('/videos', { state: { videos, source: `#${selectedTag}`, country: 'FR' } })
  }

  const handleImportDirect = () => {
    if (!video) return
    navigate('/videos', { state: { videos: [video], source: 'Import URL', sourceType: 'import' } })
  }

  return (
    <div>
      <h2 className="font-headline font-black text-2xl text-on-surface tracking-tight mb-6">
        IMPORTER UNE VIDÉO TIKTOK
      </h2>

      {/* Champ URL */}
      <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 flex-1 px-4 py-3 rounded-xl bg-surface-container-highest/40">
            <Link2 size={20} strokeWidth={1.5} className="text-on-surface-variant/40 shrink-0" />
            <input
              type="text"
              value={url}
              onChange={(e) => { setUrl(e.target.value); setError('') }}
              placeholder="Collez l'URL d'une vidéo TikTok..."
              className="flex-1 bg-transparent font-body text-sm text-on-surface placeholder:text-on-surface-variant/40 outline-none"
              onKeyDown={(e) => e.key === 'Enter' && handleImport()}
            />
          </div>
          <button
            onClick={handleImport}
            disabled={!url.trim() || loading}
            className="bg-on-surface hover:bg-on-surface/90 disabled:opacity-40 disabled:cursor-not-allowed text-inverse-on-surface font-body font-medium text-sm px-6 py-3 rounded-lg transition-colors whitespace-nowrap"
          >
            {loading ? (
              <span className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Import...</span>
            ) : 'Importer'}
          </button>
        </div>
      </div>

      {/* Loader */}
      {loading && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <Loader2 size={14} className="animate-spin text-primary" />
              <p className="text-xs text-on-surface-variant font-body">{loadingMsg}</p>
            </div>
            <button onClick={() => { abortRef.current?.abort(); setLoading(false) }}
              className="text-xs font-body font-medium text-on-surface-variant/50 hover:text-error transition-colors">
              Annuler
            </button>
          </div>
          <div className="h-1 bg-surface-container-high rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full" style={{ animation: 'indeterminate 1.5s ease-in-out infinite' }} />
          </div>
        </div>
      )}

      {/* Erreurs */}
      {error === 'TOKEN_MISSING' && (
        <div className="mt-4 bg-orange-50 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-orange-500" />
            <p className="text-sm text-orange-800 font-body">Configurez votre clé API Apify.</p>
          </div>
          <button onClick={() => navigate('/settings')} className="flex items-center gap-1.5 text-sm font-body font-medium text-primary">
            <SettingsIcon size={14} strokeWidth={1.5} /> Settings
          </button>
        </div>
      )}
      {error && error !== 'TOKEN_MISSING' && (
        <div className="mt-4 bg-error-container rounded-xl p-4 flex items-center gap-2">
          <AlertCircle size={16} className="text-error" />
          <p className="text-sm text-on-error-container font-body">{error}</p>
        </div>
      )}

      {/* ─── Résultat importé ─── */}
      {video && !loading && (
        <div className="mt-6 bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
          {/* Preview vidéo */}
          <div className="flex items-start gap-5">
            <div className="relative shrink-0">
              {video.thumbnail ? (
                <img src={video.thumbnail} alt="" className="w-28 h-40 rounded-xl object-cover bg-surface-container" />
              ) : (
                <div className="w-28 h-40 rounded-xl bg-gradient-to-br from-on-surface/20 to-on-surface/5 flex items-center justify-center">
                  <span className="text-3xl">🎬</span>
                </div>
              )}
              <div className="absolute -top-2 -left-2">
                <ScoreCircle score={video.score} size={36} details={video.scoreDetails} scoreType="priority" />
              </div>
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-headline font-black text-lg text-on-surface tracking-tight">{video.account}</h3>
                {video.videoUrl && (
                  <a href={video.videoUrl} target="_blank" rel="noopener noreferrer"
                    className="text-on-surface-variant/30 hover:text-primary transition-colors">
                    <ExternalLink size={14} strokeWidth={1.5} />
                  </a>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 text-sm text-on-surface-variant font-body flex-wrap">
                <span>{formatNumber(video.views)} vues</span>
                <span className="text-on-surface-variant/30">—</span>
                <span>{formatNumber(video.likes)} likes</span>
                <span className="text-on-surface-variant/30">—</span>
                <span>{formatNumber(video.shares)} partages</span>
                <span className="text-on-surface-variant/30">—</span>
                <span>{formatNumber(video.saves)} saves</span>
              </div>
              {video.duration > 0 && (
                <p className="mt-1 text-xs text-on-surface-variant/50 font-body">{video.duration}s</p>
              )}
            </div>
          </div>

          {/* Hashtags classifiés */}
          {video.hashtags.length > 0 && (
            <div className="mt-6">
              <h4 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-3">
                Explorer un hashtag de cette vidéo
              </h4>
              <div className="flex items-center gap-2 flex-wrap">
                {video.hashtags.map((h) => (
                  <button
                    key={h.name}
                    onClick={() => h.status !== 'generic' && setSelectedTag(h.clean)}
                    disabled={h.status === 'generic'}
                    className={`px-3 py-2 rounded-xl font-body text-sm transition-all ${
                      h.status === 'generic'
                        ? 'bg-surface-container-high text-on-surface-variant/40 cursor-not-allowed'
                        : selectedTag === h.clean
                        ? 'bg-primary text-on-primary shadow-ambient'
                        : h.status === 'recommended'
                        ? 'bg-green-50 text-green-800 hover:bg-green-100'
                        : 'bg-surface-container-lowest shadow-ambient text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    <span className="font-semibold">{h.name}</span>
                    {h.status === 'recommended' && selectedTag !== h.clean && (
                      <span className="ml-1.5 text-[9px] font-bold text-green-600 uppercase">Recommandé</span>
                    )}
                    {h.status === 'generic' && (
                      <span className="ml-1.5 text-[9px] text-on-surface-variant/40">Générique</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={handleExploreHashtag}
              disabled={!selectedTag || exploring}
              className="bg-primary hover:bg-primary/90 disabled:opacity-40 text-on-primary font-body font-medium text-sm px-5 py-2.5 rounded-lg transition-colors flex items-center gap-2"
            >
              {exploring ? (
                <><Loader2 size={14} className="animate-spin" /> Exploration...</>
              ) : (
                <>Explorer {selectedTag ? `#${selectedTag}` : '...'}</>
              )}
            </button>
            <button
              onClick={handleImportDirect}
              className="px-5 py-2.5 rounded-lg text-sm font-body font-medium text-on-surface-variant bg-surface-container hover:bg-surface-container-high transition-colors"
            >
              Importer sans explorer
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Page Radar ───

const TABS = [
  { id: 'hashtags', label: 'Hashtags' },
  { id: 'keywords', label: 'Mots-clés' },
  { id: 'import', label: 'Import URL' },
]

export default function Radar() {
  const [activeTab, setActiveTab] = useState('hashtags')

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
          RADAR
        </h1>
        <HelpButton
          sectionId="radar_overview"
          variant="pill"
          title="Comment fonctionne le Radar"
          description="Le Radar détecte les tendances TikTok par hashtags, mots-clés ou URL."
        />
      </div>

      {/* Onglets */}
      <div className="flex items-center gap-6 mb-8">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`font-body text-sm pb-2 transition-colors ${
              activeTab === tab.id
                ? 'text-primary font-semibold border-b-2 border-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Contenu onglet */}
      {activeTab === 'hashtags' && <TabHashtags />}
      {activeTab === 'keywords' && <TabKeywords />}
      {activeTab === 'import' && <TabImportUrl />}
    </div>
  )
}
