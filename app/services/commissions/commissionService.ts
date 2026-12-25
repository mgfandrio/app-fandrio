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
  async getCompagnies(filtres?: { recherche?: string }) {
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
}

export const commissionService = new CommissionService();
export default commissionService;
