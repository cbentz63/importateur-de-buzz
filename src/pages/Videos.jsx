import { useNavigate, useLocation } from 'react-router-dom'
import { Clock, Music, ArrowRight } from 'lucide-react'
import HelpButton from '../components/HelpButton'
import ScoreCircle from '../components/ScoreCircle'
import { calculatePriorityScore } from '../utils/scoring'

// ─── Données mockées ───

function mockWithScore(v) {
  const { total, details } = calculatePriorityScore(v)
  return { ...v, score: total, scoreDetails: details }
}

const MOCK_VIDEOS = [
  mockWithScore({
    id: '1', account: '@isa_dance', subtitle: 'Art Dancer',
    views: 570000, likes: 277000, shares: 12000, saves: 8200, followers: 50000, enriched: true,
  }),
  mockWithScore({
    id: '2', account: '@fruit_master', subtitle: 'Pro Creator',
    views: 320000, likes: 150000, shares: 8000, saves: 5500, followers: 120000, enriched: true,
  }),
  mockWithScore({
    id: '3', account: '@tikdance_fr', subtitle: 'Rising Talent',
    views: 180000, likes: 45000, shares: 3000, saves: 2800, followers: 0, enriched: false,
  }),
  mockWithScore({
    id: '4', account: '@viral_recipes', subtitle: 'Foodie Hub',
    views: 95000, likes: 22000, shares: 1500, saves: 600, followers: 80000, enriched: true,
  }),
  mockWithScore({
    id: '5', account: '@random_user', subtitle: 'Personal Account',
    views: 25000, likes: 5000, shares: 200, saves: 150, followers: 15000, enriched: true,
  }),
]

const MOCK_SOUNDS = [
  {
    id: 's1',
    name: 'original sound - isa',
    isOriginal: true,
    videoCount: 1,
    avgScore: 84,
  },
  {
    id: 's2',
    name: 'gymnopédie no.1 - Erik Satie',
    isOriginal: false,
    videoCount: 15,
    avgScore: 28,
  },
]

function formatNumber(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return n.toString()
}

