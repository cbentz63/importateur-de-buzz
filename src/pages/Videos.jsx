import { useMemo, useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Music, ArrowRight, Video, ExternalLink, RefreshCw, Loader2, Eye, Clock, Calendar, Sparkles, Copy } from 'lucide-react'
import { hasApifyToken, runTikTokScraper, waitForRun, getDataset } from '../utils/apify'
import { saveScanCache } from '../utils/cache'
import { getSupabase } from '../lib/supabase'
import HelpButton from '../components/HelpButton'
import ScoreCircle from '../components/ScoreCircle'
import { calculatePriorityScore } from '../utils/scoring'


function formatNumber(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return String(n)
}

// Couleur métrique basée sur la contribution normalisée au score
function metricColor(value, threshold100pct) {
  const ratio = Math.min(value / threshold100pct, 1)
  if (ratio > 0.7) return 'text-green-600 font-semibold'
  if (ratio > 0.3) return 'text-orange-500'
  return 'text-on-surface-variant'
}

// Badge vélocité
function velocityBadge(views, createTime) {
  if (!createTime) return null
  const now = Date.now() / 1000
  const days = Math.max((now - createTime) / 86400, 0.5)
  const vpd = views / days
  if (vpd >= 100_000) return { label: 'VIRALE', emoji: '🔥', cls: 'bg-red-100 text-red-700' }
  if (vpd >= 10_000) return { label: 'MONTANTE', emoji: '📈', cls: 'bg-green-100 text-green-700' }
  return null
}

// Extraire le Sound Radar depuis les vidéos réelles
function extractSounds(videos) {
  const soundMap = new Map()
  for (const v of videos) {
    const id = v.musicId || v.raw?.musicMeta?.musicId
    if (!id) continue
    const name = v.musicName || v.raw?.musicMeta?.musicName || 'Son inconnu'
    const isOriginal = v.musicOriginal ?? v.raw?.musicMeta?.musicOriginal ?? false
    const cover = v.raw?.musicMeta?.coverMediumUrl || v.raw?.musicMeta?.coverLargeUrl || null
    const duration = v.raw?.musicMeta?.duration || null
    if (!soundMap.has(id)) {
      soundMap.set(id, { id, name, isOriginal, cover, duration, scores: [], videoCount: 0 })
    }
    const entry = soundMap.get(id)
    entry.videoCount++
    if (v.score) entry.scores.push(v.score)
  }
  return Array.from(soundMap.values()).map(s => ({
    ...s,
    avgScore: s.scores.length > 0 ? Math.round(s.scores.reduce((a, b) => a + b, 0) / s.scores.length) : 0,
  }))
}

