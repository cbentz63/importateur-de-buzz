import { Video, Globe, MessageCircle, Phone, Users, Percent, Search } from 'lucide-react'

const hubCards = [
  {
    title: 'Tutoriels vidéo',
    description: 'Guides pas à pas pour maîtriser tous les outils et booster votre productivité éditoriale.',
    cta: 'Voir les vidéos →',
    icon: Video,
    color: 'bg-primary',
    ctaStyle: 'bg-primary hover:bg-primary/90 text-on-primary',
  },
  {
    title: 'nanakia.fr',
    description: 'Découvrez toutes nos formations premium et accédez à votre espace membre dédié.',
    cta: 'Visiter le site ↗',
    icon: Globe,
    color: 'bg-on-surface',
    ctaStyle: 'bg-on-surface hover:bg-on-surface/90 text-inverse-on-surface',
  },
  {
    title: 'Serveur Discord',
    description: 'Rejoignez la communauté, échangez avec d\'autres créateurs et obtenez du support en direct.',
    cta: 'Rejoindre →',
    icon: MessageCircle,
    color: 'bg-tertiary',
    ctaStyle: 'bg-tertiary hover:bg-tertiary/90 text-on-tertiary',
  },
  {
    title: 'Liste WhatsApp',
    description: 'Recevez les dernières actus, astuces exclusives et alertes flash directement sur votre mobile.',
    cta: "S'inscrire →",
    icon: Phone,
    color: 'bg-green-600',
    ctaStyle: 'bg-green-600 hover:bg-green-700 text-white',
  },
  {
    title: "Programme d'affiliation",
    description: 'Gagnez des commissions en recommandant votre audience et vos partenaires.',
    cta: 'En savoir plus →',
    icon: Users,
    color: 'bg-secondary',
    ctaStyle: 'bg-secondary hover:bg-secondary/90 text-on-secondary',
  },
  {
    title: 'Programme de fidélité',
    description: 'Profitez de 25% de réduction immédiate sur vos prochains produits grâce à vos points cumulés.',
    cta: "Profiter de l'offre →",
    icon: Percent,
    color: 'bg-primary',
    ctaStyle: 'bg-primary hover:bg-primary/90 text-on-primary',
    badge: '25% OFF',
  },
]

export default function Hub() {
  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
            HUB NANAKIA
          </h1>
          <p className="mt-1 text-on-surface-variant font-body text-sm">
            Votre écosystème de création digitale
          </p>
        </div>
        <div className="relative">
          <Search size={18} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/40" />
          <input
            type="text"
            placeholder="Rechercher..."
            className="pl-10 pr-4 py-2.5 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/40 transition-all w-64"
          />
        </div>
      </div>

      {/* Grille 2x3 */}
      <div className="mt-8 grid grid-cols-2 gap-6">
        {hubCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.title}
              className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient hover:shadow-ambient-hover transition-shadow relative"
            >
              {/* Badge */}
              {card.badge && (
                <span className="absolute top-6 right-6 bg-primary/10 text-primary text-xs font-body font-semibold px-2.5 py-1 rounded-full">
                  {card.badge}
                </span>
              )}

              {/* Icon */}
              <div className={`w-10 h-10 ${card.color} rounded-xl flex items-center justify-center mb-4`}>
                <Icon size={20} strokeWidth={1.5} className="text-white" />
              </div>

              <h3 className="font-headline font-black text-lg text-on-surface tracking-tight">
                {card.title}
              </h3>
              <p className="mt-2 text-on-surface-variant font-body text-sm leading-relaxed">
                {card.description}
              </p>
              <button
                className={`mt-6 ${card.ctaStyle} font-body font-medium text-sm px-5 py-2.5 rounded-lg transition-colors`}
              >
                {card.cta}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
