import { useState } from 'react'
import { Search, RefreshCw, Link2, ArrowRight, Eye, Heart, Share2, Bookmark } from 'lucide-react'
import HelpButton from '../components/HelpButton'
import Sparkline from '../components/Sparkline'
import ScoreCircle from '../components/ScoreCircle'

// ─── Données mockées ───

const MOCK_HASHTAGS = [
  { rank: 1, name: '#fruitstory', score: 87, sparkline: [0.2, 0.3, 0.5, 0.4, 0.7, 0.9, 1.0], color: 'strong' },
  { rank: 2, name: '#dailyhacks', score: 52, sparkline: [0.3, 0.4, 0.3, 0.5, 0.6, 0.5, 0.7], color: 'normal' },
  { rank: 3, name: '#techreview', score: 30, sparkline: [0.6, 0.5, 0.4, 0.3, 0.4, 0.3, 0.2], color: 'fading' },
  { rank: 4, name: '#slowliving', score: 92, sparkline: [0.1, 0.2, 0.4, 0.5, 0.8, 0.9, 1.0], color: 'spike' },
  { rank: 5, name: '#traveldiaries', score: 68, sparkline: [0.4, 0.5, 0.6, 0.5, 0.7, 0.8, 0.7], color: 'strong' },
]

const MOCK_IMPORTED_VIDEO = {
  account: '@isa_dance',
  thumbnail: null,
  views: 570000,
  likes: 277000,
  shares: 12000,
  saves: 8000,
  duration: 16,
  daysAgo: 3,
  score: 92,
  hashtags: [
    { name: '#dance', status: 'recommended' },
    { name: '#couple', status: 'neutral' },
    { name: '#fyp', status: 'discouraged', reason: 'DÉCONSEILLÉ — TROP GÉNÉRIQUE' },
  ],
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
  { value: '1', label: 'Hier' },
  { value: '2', label: 'Semaine' },
  { value: '3', label: 'Mois' },
  { value: '4', label: '3 mois' },
  { value: '5', label: '6 mois' },
]

function formatNumber(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return n.toString()
}

// ─── Onglet Hashtags ───

