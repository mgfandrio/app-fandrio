import apiClient from '../api/axiosConfig';

export const reservationAdminService = {
  /**
   * Récupère les voyages ayant des réservations validées (avec données financières)
   */
  obtenirVoyagesAvecReservations: async (page: number = 1, statut?: number) => {
    try {
      const response = await apiClient.get('/api/adminCompagnie/reservations/voyages', {
        params: { page, per_page: 20, ...(statut ? { statut } : {}) }
      });
      return {
        statut: true,
        data: response.data?.data || { resume: {}, voyages: [], pagination: {} },
      };
    } catch (error: any) {
      console.error('Erreur obtenirVoyagesAvecReservations:', error.message);
      return {
        statut: false,
        message: error.response?.data?.message || 'Erreur lors de la récupération',
        data: { resume: {}, voyages: [], pagination: {} },
      };
    }
  },

  /**
   * Récupère le plan de sièges pour un voyage (temps réel côté admin)
   */
  obtenirPlanSieges: async (voyageId: number) => {
    try {
      const response = await apiClient.get(`/api/adminCompagnie/reservations/voyages/${voyageId}/plan-sieges`);
      return {
        statut: true,
        data: response.data?.data || null,
      };
    } catch (error: any) {
      console.error('Erreur obtenirPlanSieges:', error.message);
      return {
        statut: false,
        message: error.response?.data?.message || 'Erreur lors de la récupération du plan',
        data: null,
      };
    }
  },

  /**
   * Récupère les voyageurs des réservations validées pour un voyage
   */
  obtenirVoyageurs: async (voyageId: number) => {
    try {
      const response = await apiClient.get(`/api/adminCompagnie/reservations/voyages/${voyageId}/voyageurs`);
      return {
        statut: true,
        data: response.data?.data || { voyageurs: [], total: 0 },
      };
    } catch (error: any) {
      console.error('Erreur obtenirVoyageurs:', error.message);
      return {
        statut: false,
        message: error.response?.data?.message || 'Erreur lors de la récupération des voyageurs',
        data: { voyageurs: [], total: 0 },
      };
    }
  },

  /**
   * Récupère les billets (réservations détaillées) avec données financières pour un voyage
   */
  obtenirBillets: async (voyageId: number) => {
    try {
      const response = await apiClient.get(`/api/adminCompagnie/reservations/voyages/${voyageId}/billets`);
      return {
        statut: true,
        data: response.data?.data || { resume: {}, billets: [] },
      };
    } catch (error: any) {
      console.error('Erreur obtenirBillets:', error.message);
      return {
        statut: false,
        message: error.response?.data?.message || 'Erreur lors de la récupération des billets',
        data: { resume: {}, billets: [] },
      };
    }
  },

  /**
   * Récupère les statistiques globales des réservations de la compagnie
   */
  obtenirStatistiques: async () => {
    try {
      const response = await apiClient.get('/api/adminCompagnie/reservations/statistiques');
      return {
        statut: true,
        data: response.data?.data || {},
      };
    } catch (error: any) {
      console.error('Erreur obtenirStatistiques:', error.message);
      return {
        statut: false,
        message: error.response?.data?.message || 'Erreur lors de la récupération des statistiques',
        data: {},
      };
    }
  },

  obtenirTableauBordFinancier: async () => {
    try {
      const response = await apiClient.get('/api/adminCompagnie/reservations/tableau-bord-financier');
      return {
        statut: true,
        data: response.data?.data || {},
      };
    } catch (error: any) {
      console.error('Erreur obtenirTableauBordFinancier:', error.message);
      return { statut: false, data: {} };
    }
  },

  obtenirFactures: async (params: { page?: number; search?: string; date_debut?: string; date_fin?: string; type_paie_id?: number } = {}) => {
    try {
      const response = await apiClient.get('/api/adminCompagnie/reservations/factures', {
        params: { per_page: 20, ...params },
      });
      return {
        statut: true,
        data: response.data?.data || { resume: {}, factures: [], pagination: {} },
      };
    } catch (error: any) {
      console.error('Erreur obtenirFactures:', error.message);
      return { statut: false, data: { resume: {}, factures: [], pagination: {} } };
    }
  },

  scannerQR: async (qrData: string) => {
    try {
      const response = await apiClient.post('/api/adminCompagnie/reservations/scanner-qr', { qr_data: qrData });
      return response.data;
    } catch (error: any) {
      return error.response?.data || { statut: false, message: 'Erreur réseau', validation: 'erreur' };
    }
  },

  /** Vérifie un billet à partir de son numéro (QR illisible, téléphone du client hors d'usage). */
  scannerNumero: async (numero: string) => {
    try {
      const response = await apiClient.post('/api/adminCompagnie/reservations/scanner-qr', { numero });
      return response.data;
    } catch (error: any) {
      return error.response?.data || { statut: false, message: 'Erreur réseau', validation: 'erreur' };
    }
  },

  /** Embarque les voyageurs présents (voya_id) d'un billet ; sans liste : tout le billet. */
  embarquer: async (resId: number, voyageurs?: number[]) => {
    try {
      const response = await apiClient.post(`/api/adminCompagnie/reservations/${resId}/embarquer`, voyageurs?.length ? { voyageurs } : {});
      return response.data;
    } catch (error: any) {
      return error.response?.data || { statut: false, message: 'Erreur réseau' };
    }
  },

  /**
   * Vente au guichet : places payées en espèces sur place (sans commission FANDRIO).
   * Renvoie { res_id, res_numero, montant_total, montant_paye, reste_a_payer, trajet, date, heure, voyageurs, qr_data }.
   */
  vendreAuGuichet: async (params: {
    voyage_id: number;
    voyageurs: { siege: string; nom?: string; prenom?: string; telephone?: string }[];
    embarquer?: boolean;
    /** 100 : tout payé ; 50 : la moitié (interdit si on fait monter tout de suite). */
    part_payee?: 50 | 100;
  }) => {
    try {
      const response = await apiClient.post('/api/adminCompagnie/reservations/guichet', params);
      return response.data;
    } catch (error: any) {
      const data = error.response?.data;
      const premiereErreur = data?.errors ? (Object.values(data.errors)[0] as string[])?.[0] : null;
      return { statut: false, message: premiereErreur || data?.message || error?.message || 'Erreur réseau : la vente n’a pas été enregistrée.' };
    }
  },

  /**
   * Portefeuille : solde, commission, historique transactions
   */
  obtenirPortefeuille: async (params?: {
    page?: number;
    per_page?: number;
    date_debut?: string;
    date_fin?: string;
    type_paie_id?: number;
  }) => {
    try {
      const response = await apiClient.get('/api/adminCompagnie/reservations/portefeuille', { params });
      return { statut: true, data: response.data?.data };
    } catch (error: any) {
      console.error('Erreur obtenirPortefeuille:', error.message);
      return {
        statut: false,
        message: error.response?.data?.message || 'Erreur',
        data: null,
      };
    }
  },

  /**
   * Informations de collecte de commission pour la compagnie
   */
  obtenirMaCollecte: async () => {
    try {
      const response = await apiClient.get('/api/adminCompagnie/reservations/ma-collecte');
      return { statut: true, data: response.data?.data };
    } catch (error: any) {
      console.error('Erreur obtenirMaCollecte:', error.message);
      return {
        statut: false,
        message: error.response?.data?.message || 'Erreur',
        data: null,
      };
    }
  },

  /**
   * Déclare le versement d'une tranche de commission envoyée par mobile money
   * sur un compte FANDRIO (opérateur + référence reçue par SMS). FANDRIO vérifie ensuite.
   */
  declarerVersement: async (collecteId: number, payload: { type_paie_id: number; reference: string }) => {
    try {
      const response = await apiClient.post(`/api/adminCompagnie/commissions/collectes/${collecteId}/declarer`, payload);
      return { statut: true, message: response.data?.message as string | undefined, data: response.data?.data };
    } catch (error: any) {
      const data = error.response?.data;
      const premiereErreur = data?.errors ? (Object.values(data.errors)[0] as string[])?.[0] : null;
      return {
        statut: false,
        message: premiereErreur || data?.message || 'Le versement n’a pas pu être déclaré. Vérifiez votre connexion et réessayez.',
        data: null,
      };
    }
  },

  /* ---------- Paiements des clients à vérifier (référence mobile money) ---------- */

  /** Liste des paiements envoyés par les clients, à comparer avec les SMS reçus. */
  obtenirPaiementsAVerifier: async () => {
    try {
      const response = await apiClient.get('/api/adminCompagnie/paiements/a-verifier');
      return { statut: true, data: response.data?.data || { paiements: [], total: 0, en_retard: 0, comptes: [], delai_minutes: 10 } };
    } catch (error: any) {
      return {
        statut: false,
        message: error.response?.data?.message || 'Impossible de charger les paiements. Vérifiez votre connexion.',
        data: { paiements: [], total: 0, en_retard: 0, comptes: [], delai_minutes: 10 },
      };
    }
  },

  /** Nombre de paiements à vérifier (pastille rouge du menu). */
  obtenirCompteurPaiements: async (): Promise<{ total: number; en_retard: number }> => {
    try {
      const response = await apiClient.get('/api/adminCompagnie/paiements/compteur');
      const d = response.data?.data || {};
      return { total: Number(d.total) || 0, en_retard: Number(d.en_retard) || 0 };
    } catch {
      return { total: 0, en_retard: 0 };
    }
  },

  /** Le paiement est bien arrivé : le billet du client devient valable. */
  confirmerPaiement: async (resId: number) => {
    try {
      const response = await apiClient.post(`/api/adminCompagnie/paiements/${resId}/confirmer`);
      return response.data;
    } catch (error: any) {
      return error.response?.data || { statut: false, message: 'Erreur réseau : le paiement n’a pas été confirmé. Réessayez.' };
    }
  },

  /** Le paiement n'est pas arrivé : la réservation est refusée et les places remises en vente. */
  refuserPaiement: async (resId: number, motif?: string) => {
    try {
      const response = await apiClient.post(`/api/adminCompagnie/paiements/${resId}/refuser`, motif ? { motif } : {});
      return response.data;
    } catch (error: any) {
      return error.response?.data || { statut: false, message: 'Erreur réseau : le refus n’a pas été enregistré. Réessayez.' };
    }
  },

  /** Billets payés à moitié : reste à encaisser au guichet. */
  obtenirRestesAPayer: async (voyageId?: number) => {
    try {
      const response = await apiClient.get('/api/adminCompagnie/reservations/restes-a-payer', { params: voyageId ? { voyage_id: voyageId } : {} });
      return { statut: true, data: response.data?.data || { restes: [], total: 0, montant: 0 } };
    } catch (error: any) {
      return { statut: false, message: error.response?.data?.message || 'Erreur', data: { restes: [], total: 0, montant: 0 } };
    }
  },

  /** « Marquer comme payé » : le reste a été encaissé au guichet. */
  reglerReste: async (resId: number) => {
    try {
      const response = await apiClient.post(`/api/adminCompagnie/reservations/${resId}/regler-reste`);
      return response.data;
    } catch (error: any) {
      return error.response?.data || { statut: false, message: 'Erreur réseau : le paiement du reste n’a pas été enregistré. Réessayez.' };
    }
  },
};