export default function Videos() {
  const navigate = useNavigate()
  const location = useLocation()

  // Utiliser les données réelles si passées via navigation, sinon mock
  const liveData = location.state?.videos
  const source = location.state?.source || '#fruitstory'
  const videoList = liveData || MOCK_VIDEOS
  const isLive = !!liveData

  return (
    <div>
      {/* Breadcrumb + Header */}
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-body text-on-surface-variant/50 uppercase tracking-wider">
          Radar &gt; {source} &gt; <span className="text-on-surface-variant">{videoList.length} vidéos</span>
        </p>
        <HelpButton
          sectionId="videos_overview"
          variant="pill"
          title="Liste des vidéos"
          description="Les vidéos sont triées par Priority Score (100 pts)."
        />
      </div>

      <div className="flex items-center justify-between mb-6">
        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
          VIDÉOS
        </h1>
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full ${isLive ? 'bg-green-50' : 'bg-surface-container'}`}>
          <div className={`w-2 h-2 rounded-full ${isLive ? 'bg-green-500' : 'bg-outline-variant/40'}`} />
          <span className={`text-xs font-body font-medium ${isLive ? 'text-green-700' : 'text-on-surface-variant/50'}`}>
            {isLive ? 'Données en direct' : 'Données de démonstration'}
          </span>
        </div>
      </div>

      {/* Tableau vidéos */}
      <div className="bg-surface-container-lowest rounded-xl shadow-ambient overflow-hidden">
        {/* En-têtes */}
        <div className="grid grid-cols-[72px_1fr_80px_80px_80px_80px_60px_160px] items-center px-5 py-3 bg-surface-container/50">
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">
            Mini
          </span>
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">
            Compte
          </span>
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">
            Vues
          </span>
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">
            Likes
          </span>
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">
            Partages
          </span>
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">
            Saves
          </span>
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">
            Score
          </span>
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">
            Actions
          </span>
        </div>

        {/* Lignes */}
        {videoList.map((video) => (
          <div
            key={video.id}
            className="grid grid-cols-[72px_1fr_80px_80px_80px_80px_60px_160px] items-center px-5 py-4 hover:bg-surface-container/20 transition-colors"
          >
            {/* Thumbnail */}
            <div className="w-12 h-16 rounded-lg bg-gradient-to-br from-on-surface/15 to-on-surface/5 flex items-center justify-center">
              <span className="text-lg">🎬</span>
            </div>

            {/* Compte */}
            <div>
              <p className="font-body font-medium text-sm text-on-surface">{video.account}</p>
              <p className="font-body text-xs text-on-surface-variant/60">{video.subtitle}</p>
            </div>

            {/* Métriques */}
            <p className="font-body text-sm text-on-surface text-right">{formatNumber(video.views)}</p>
            <p className="font-body text-sm text-on-surface text-right">{formatNumber(video.likes)}</p>
            <p className="font-body text-sm text-on-surface text-right">{formatNumber(video.shares)}</p>
            <p className="font-body text-sm text-on-surface text-right">{formatNumber(video.saves)}</p>

            {/* Score */}
            <div className="flex justify-center">
              <ScoreCircle score={video.score} size={38} details={video.scoreDetails} scoreType="priority" />
              {!video.enriched && (
                <span className="text-xs text-on-surface-variant/40 ml-0.5 self-end">~</span>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 justify-end">
              <button
                onClick={() => navigate('/analysis')}
                className="px-3 py-1.5 rounded-lg text-xs font-body font-medium text-primary hover:bg-primary/5 transition-colors"
                style={{ border: '1.5px solid #E85D22' }}
              >
                Analyser
              </button>
              <button
                onClick={() => navigate('/clone')}
                className="px-3 py-1.5 rounded-lg text-xs font-body font-medium text-on-primary bg-primary hover:bg-primary/90 transition-colors"
              >
                Cloner
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ─── SOUND RADAR ─── */}
      <div className="mt-10">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
            <Music size={18} strokeWidth={1.5} className="text-white" />
          </div>
          <div>
            <h2 className="font-headline font-black text-xl text-on-surface tracking-tight">
              SOUND RADAR
            </h2>
            <p className="text-xs text-on-surface-variant font-body">
              Sons détectés dans ces vidéos
            </p>
          </div>
        </div>

        <div className="mt-4 bg-surface-container-lowest rounded-xl shadow-ambient overflow-hidden">
          {/* En-têtes Sound Radar */}
          <div className="grid grid-cols-[1fr_100px_80px_100px_100px] items-center px-5 py-3 bg-surface-container/50">
            <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">
              Son
            </span>
            <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">
              Original ?
            </span>
            <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">
              Vidéos
            </span>
            <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">
              Score moy.
            </span>
            <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">
              Action
            </span>
          </div>

          {/* Lignes sons */}
          {MOCK_SOUNDS.map((sound) => (
            <div
              key={sound.id}
              className="grid grid-cols-[1fr_100px_80px_100px_100px] items-center px-5 py-4 hover:bg-surface-container/20 transition-colors"
            >
              {/* Nom son */}
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center">
                  <Music size={16} strokeWidth={1.5} className="text-on-surface-variant/50" />
                </div>
                <span className="font-body text-sm font-medium text-on-surface">
                  {sound.name}
                </span>
              </div>

              {/* Original badge */}
              <div className="flex justify-center">
                {sound.isOriginal ? (
                  <span className="bg-primary/15 text-primary text-[10px] font-body font-semibold px-2.5 py-1 rounded-full uppercase">
                    Original
                  </span>
                ) : (
                  <span className="bg-surface-container-high text-on-surface-variant/60 text-[10px] font-body font-medium px-2.5 py-1 rounded-full">
                    Commercial
                  </span>
                )}
              </div>

              {/* Vidéos count */}
              <p className="font-body text-sm text-on-surface text-center">
                {sound.videoCount}
              </p>

              {/* Score moyen */}
              <div className="flex justify-center">
                <ScoreCircle score={sound.avgScore} size={34} />
              </div>

              {/* Explorer */}
              <div className="flex justify-end">
                <button className="flex items-center gap-1.5 text-xs font-body font-medium text-primary hover:text-primary/80 transition-colors">
                  Explorer
                  <ArrowRight size={14} strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