function TabHashtags() {
  const [country, setCountry] = useState('FR')
  const [count, setCount] = useState('5')
  const [results, setResults] = useState(MOCK_HASHTAGS)
  const [loading, setLoading] = useState(false)

  const handleScan = () => {
    setLoading(true)
    setTimeout(() => setLoading(false), 1200)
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
            {loading ? 'Scan en cours...' : 'Scanner les trends'}
          </button>
        </div>
        <p className="mt-3 text-xs text-on-surface-variant/50 font-body">
          💳 Coût estimé : ~$0.02
        </p>
      </div>

      {/* En-têtes colonnes */}
      <div className="mt-8 grid grid-cols-[1fr_120px_70px_100px] items-center px-4">
        <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">
          Rang + Hashtag
        </span>
        <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">
          Tendance<br />7j
        </span>
        <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-center">
          Score
        </span>
        <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest text-right">
          Action
        </span>
      </div>

      {/* Liste hashtags */}
      <div className="mt-3 space-y-2">
        {results.map((tag) => (
          <div
            key={tag.rank}
            className="bg-surface-container-lowest rounded-xl px-6 py-5 shadow-ambient grid grid-cols-[1fr_120px_70px_100px] items-center"
          >
            {/* Rang + Hashtag */}
            <div className="flex items-center gap-4">
              <span className="text-sm font-body text-on-surface-variant/50 w-6">
                #{tag.rank}
              </span>
              <span className="font-headline font-black text-lg text-on-surface tracking-tight">
                {tag.name}
              </span>
            </div>

            {/* Sparkline */}
            <div className="flex justify-center">
              <Sparkline data={tag.sparkline} color={tag.color} />
            </div>

            {/* Score */}
            <div className="flex justify-center">
              <ScoreCircle score={tag.score} />
            </div>

            {/* Action */}
            <div className="flex justify-end">
              <button className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-body font-medium text-on-surface-variant bg-surface-container hover:bg-surface-container-high transition-colors">
                Explorer
                <ArrowRight size={14} strokeWidth={1.5} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-6 flex items-center justify-between px-2">
        <p className="text-xs text-on-surface-variant/50 font-body">
          Dernière mise à jour : il y a 2h
        </p>
        <button className="flex items-center gap-1.5 text-xs font-body font-semibold text-primary uppercase tracking-wider hover:text-primary/80 transition-colors">
          <RefreshCw size={14} strokeWidth={1.5} />
          Rafraîchir
        </button>
      </div>
    </div>
  )
}

// ─── Onglet Mots-clés ───

function TabKeywords() {
  const [query, setQuery] = useState('')
  const [country, setCountry] = useState('FR')
  const [sort, setSort] = useState('1')
  const [period, setPeriod] = useState('0')
  const [count, setCount] = useState('10')
  const [hasSearched, setHasSearched] = useState(false)

  const selectClass = "px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface appearance-none outline-none focus:ring-2 focus:ring-primary/40 transition-all cursor-pointer"

  const handleSearch = () => {
    if (!query.trim()) return
    setHasSearched(true)
  }

  return (
    <div>
      <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
        <h3 className="font-headline font-black text-xs text-on-surface-variant uppercase tracking-widest mb-4">
          Trouver les tendances
        </h3>

        {/* Champ recherche */}
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ex: dance challenge, recette rapide..."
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

        {/* Rechercher */}
        <div className="mt-5 flex items-center justify-between">
          <p className="text-xs text-on-surface-variant/50 font-body">
            💳 Coût estimé : ~$0.05
          </p>
          <button
            onClick={handleSearch}
            disabled={!query.trim()}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed text-on-primary font-body font-medium text-sm px-6 py-3 rounded-lg transition-colors"
          >
            <Search size={16} strokeWidth={1.5} />
            Rechercher
          </button>
        </div>
      </div>

      {/* État vide */}
      {!hasSearched && (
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

      {/* Footer */}
      <div className="mt-10 flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-500" />
          <p className="text-xs text-on-surface-variant/50 font-body">
            Dernière mise à jour : il y a 2h
          </p>
        </div>
        <button className="flex items-center gap-1.5 text-xs font-body font-semibold text-on-surface-variant uppercase tracking-wider hover:text-on-surface transition-colors">
          <RefreshCw size={14} strokeWidth={1.5} />
          Rafraîchir
        </button>
      </div>
    </div>
  )
}

// ─── Onglet Import URL ───

function TabImportUrl() {
  const [url, setUrl] = useState('')
  const [imported, setImported] = useState(false)
  const [loading, setLoading] = useState(false)
  const video = MOCK_IMPORTED_VIDEO

  const handleImport = () => {
    if (!url.trim()) return
    setLoading(true)
    setTimeout(() => {
      setImported(true)
      setLoading(false)
    }, 1500)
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
              onChange={(e) => setUrl(e.target.value)}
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
            {loading ? 'Import...' : 'Importer'}
          </button>
        </div>
        <p className="mt-3 text-xs text-on-surface-variant/50 font-body">
          💳 Coût estimé : ~$0.01
        </p>
      </div>

      {/* Résultat importé */}
      {imported && (
        <div className="mt-6 bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
          {/* Preview vidéo */}
          <div className="flex items-start gap-5">
            {/* Thumbnail placeholder */}
            <div className="relative shrink-0">
              <div className="w-28 h-40 rounded-xl bg-gradient-to-br from-on-surface/20 to-on-surface/5 flex items-center justify-center">
                <span className="text-3xl">🎬</span>
              </div>
              {/* Score badge */}
              <div className="absolute -top-2 -left-2">
                <ScoreCircle score={video.score} size={36} />
              </div>
            </div>

            {/* Infos */}
            <div className="flex-1">
              <h3 className="font-headline font-black text-lg text-on-surface tracking-tight">
                {video.account}
              </h3>
              <div className="mt-1 flex items-center gap-2 text-sm text-on-surface-variant font-body">
                <span>{formatNumber(video.views)} vues</span>
                <span className="text-on-surface-variant/30">—</span>
                <span>{formatNumber(video.likes)} likes</span>
                <span className="text-on-surface-variant/30">—</span>
                <span>{formatNumber(video.shares)} partages</span>
                <span className="text-on-surface-variant/30">—</span>
                <span>{formatNumber(video.saves)} saves</span>
              </div>
              <p className="mt-1 text-xs text-on-surface-variant/50 font-body">
                {video.duration}s | IL Y A {video.daysAgo} JOURS
              </p>
            </div>
          </div>

          {/* Hashtags */}
          <div className="mt-6">
            <h4 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-3">
              Explorer un hashtag de cette vidéo
            </h4>
            <div className="flex items-center gap-3">
              {video.hashtags.map((h) => (
                <div
                  key={h.name}
                  className={`px-4 py-3 rounded-xl font-body text-sm font-medium cursor-pointer transition-colors ${
                    h.status === 'recommended'
                      ? 'bg-surface-container-lowest shadow-ambient text-on-surface'
                      : h.status === 'discouraged'
                      ? 'bg-surface-container-lowest shadow-ambient text-on-surface'
                      : 'bg-surface-container-lowest shadow-ambient text-on-surface'
                  }`}
                >
                  <span className="font-semibold">{h.name}</span>
                  {h.status === 'recommended' && (
                    <p className="text-[10px] font-semibold text-green-600 mt-1 uppercase">
                      Recommandé
                    </p>
                  )}
                  {h.status === 'discouraged' && (
                    <p className="text-[10px] font-semibold text-red-500 mt-1 uppercase">
                      {h.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 flex items-center gap-3">
            <button className="bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-5 py-2.5 rounded-lg transition-colors">
              Explorer {video.hashtags[0]?.name}
            </button>
            <button className="px-5 py-2.5 rounded-lg text-sm font-body font-medium text-on-surface-variant bg-surface-container hover:bg-surface-container-high transition-colors">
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
          variant="pill"
          title="Comment fonctionne le Radar"
          description="Le Radar détecte les tendances TikTok par hashtags, mots-clés ou URL. Il utilise Apify pour scraper les données et calcule un Trend Score basé sur le rang, le momentum, la fraîcheur, le volume et la qualité des vidéos."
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
