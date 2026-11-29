import apiClient from '../api/axiosConfig';

/**
 * Service client : consultation des remboursements de l'utilisateur connecté.
 */
export const remboursementService = {
    /**
     * GET /api/client/remboursements
     */
    obtenirMesRemboursements: async (page: number = 1) => {
        try {
            const response = await apiClient.get('/api/client/remboursements', {
                params: { page },
            });
            return {
                statut: true,
                data: response.data?.data || null,
            };
        } catch (error: any) {
            console.error('Erreur obtenirMesRemboursements:', error.message);
            return {
                statut: false,
                message: error.response?.data?.message || 'Erreur lors du chargement des remboursements',
                data: null,
            };
        }
    },

    /**
     * Le client dit s'il a bien reçu le remboursement envoyé par la compagnie.
     * POST /api/client/remboursements/{resId}/confirmer { recu }
     * « Non » : la compagnie est prévenue et doit renvoyer l'argent.
     */
    confirmerReception: async (resId: number, recu: boolean) => {
        try {
            const response = await apiClient.post(`/api/client/remboursements/${resId}/confirmer`, { recu });
            return { statut: !!response.data?.statut, message: response.data?.message as string | undefined };
        } catch (error: any) {
            return { statut: false, message: error?.message || 'Envoi impossible. Vérifiez votre connexion et réessayez.' };
        }
    },
};
