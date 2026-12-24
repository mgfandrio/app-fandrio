import apiClient from '../api/axiosConfig';

export const reservationService = {
    /**
     * Récupère les données du dashboard de réservation (stats + historique)
     */
    obtenirDashboard: async () => {
        try {
            const response = await apiClient.get('/api/client/reservation/dashboard');
            return {
                statut: true,
                message: 'Dashboard récupéré avec succès',
                data: response.data?.data || null,
            };
        } catch (error: any) {
            console.error('Erreur obtenirDashboard:', error.message);
            return {
                statut: false,
                message: error.response?.data?.message || 'Erreur lors de la récupération du dashboard',
                data: null,
            };
        }
    },

    /**
     * Crée une nouvelle réservation (Étape 1-4)
     */
    creerReservation: async (data: {
        voyage_id: number;
        nb_voyageurs: number;
        montant_total: number;
        sieges: string[];
        /** 100 = tout payer maintenant, 50 = la moitié (le reste au guichet le jour du voyage) */
        part_payee?: 50 | 100;
        /** Nom OU prénom : un seul suffit */
        voyageurs: Array<{
            nom?: string;
            prenom?: string;
            phone: string;
            phone2: string;
            cin?: string;
            age?: number;
            siege_numero: string;
        }>;
    }) => {
        try {
            const response = await apiClient.post('/api/client/reservation', data);
            return response.data;
        } catch (error: any) {
            console.error('Erreur creerReservation:', error.message);
            throw error;
        }
    },

    /**
     * Envoie la référence du paiement mobile money (Étape 5).
     * La réservation passe « Paiement en vérification » (statut 3) : la compagnie
     * compare la référence avec le SMS reçu, le client est prévenu par notification.
     */
    confirmerReservation: async (resId: number, data: { type_paie_id: number; numero_paiement: string; part_payee?: 50 | 100 }) => {
        try {
            const response = await apiClient.post(`/api/client/reservation/${resId}/confirm`, data);
            return response.data;
        } catch (error: any) {
            console.error('Erreur confirmerReservation:', error.message);
            throw error;
        }
    },

    /**
     * Paiement direct (passerelle FANDRIO) : envoie la demande de paiement sur le
     * téléphone du client, qui valide avec son code secret. Réponse : { reference, statut, expire_le, ... }.
     */
    payerMobile: async (resId: number, data: { type_paie_id: number; numero: string; part_payee: 50 | 100 }) => {
        const response = await apiClient.post(`/api/client/reservation/${resId}/payer-mobile`, data);
        return response.data;
    },

    /** État d'un paiement direct : en_attente | reussie | echouee | expiree | a_rembourser. */
    etatPaiementMobile: async (reference: string) => {
        const response = await apiClient.get(`/api/client/paiements/${encodeURIComponent(reference)}`);
        return response.data;
    },

    /**
     * Récupère la facture/ticket (Étape 6)
     */
    obtenirFacture: async (resId: number) => {
        try {
            const response = await apiClient.get(`/api/client/reservation/${resId}/invoice`);
            return response.data;
        } catch (error: any) {
            console.error('Erreur obtenirFacture:', error.message);
            throw error;
        }
    },

    /**
     * Annule explicitement une réservation (Étape 1-5)
     */
    annulerReservation: async (resId: number) => {
        try {
            const response = await apiClient.post(`/api/client/reservation/${resId}/cancel`);
            return response.data;
        } catch (error: any) {
            console.error('Erreur annulerReservation:', error.message);
            throw error;
        }
    },

    /**
     * Annule un billet PAYÉ (jusqu'à 24 h avant le départ) : sièges libérés, pas de remboursement
     */
    annulerBillet: async (resId: number) => {
        try {
            const response = await apiClient.post(`/api/client/reservation/${resId}/annuler-billet`);
            return response.data;
        } catch (error: any) {
            return error.response?.data || { statut: false, message: 'Problème de connexion. Réessayez.' };
        }
    },

    /**
     * Récupère toutes les réservations de l'utilisateur (paginé)
     */
    obtenirToutesReservations: async (page: number = 1) => {
        try {
            const response = await apiClient.get(`/api/client/reservation?page=${page}`);
            return response.data;
        } catch (error: any) {
            console.error('Erreur obtenirToutesReservations:', error.message);
            throw error;
        }
    }
};