function formatDuration(secs) {
  if (!secs) return null
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

// Extraire la thumbnail depuis video_metadata Supabase
function extractThumbnail(meta) {
  if (!meta) return null
  return meta.coverUrl || meta.thumbnail
    || meta.videoMeta?.coverUrl || meta.covers?.default
    || meta.raw?.videoMeta?.coverUrl || meta.raw?.covers?.default
    || meta.raw?.video?.cover || null
}

export default function Videos() {
  const navigate = useNavigate()
  const location = useLocation()

  // ─── Données Radar (vidéos TikTok d'un hashtag/recherche) ───
  const liveData = location.state?.videos
  const source = location.state?.source || '#fruitstory'
  const sourceType = location.state?.sourceType || 'hashtag'
  const stateCountry = location.state?.country || 'FR'
  const isCached = location.state?.cached || false
  const cacheAge = location.state?.cacheAge || ''
  const cacheFresh = location.state?.cacheFresh ?? true

  const [videos, setVideos] = useState(liveData || [])
  const [isLive, setIsLive] = useState(!!liveData)
  const [refreshing, setRefreshing] = useState(false)

  // ─── Onglet : "Trend" (vidéos TikTok) ou "Mes analyses" ───
  const hasRadarData = !!liveData && liveData.length > 0
  const [activeTab, setActiveTab] = useState(hasRadarData ? 'trend' : 'analyses')

  // ─── Données "Mes analyses" (depuis Supabase) ───
  const [analyses, setAnalyses] = useState([])
  const [loadingAnalyses, setLoadingAnalyses] = useState(false)

  useEffect(() => {
    if (activeTab !== 'analyses') return
    loadAnalyses()
  }, [activeTab])

  async function loadAnalyses() {
    setLoadingAnalyses(true)
    const supabase = getSupabase()
    if (!supabase) { setLoadingAnalyses(false); return }
    try {
      const { data, error } = await supabase
        .from('video_analyses')
        .select('id, tiktok_url, account_name, video_metadata, video_download_url, cloning, priority_score, created_at')
        .order('created_at', { ascending: false })
      if (!error && data) setAnalyses(data)
    } catch (err) {
      console.warn('[Videos] Erreur chargement analyses:', err.message)
    }
    setLoadingAnalyses(false)
  }

  // Log structure pour debug
  if (isLive && videos.length > 0 && !isCached) {
    console.log('[Videos] Structure vidéo Apify:', JSON.stringify(videos[0]?.raw || videos[0], null, 2))
  }

  // Rafraîchir les données (relancer le scrape)
  const handleRefresh = async () => {
    if (!hasApifyToken() || refreshing) return
    setRefreshing(true)

    const cleanQuery = source.replace(/^[#🔍]\s*/, '').trim()
    const isSearch = sourceType === 'search'

    const { runId, error: runError } = await runTikTokScraper(
      isSearch
        ? { searchQueries: [cleanQuery], resultsPerPage: 10, proxyCountryCode: stateCountry, searchSection: '/video', searchSorting: '1', searchDatePosted: '0' }
        : { hashtags: [cleanQuery], resultsPerPage: 10, proxyCountryCode: stateCountry }
    )
    if (runError) { setRefreshing(false); return }

    const { status, datasetId, error: waitError } = await waitForRun(runId, { interval: 5000, maxAttempts: 60 })
    if (waitError || status !== 'SUCCEEDED') { setRefreshing(false); return }

    const { items, error: dataError } = await getDataset(datasetId)
    if (dataError || !items || items.length === 0) { setRefreshing(false); return }

    const mapped = items.map((v, idx) => {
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

    saveScanCache(isSearch ? 'search' : 'hashtag', cleanQuery, stateCountry, mapped)
    setVideos(mapped)
    setIsLive(true)
    setRefreshing(false)
  }

  const videoList = videos

  // Sound Radar dynamique (extrait des données réelles uniquement)
  const sounds = useMemo(() => {
    return extractSounds(videoList)
  }, [videoList, isLive])

  return (
    <div>
      {/* ─── Onglets Trend / Mes analyses ─── */}
      <div className="flex items-center gap-1 mb-6">
        <button
          onClick={() => setActiveTab('trend')}
          className={`px-4 py-2 rounded-lg text-sm font-body font-medium transition-colors ${
            activeTab === 'trend'
              ? 'bg-primary text-on-primary'
              : 'text-on-surface-variant hover:bg-surface-container'
          }`}
        >
          Vidéos Trend {hasRadarData ? `(${videoList.length})` : ''}
        </button>
        <button
          onClick={() => setActiveTab('analyses')}
          className={`px-4 py-2 rounded-lg text-sm font-body font-medium transition-colors ${
            activeTab === 'analyses'
              ? 'bg-primary text-on-primary'
              : 'text-on-surface-variant hover:bg-surface-container'
          }`}
        >
          Mes analyses {analyses.length > 0 ? `(${analyses.length})` : ''}
        </button>
      </div>

      {/* ════════════════════════════════════════════════════════════════════
          ONGLET 1 : VIDÉOS TREND (depuis le Radar)
          ════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'trend' && (<>
        {/* Breadcrumb */}
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1 text-xs font-body uppercase tracking-wider">
            <button onClick={() => navigate('/radar')} className="text-on-surface-variant/50 hover:text-primary transition-colors cursor-pointer">
              Radar
            </button>
            <span className="text-on-surface-variant/30">&gt;</span>
            <button onClick={() => navigate('/radar')} className="text-on-surface-variant/50 hover:text-primary transition-colors cursor-pointer">
              {source}
            </button>
            <span className="text-on-surface-variant/30">&gt;</span>
            <span className="text-on-surface-variant font-medium">{videoList.length} vidéos</span>
          </div>
        </div>

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
              VIDÉOS
            </h1>
            <HelpButton
              sectionId="videos_overview"
              variant="pill"
              title="Liste des vidéos"
              description="Les vidéos sont triées par Priority Score (100 pts). Le score combine vues (25%), saves (25%), partages (20%), overperformance (20%) et engagement (10%)."
            />
          </div>
          <div className="flex items-center gap-3">
            {/* Badge état */}
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full ${
              isCached && !cacheFresh ? 'bg-orange-50' : isLive || isCached ? 'bg-green-50' : 'bg-surface-container'
            }`}>
              <div className={`w-2 h-2 rounded-full ${
                isCached && !cacheFresh ? 'bg-orange-400' : isLive || isCached ? 'bg-green-500' : 'bg-outline-variant/40'
              }`} />
              <span className={`text-xs font-body font-medium ${
                isCached && !cacheFresh ? 'text-orange-700' : isLive || isCached ? 'text-green-700' : 'text-on-surface-variant/50'
              }`}>
                {isCached && !refreshing
                  ? `Résultats ${cacheAge}${!cacheFresh ? ' — Rafraîchir recommandé' : ''}`
                  : isLive ? 'Données en direct' : 'Données de démonstration'}
              </span>
            </div>
            {/* Bouton Rafraîchir */}
            {(isLive || isCached) && hasApifyToken() && (
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-body font-medium text-primary hover:bg-primary/5 disabled:opacity-40 transition-colors"
              >
                {refreshing ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} strokeWidth={1.5} />}
                {refreshing ? 'Actualisation...' : 'Rafraîchir'}
              </button>
            )}
          </div>
        </div>

        {/* État vide trend */}
        {videoList.length === 0 && !refreshing && (
          <div className="mt-16 flex flex-col items-center justify-center text-center">
            <div className="w-20 h-20 rounded-full bg-surface-container flex items-center justify-center mb-6">
              <Video size={32} strokeWidth={1.5} className="text-on-surface-variant/30" />
            </div>
            <h3 className="font-headline font-black text-xl text-on-surface tracking-tight">
              AUCUNE VIDÉO
            </h3>
            <p className="mt-2 text-on-surface-variant font-body text-sm max-w-sm">
              Explorez un hashtag ou recherchez des mots-clés depuis le Radar pour voir les vidéos.
            </p>
            <button onClick={() => navigate('/radar')} className="mt-4 text-primary font-body font-medium text-sm hover:underline">
              Aller au Radar
            </button>
          </div>
        )}

        {/* Tableau vidéos trend */}
        {videoList.length > 0 && <div className="bg-surface-container-lowest rounded-xl shadow-ambient overflow-hidden">
          <div className="grid grid-cols-[60px_1fr_75px_70px_75px_70px_56px_140px] items-end px-5 py-3 bg-surface-container/50 gap-1">
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Mini</span>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Compte</span>
            <div className="text-right">
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest block">Vues</span>
              <span className="text-[8px] font-body text-on-surface-variant/30">25%</span>
            </div>
            <div className="text-right">
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest block">Likes</span>
              <span className="text-[8px] font-body text-on-surface-variant/30">10%</span>
            </div>
            <div className="text-right">
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest block">Partages</span>
              <span className="text-[8px] font-body text-on-surface-variant/30">20%</span>
            </div>
            <div className="text-right">
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest block">Saves</span>
              <span className="text-[8px] font-body text-on-surface-variant/30">25%</span>
            </div>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Score</span>
            <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">Actions</span>
          </div>

          {videoList.map((video) => {
            const vBadge = velocityBadge(video.views, video.createTime || video.raw?.createTime)
            const thumbUrl = video.thumbnail || video.raw?.videoMeta?.coverUrl || video.raw?.covers?.default || video.raw?.video?.cover || null
            return (
              <div
                key={video.id}
                className="grid grid-cols-[60px_1fr_75px_70px_75px_70px_56px_140px] items-center px-5 py-3 hover:bg-surface-container/20 transition-colors gap-1"
              >
                {thumbUrl ? (
                  <img
                    src={thumbUrl} alt=""
                    className="w-11 h-[60px] rounded-lg object-cover bg-surface-container"
                    onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex' }}
                  />
                ) : null}
                <div className={`w-11 h-[60px] rounded-lg bg-gradient-to-br from-on-surface/15 to-on-surface/5 items-center justify-center ${thumbUrl ? 'hidden' : 'flex'}`}>
                  <Video size={16} strokeWidth={1.5} className="text-on-surface-variant/30" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="font-body font-medium text-sm text-on-surface truncate">{video.account}</p>
                    {(video.videoUrl || video.raw?.webVideoUrl || video.raw?.url) && (
                      <a href={video.videoUrl || video.raw?.webVideoUrl || video.raw?.url} target="_blank" rel="noopener noreferrer"
                        className="text-on-surface-variant/30 hover:text-primary transition-colors shrink-0" title="Voir sur TikTok">
                        <ExternalLink size={11} strokeWidth={1.5} />
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {video.subtitle && <p className="font-body text-xs text-on-surface-variant/60 truncate">{video.subtitle}</p>}
                    {vBadge && (
                      <span className={`${vBadge.cls} text-[8px] font-body font-bold px-1.5 py-0.5 rounded-full uppercase whitespace-nowrap`}>
                        {vBadge.emoji} {vBadge.label}
                      </span>
                    )}
                  </div>
                </div>

                <p className={`font-body text-sm text-right ${metricColor(video.views, 100_000)}`}>{formatNumber(video.views)}</p>
                <p className={`font-body text-sm text-right ${metricColor(video.likes, 50_000)}`}>{formatNumber(video.likes)}</p>
                <p className={`font-body text-sm text-right ${metricColor(video.shares, 1_000)}`}>{formatNumber(video.shares)}</p>
                <p className={`font-body text-sm text-right ${metricColor(video.saves, 1_000)}`}>{formatNumber(video.saves)}</p>

                <div className="flex justify-center">
                  <ScoreCircle score={video.score} size={36} details={video.scoreDetails} scoreType="priority" />
                  {!video.enriched && <span className="text-[10px] text-on-surface-variant/40 ml-0.5 self-end">~</span>}
                </div>

                <div className="flex items-center gap-1.5 justify-end">
                  <button
                    onClick={() => navigate('/analysis', { state: { video } })}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-body font-medium text-primary hover:bg-primary/5 transition-colors"
                    style={{ border: '1.5px solid #E85D22' }}
                  >
                    Analyser
                  </button>
                  <button
                    onClick={() => navigate('/clone', { state: { video } })}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-body font-medium text-on-primary bg-primary hover:bg-primary/90 transition-colors"
                  >
                    Recréer
                  </button>
                </div>
              </div>
            )
          })}
        </div>}

        {/* Sound Radar */}
        {sounds.length > 0 && (
          <div className="mt-10">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
                <Music size={18} strokeWidth={1.5} className="text-white" />
              </div>
              <div>
                <h2 className="font-headline font-black text-xl text-on-surface tracking-tight">SOUND RADAR</h2>
                <p className="text-xs text-on-surface-variant font-body">Sons détectés dans ces vidéos</p>
              </div>
            </div>

            <div className="mt-4 bg-surface-container-lowest rounded-xl shadow-ambient overflow-hidden">
              <div className="grid grid-cols-[1fr_100px_80px_80px_100px] items-center px-5 py-3 bg-surface-container/50">
                <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Son</span>
                <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Type</span>
                <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Vidéos</span>
                <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Score</span>
                <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">Action</span>
              </div>

              {sounds.map((sound) => (
                <div key={sound.id} className="grid grid-cols-[1fr_100px_80px_80px_100px] items-center px-5 py-4 hover:bg-surface-container/20 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    {sound.cover ? (
                      <img src={sound.cover} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center shrink-0">
                        <Music size={16} strokeWidth={1.5} className="text-on-surface-variant/50" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="font-body text-sm font-medium text-on-surface truncate block">{sound.name}</span>
                      {sound.duration && <span className="text-[10px] font-body text-on-surface-variant/50">{formatDuration(sound.duration)}</span>}
                    </div>
                  </div>
                  <div className="flex justify-center">
                    {sound.isOriginal
                      ? <span className="bg-green-100 text-green-700 text-[9px] font-body font-bold px-2.5 py-1 rounded-full">🎤 Original</span>
                      : <span className="bg-tertiary/10 text-tertiary text-[9px] font-body font-medium px-2.5 py-1 rounded-full">🎵 Commercial</span>}
                  </div>
                  <p className="font-body text-sm text-on-surface text-center">{sound.videoCount}</p>
                  <div className="flex justify-center"><ScoreCircle score={sound.avgScore} size={34} /></div>
                  <div className="flex justify-end">
                    <button className="flex items-center gap-1 text-xs font-body font-medium text-primary hover:text-primary/80 transition-colors">
                      Explorer <ArrowRight size={12} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </>)}

      {/* ════════════════════════════════════════════════════════════════════
          ONGLET 2 : MES ANALYSES (depuis Supabase)
          ════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'analyses' && (<>
        <div className="flex items-center gap-4 mb-6">
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
            {loadingAnalyses ? 'MES ANALYSES' : `${analyses.length} VIDÉOS ANALYSÉES`}
          </h1>
          <HelpButton
            sectionId="videos_analyses"
            variant="pill"
            title="Vidéos analysées"
            description="Toutes les vidéos analysées par Gemini. Consultez le rapport d'analyse ou lancez la recréation."
          />
        </div>

        {/* Loading */}
        {loadingAnalyses && (
          <div className="mt-16 flex flex-col items-center justify-center">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="mt-4 font-body text-sm text-on-surface-variant">Chargement des analyses...</p>
          </div>
        )}

        {/* État vide analyses */}
        {!loadingAnalyses && analyses.length === 0 && (
          <div className="mt-16 flex flex-col items-center justify-center text-center">
            <div className="w-20 h-20 rounded-full bg-surface-container flex items-center justify-center mb-6">
              <Sparkles size={32} strokeWidth={1.5} className="text-on-surface-variant/30" />
            </div>
            <h3 className="font-headline font-black text-xl text-on-surface tracking-tight">
              AUCUNE ANALYSE
            </h3>
            <p className="mt-2 text-on-surface-variant font-body text-sm max-w-sm">
              Explorez un hashtag depuis le Radar, puis analysez une vidéo avec Gemini pour la voir ici.
            </p>
            <button onClick={() => { setActiveTab('trend'); navigate('/radar') }} className="mt-4 text-primary font-body font-medium text-sm hover:underline">
              Aller au Radar
            </button>
          </div>
        )}

        {/* Tableau analyses */}
        {!loadingAnalyses && analyses.length > 0 && (
          <div className="bg-surface-container-lowest rounded-xl shadow-ambient overflow-hidden">
            {/* En-têtes */}
            <div className="grid grid-cols-[56px_1fr_80px_56px_56px_56px_72px_160px] items-end px-5 py-3 bg-surface-container/50 gap-2">
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Mini</span>
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Compte</span>
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">Vues</span>
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Score</span>
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Clips</span>
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Durée</span>
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">Date</span>
              <span className="text-[9px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">Actions</span>
            </div>

            {/* Lignes */}
            {analyses.map((row, idx) => {
              const meta = row.video_metadata || {}
              const account = row.account_name || meta.account || meta.authorMeta?.name || 'Inconnu'
              const displayAccount = account.startsWith('@') ? account : `@${account}`
              const views = meta.views || meta.playCount || null
              const thumbnail = extractThumbnail(meta)
              const duration = meta.duration || meta.videoMeta?.duration || null
              const score = row.priority_score || meta.score || null
              const clipsCount = row.cloning?.clips?.length || row.cloning?.cloning_prompts?.length || 0

              const videoObj = {
                account: displayAccount, views, score, thumbnail, duration,
                videoUrl: row.tiktok_url,
                raw: meta.raw || meta,
              }

              return (
                <div
                  key={row.id}
                  className={`grid grid-cols-[56px_1fr_80px_56px_56px_56px_72px_160px] items-center px-5 py-3 gap-2 transition-colors hover:bg-surface-container/30 ${
                    idx % 2 === 1 ? 'bg-surface-container/10' : ''
                  }`}
                >
                  {/* Thumbnail */}
                  {thumbnail ? (
                    <img src={thumbnail} alt=""
                      className="w-11 h-[60px] rounded-lg object-cover bg-surface-container"
                      onError={(e) => { e.target.style.display = 'none'; e.target.nextElementSibling?.classList.remove('hidden') }}
                    />
                  ) : null}
                  <div className={`w-11 h-[60px] rounded-lg bg-gradient-to-br from-on-surface/15 to-on-surface/5 items-center justify-center ${thumbnail ? 'hidden' : 'flex'}`}>
                    <Video size={16} strokeWidth={1.5} className="text-on-surface-variant/30" />
                  </div>

                  {/* Compte */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-body font-medium text-sm text-on-surface truncate">{displayAccount}</p>
                      {row.tiktok_url && (
                        <a href={row.tiktok_url} target="_blank" rel="noopener noreferrer"
                          className="text-on-surface-variant/30 hover:text-primary transition-colors shrink-0" title="Voir sur TikTok">
                          <ExternalLink size={11} strokeWidth={1.5} />
                        </a>
                      )}
                    </div>
                  </div>

                  <p className="font-body text-sm text-on-surface-variant text-right">{views != null ? formatNumber(views) : '—'}</p>

                  <div className="flex justify-center">
                    {score != null ? <ScoreCircle score={score} size={36} scoreType="priority" /> : <span className="text-xs text-on-surface-variant/30">—</span>}
                  </div>

                  <p className="font-body text-sm text-on-surface-variant text-center">{clipsCount > 0 ? clipsCount : '—'}</p>
                  <p className="font-body text-sm text-on-surface-variant text-center">{duration ? formatDuration(duration) : '—'}</p>
                  <p className="font-body text-xs text-on-surface-variant/60 text-center">{formatDate(row.created_at)}</p>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 justify-end">
                    <button
                      onClick={() => navigate('/analysis', { state: { video: videoObj, analysisId: row.id } })}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-body font-medium text-primary hover:bg-primary/5 transition-colors"
                      style={{ border: '1.5px solid #E85D22' }}
                    >
                      Voir l'analyse
                    </button>
                    <button
                      onClick={() => navigate('/clone', { state: { video: videoObj, analysisId: row.id } })}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-body font-medium text-on-primary bg-primary hover:bg-primary/90 transition-colors"
                    >
                      Recréer
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </>)}
    </div>
  )
}
