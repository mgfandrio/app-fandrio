import type { Tonalite } from '../../theme/ocean';

/** Les réponses des services sont { statut, data } ou { statut: false, message }. */
export function donnees<T = any>(r: any): T | null {
  return r && r.statut !== false && 'data' in r ? (r.data as T) : null;
}

export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function initialesNom(nom?: string) {
  return (nom || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]!.toUpperCase()).join('');
}

/** Statut d'une compagnie : 1 active, 2 inactive, 3 supprimée. */
export function etatCompagnie(statut: any): { libelle: string; tonalite: Tonalite } {
  if (Number(statut) === 1) return { libelle: 'Active', tonalite: 'succes' };
  if (Number(statut) === 3) return { libelle: 'Supprimée', tonalite: 'neutre' };
  return { libelle: 'Inactive', tonalite: 'neutre' };
}
