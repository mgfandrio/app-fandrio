import apiClient, { handleApiError, handleApiResponse } from '../api/axiosConfig';

class CommissionService {
  private readonly BASE_PATH = '/api/admin/commissions';

  /**
   * Récupère le tableau de bord global des commissions
   */
  async getDashboard() {
    try {
      const response = await apiClient.get(`${this.BASE_PATH}/dashboard`);
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Vue globale : ce qui est dû (pas encore collecté) et ce qui est déjà dans le portefeuille FANDRIO
   */
  async getVueGlobale() {
    try {
      const response = await apiClient.get(`${this.BASE_PATH}/vue-globale`);
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Comptes mobile money de FANDRIO (où les compagnies versent la commission)
   */
  async getComptesFandrio() {
    try {
      const response = await apiClient.get('/api/admin/comptes-fandrio');
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Remplace la liste des comptes FANDRIO (un par opérateur)
   */
  async enregistrerComptesFandrio(comptes: { type_paie_id: number; numero: string; titulaire: string; actif?: boolean }[]) {
    try {
      const response = await apiClient.put('/api/admin/comptes-fandrio', { comptes });
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Évolution mois par mois : commissions, clients (nouveaux, actifs, perdus), compagnies
   */
  async getEvolution(mois = 12) {
    try {
      const response = await apiClient.get(`${this.BASE_PATH}/evolution`, { params: { mois } });
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Récupère la liste des compagnies avec résumé commissions
   */
  async getCompagnies(filtres?: { recherche?: string; suspendu?: boolean }) {
    try {
      const response = await apiClient.get(`${this.BASE_PATH}/compagnies`, { params: filtres });
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Récupère le détail des commissions d'une compagnie
   */
  async getDetailCompagnie(compagnieId: number) {
    try {
      const response = await apiClient.get(`${this.BASE_PATH}/compagnies/${compagnieId}`);
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Confirmer la réception d'une commission (2=facturée, 3=payée)
   */
  async confirmerReception(commId: number, statut: number) {
    try {
      const response = await apiClient.patch(`${this.BASE_PATH}/${commId}/statut`, { statut });
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Nombre de voyages par tranche de commission
   */
  async updateVersement(compagnieId: number, data: { seuil: number }) {
    try {
      const response = await apiClient.patch(`${this.BASE_PATH}/compagnies/${compagnieId}/versement`, data);
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Activer/Désactiver la commission pour une compagnie
   */
  async toggleCommission(compagnieId: number, actif: boolean) {
    try {
      const response = await apiClient.patch(`${this.BASE_PATH}/compagnies/${compagnieId}/toggle`, { actif });
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Récupère la liste des collectes avec filtres
   */
  async getCollectes(filtres?: { statut?: number; comp_id?: number; dues?: boolean; en_retard?: boolean; per_page?: number; page?: number }) {
    try {
      const response = await apiClient.get(`${this.BASE_PATH}/collectes`, { params: filtres });
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Récupère les collectes dues (rappels)
   */
  async getCollectesDues() {
    try {
      const response = await apiClient.get(`${this.BASE_PATH}/collectes/dues`);
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Récupère le détail d'une collecte (facture)
   */
  async getDetailCollecte(collecteId: number) {
    try {
      const response = await apiClient.get(`${this.BASE_PATH}/collectes/${collecteId}`);
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Confirmer une collecte
   */
  async confirmerCollecte(collecteId: number) {
    try {
      const response = await apiClient.post(`${this.BASE_PATH}/collectes/${collecteId}/confirmer`);
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Refuser un versement déclaré (référence introuvable) : la tranche redevient « à verser »
   */
  async refuserCollecte(collecteId: number, motif: string) {
    try {
      const response = await apiClient.post(`${this.BASE_PATH}/collectes/${collecteId}/refuser`, { motif });
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }

  /**
   * Relancer la compagnie pour une collecte non payée (une fois toutes les 12 h)
   */
  async relancerCollecte(collecteId: number) {
    try {
      const response = await apiClient.post(`${this.BASE_PATH}/collectes/${collecteId}/relancer`);
      return response.data;
    } catch (error: any) {
      return { statut: false, message: error.response?.data?.message || error?.message || 'Erreur réseau : la relance n’a pas été envoyée.' };
    }
  }

  /**
   * Historique des collectes d'une compagnie
   */
  async getHistoriqueCollectes(compagnieId: number) {
    try {
      const response = await apiClient.get(`${this.BASE_PATH}/collectes/compagnie/${compagnieId}`);
      return handleApiResponse(response);
    } catch (error) {
      return handleApiError(error);
    }
  }
}

export const commissionService = new CommissionService();
export default commissionService;
