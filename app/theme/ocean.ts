/**
 * Thème Océan — source unique des couleurs, polices, rayons et ombres.
 *
 * - Dans les classes NativeWind : les mêmes couleurs sont déclarées dans
 *   tailwind.config.js (bg-ocean-800, text-encre, border-ligne...).
 * - Dans les `style={{ }}` et les props de couleur (icônes, ActivityIndicator...) :
 *   importer `couleurs` d'ici, jamais de code hexadécimal en dur.
 *
 * Changer une couleur ici ET dans tailwind.config.js suffit pour toute l'app.
 */

export const couleurs = {
  // Bleus Océan
  ocean950: '#062A4A', // en-têtes, blocs forts, texte sur fond clair accentué
  ocean800: '#0B4F8A', // couleur principale : boutons, liens, onglet actif
  ocean500: '#2E8FE0', // accent : pastilles, éléments vivants
  ocean300: '#5FB0F2', // accent sur fond marine
  ocean200: '#B9D1EA', // contours (sièges libres)
  ocean100: '#D2E3F3', // bordures de boutons secondaires
  ocean50: '#EBF2F9', // fonds doux : badges, icônes, onglet actif

  // Neutres (teintés de bleu)
  fond: '#F4F7FB', // fond des écrans
  surface: '#FFFFFF', // cartes
  encre: '#0F1B2D', // texte principal
  encreDouce: '#33445C', // texte secondaire fort
  gris: '#5A6B82', // texte secondaire (contraste AA sur blanc et sur fond)
  grisClair: '#7A8AA0', // icônes inactives
  ligne: '#E3EAF2', // bordures de cartes
  separateur: '#EEF2F7', // séparateurs internes
  champ: '#D9E3EE', // bordure des champs
  texteSurMarine: '#A9C3DE', // texte secondaire sur fond ocean950

  // Statuts (toujours en paire fond / texte)
  succesFond: '#E6F4EC',
  succes: '#0F6B40',
  succesVif: '#16A05D',
  alerteFond: '#FDF1E1',
  alerte: '#8F4F05',
  alerteVif: '#E4A13A',
  dangerFond: '#FDECEA',
  danger: '#A8201A',
  dangerBord: '#F3C7C3',
  neutreFond: '#EEF1F5',
  neutre: '#4A5A70',
} as const;

export type CouleurOcean = keyof typeof couleurs;

/** Familles de la police Manrope (chargées dans app/_layout.tsx). */
export const polices = {
  normal: 'Manrope_500Medium',
  moyen: 'Manrope_600SemiBold',
  gras: 'Manrope_700Bold',
  tresGras: 'Manrope_800ExtraBold',
} as const;

export type GraissePolice = keyof typeof polices;

export const rayons = {
  petit: 10,
  champ: 14,
  carte: 16,
  bloc: 20,
  pilule: 999,
} as const;

/** Ombre discrète des éléments flottants (bouton d'action, carte en relief). */
export const ombres = {
  carte: {
    shadowColor: couleurs.ocean950,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 4,
  },
  bouton: {
    shadowColor: couleurs.ocean800,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
} as const;

/** Tonalités de statut utilisées par <Pastille>. */
export const tonalites = {
  succes: { fond: couleurs.succesFond, texte: couleurs.succes },
  alerte: { fond: couleurs.alerteFond, texte: couleurs.alerte },
  danger: { fond: couleurs.dangerFond, texte: couleurs.danger },
  info: { fond: couleurs.ocean50, texte: couleurs.ocean800 },
  neutre: { fond: couleurs.neutreFond, texte: couleurs.neutre },
  marine: { fond: couleurs.ocean950, texte: '#FFFFFF' },
} as const;

export type Tonalite = keyof typeof tonalites;

/**
 * Couleurs des cartes de voyage par catégorie (accueil) :
 * Classique marine, VIP or, Premium bordeaux et or rosé.
 */
export const cartesCategorie = {
  classique: {
    fond: '#0A2540', bord: '#2A4A6E', ombre: '#062A4A',
    texte: '#FFFFFF', libelle: '#8FA9C6', secondaire: '#C4D4E6', separateur: '#2A4A6E',
    badgeFond: 'rgba(255,255,255,0.14)', badgeTexte: '#FFFFFF', prix: '#FFFFFF', accent: '#5FB0F2',
    degrade: ['#164878', '#0A2540', '#05172A'] as const, motif: 'bus' as const,
  },
  vip: {
    fond: '#C9A24E', bord: '#B48C3A', ombre: '#966E1E',
    texte: '#2A1E05', libelle: '#45330A', secondaire: '#45330A', separateur: '#A8833A',
    badgeFond: '#2A1E05', badgeTexte: '#F1DDA6', prix: '#2A1E05', accent: '#2A1E05',
    degrade: ['#EBCD86', '#C9A24E', '#A47C2B'] as const, motif: 'star' as const,
  },
  premium: {
    fond: '#5A1428', bord: '#7A2A40', ombre: '#5A1428',
    texte: '#FFFFFF', libelle: '#E3B3BF', secondaire: '#F0D4DB', separateur: '#7A2A40',
    badgeFond: '#F2C9A8', badgeTexte: '#4A0F20', prix: '#F2C9A8', accent: '#F2C9A8',
    degrade: ['#82243F', '#5A1428', '#380917'] as const, motif: 'diamond' as const,
  },
} as const;

export type CarteCategorie = (typeof cartesCategorie)[keyof typeof cartesCategorie];

/** Palette de la carte selon la catégorie du voyage (classique par défaut). */
export function paletteCategorie(categorie: string): CarteCategorie {
  return categorie === 'vip' ? cartesCategorie.vip : categorie === 'premium' ? cartesCategorie.premium : cartesCategorie.classique;
}

/**
 * Date locale au format AAAA-MM-JJ (pour l'API).
 * Ne pas utiliser toISOString() : il donne la date en heure de Greenwich,
 * soit la veille entre 0 h et 3 h à Madagascar (UTC+3).
 */
export function dateLocaleISO(date: Date): string {
  const mois = String(date.getMonth() + 1).padStart(2, '0');
  const jour = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mois}-${jour}`;
}

/** Formate un montant en Ariary : 35000 -> "35 000". */
export function formatAriary(montant: number): string {
  return Math.round(montant)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
