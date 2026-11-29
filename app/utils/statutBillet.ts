import type { Tonalite } from '@/app/theme/ocean';

/**
 * Statut d'une réservation pour l'affichage client.
 *
 * res_statut de l'API : 1 = en attente de paiement, 2 = confirmée (payée),
 * 3 = paiement en vérification (la compagnie compare la référence avec son SMS),
 * 4 = annulée (ou expirée / remboursée), 5 = abandonnée, 6 = annulée par le
 * client (non remboursée), 7 = paiement non confirmé (refusé par la compagnie). Il n'y a pas de
 * statut « terminée » : un billet confirmé dont la date est passée est « Effectué ».
 */
export interface StatutBillet {
  libelle: string;
  tonalite: Tonalite;
  /** à venir, passé ou annulé : sert aux onglets de « Mes billets ». */
  groupe: 'avenir' | 'passe' | 'annule';
}

/** « 08/11/2026 » -> Date locale (minuit). */
export function dateDepuisJJMMAAAA(texte?: string): Date | null {
  if (!texte) return null;
  const [j, m, a] = texte.split(' ')[0].split('/').map((n) => parseInt(n, 10));
  if (!j || !m || !a) return null;
  return new Date(a, m - 1, j);
}

export function estPasse(dateVoyage?: string): boolean {
  const d = dateDepuisJJMMAAAA(dateVoyage);
  if (!d) return false;
  const aujourdhui = new Date();
  aujourdhui.setHours(0, 0, 0, 0);
  return d < aujourdhui;
}

export function statutBillet(statut: number, dateVoyage?: string): StatutBillet {
  switch (statut) {
    case 1:
      return { libelle: 'En attente', tonalite: 'alerte', groupe: 'avenir' };
    case 2:
      return estPasse(dateVoyage)
        ? { libelle: 'Effectué', tonalite: 'neutre', groupe: 'passe' }
        : { libelle: 'Confirmé', tonalite: 'succes', groupe: 'avenir' };
    case 3:
      return { libelle: 'Paiement en vérification', tonalite: 'alerte', groupe: 'avenir' };
    case 7:
      // Reste visible dans « À venir » jusqu'au voyage : le client doit voir le motif et appeler la compagnie
      return { libelle: 'Paiement non confirmé', tonalite: 'danger', groupe: estPasse(dateVoyage) ? 'annule' : 'avenir' };
    case 4:
      return { libelle: 'Annulé', tonalite: 'danger', groupe: 'annule' };
    case 5:
      return { libelle: 'Abandonné', tonalite: 'neutre', groupe: 'annule' };
    case 6:
      // Annulé par le client lui-même : sièges libérés, pas de remboursement
      return { libelle: 'Annulé par vous', tonalite: 'neutre', groupe: 'annule' };
    default:
      return { libelle: 'Inconnu', tonalite: 'neutre', groupe: 'passe' };
  }
}

const MOIS_COURTS = ['JANV.', 'FÉVR.', 'MARS', 'AVR.', 'MAI', 'JUIN', 'JUIL.', 'AOÛT', 'SEPT.', 'OCT.', 'NOV.', 'DÉC.'];

/** « 08/11/2026 » -> { jour: '08', mois: 'NOV.' } pour la vignette de date. */
export function vignetteDate(dateVoyage?: string) {
  const d = dateDepuisJJMMAAAA(dateVoyage);
  if (!d) return { jour: '--', mois: '' };
  return { jour: String(d.getDate()).padStart(2, '0'), mois: MOIS_COURTS[d.getMonth()] };
}

/** Billet prêt (QR utilisable) : uniquement une réservation confirmée. */
export function billetPret(r: { res_statut?: number | string; billet_pret?: boolean } | null | undefined): boolean {
  if (!r) return false;
  if (typeof r.billet_pret === 'boolean') return r.billet_pret;
  return Number(r.res_statut) === 2;
}

/** Message affiché sous un billet en vérification. */
export const MESSAGE_VERIFICATION =
  'La compagnie vérifie votre paiement. Vous recevrez une notification dès que votre billet est prêt. Vos places sont gardées.';

/** Message affiché sous un paiement refusé. */
export const MESSAGE_PAIEMENT_REFUSE =
  'Si vous avez bien payé, appelez la compagnie avec votre référence de paiement.';
