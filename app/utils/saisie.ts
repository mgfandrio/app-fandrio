import { saisirTelephone } from './telephone';

/**
 * Filtres de saisie : chaque champ n'accepte que ce qui a du sens pour lui
 * (frappe ou collage). Utilisés par ChampSaisie via la prop `filtre`.
 */
export type FiltreSaisie = 'chiffres' | 'nom' | 'telephone' | 'reference' | 'decimal' | 'email';

/** Lettres (accents compris), espace, apostrophe et trait d'union : « Jean-Marie », « N'Dri ». */
const NON_NOM = /[^A-Za-zÀ-ÖØ-öø-ÿ' -]/g;

export function filtrerSaisie(filtre: FiltreSaisie, texte: string): string {
  switch (filtre) {
    case 'chiffres':
      return texte.replace(/\D/g, '');
    case 'nom':
      return texte.replace(NON_NOM, '').replace(/\s{2,}/g, ' ').replace(/^\s+/, '');
    case 'telephone':
      return saisirTelephone(texte);
    case 'reference':
      // Références mobile money : lettres, chiffres, point et tiret, en majuscules
      return texte.replace(/[^A-Za-z0-9.\-]/g, '').toUpperCase();
    case 'decimal': {
      // Un seul séparateur décimal (virgule ou point), affiché en virgule
      const propre = texte.replace(/[^\d.,]/g, '').replace('.', ',');
      const i = propre.indexOf(',');
      return i < 0 ? propre : propre.slice(0, i + 1) + propre.slice(i + 1).replace(/[.,]/g, '');
    }
    case 'email':
      return texte.replace(/\s/g, '');
  }
}

/** Réglages du clavier adaptés à chaque filtre (modifiables par le champ). */
export const CLAVIER_DU_FILTRE: Record<FiltreSaisie, object> = {
  chiffres: { keyboardType: 'number-pad' },
  nom: { autoCapitalize: 'words', autoCorrect: false },
  telephone: { keyboardType: 'phone-pad', maxLength: 10 },
  reference: { autoCapitalize: 'characters', autoCorrect: false, maxLength: 50 },
  decimal: { keyboardType: 'decimal-pad' },
  email: { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false, maxLength: 150 },
};

/** Un nom doit contenir au moins 2 lettres (pas seulement des espaces ou des tirets). */
export const nomValide = (t: string | null | undefined): boolean => ((t ?? '').match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g) || []).length >= 2;

export const emailValide = (t: string | null | undefined): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((t ?? '').trim());

export const MESSAGE_EMAIL = 'Adresse e-mail incorrecte. Exemple : nom@gmail.com';

/** Âge en années révolues à partir d'une date de naissance. */
export function ageDepuis(naissance: Date, aujourdHui = new Date()): number {
  let age = aujourdHui.getFullYear() - naissance.getFullYear();
  const m = aujourdHui.getMonth() - naissance.getMonth();
  if (m < 0 || (m === 0 && aujourdHui.getDate() < naissance.getDate())) age -= 1;
  return age;
}

/** Date locale → « AAAA-MM-JJ » (format attendu par l'API). */
export function dateVersIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** « AAAA-MM-JJ » → Date locale (null si vide ou invalide). */
export function isoVersDate(s: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
}

/** « AAAA-MM-JJ » → « JJ/MM/AAAA » pour l'affichage. */
export function isoVersFr(s: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}
