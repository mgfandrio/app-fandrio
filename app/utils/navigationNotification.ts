import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';

/**
 * Ouvre l'écran lié à une notification (liste ou notification push touchée).
 *
 * Types : 12 paiement reçu (client) -> la réservation ;
 * 22 remboursement à confirmer (client) -> remboursements ;
 * 23 remboursement à faire (compagnie) -> remboursements ;
 * 13 à 17 : suivi des voyages (compagnie).
 *
 * `remplacer` : true depuis la liste des notifications (on quitte la liste).
 */
export async function ouvrirNotification(
  notif: { type?: number | string | null; res_id?: number | string | null },
  remplacer = false,
) {
  const type = Number(notif.type);
  const resId = notif.res_id ? String(notif.res_id) : null;

  let role: number | null = null;
  try {
    const userJson = await SecureStore.getItemAsync('fandrioUser');
    role = userJson ? Number(JSON.parse(userJson)?.role) : null;
  } catch {
    role = null;
  }

  const aller = (cible: any) => (remplacer ? router.replace(cible) : router.push(cible));
  const compagnie = (tab: string) => aller({ pathname: '/screens/dashboard/compagnies/dashboardCompagnie', params: { tab } });

  if (role === 2) {
    if (type === 23) return compagnie('remboursements');
    if (type >= 13 && type <= 17) return compagnie('suivi');
    if (resId) return compagnie('reservations');
    return;
  }

  if (role === 3) {
    return;
  }

  if (role === 1) {
    if (type === 22) return router.push('/screens/dashboard/utilisateur/reservations/clientRemboursements');
    if (resId) return router.push({ pathname: '/screens/dashboard/utilisateur/reservations/reservationDetail', params: { id: resId } });
  }
}
