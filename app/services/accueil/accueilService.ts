import * as SecureStore from 'expo-secure-store';
import apiClient from '../api/axiosConfig';

/**
 * Graine aléatoire propre à cet appareil (créée une fois, gardée ensuite).
 * Elle donne à chaque client son propre ordre des compagnies sur l'accueil :
 * toutes les compagnies ont ainsi la même visibilité.
 */
let graineEnMemoire: string | null = null;
async function graineAppareil(): Promise<string> {
    if (graineEnMemoire) return graineEnMemoire;
    try {
        let g = await SecureStore.getItemAsync('fandrioGraine');
        if (!g) {
            g = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
            await SecureStore.setItemAsync('fandrioGraine', g);
        }
        graineEnMemoire = g;
    } catch {
        graineEnMemoire = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    }
    return graineEnMemoire;
}

function position(latitude?: number, longitude?: number) {
    return latitude !== undefined && longitude !== undefined ? { lat: latitude, lng: longitude } : {};
}

/** Catégories cochées sur l'accueil (aucune = toutes). */
function filtreCategories(categories?: string[]) {
    return categories && categories.length ? { categories: categories.join(',') } : {};
}

export const accueilService = {
    /**
     * Données de l'accueil (compagnies + fil des voyages, une carte par compagnie),
     * avec priorité à la province du client et un ordre propre à cet appareil.
     * page > 1 : suite du fil ({ voyages, pagination }).
     * `categories` : cases cochées (classique, premium, vip) ; la réponse donne aussi
     * les catégories présentes dans tout le fil (`categories`).
     */
    getDonneesAccueil: async (latitude?: number, longitude?: number, page = 1, categories?: string[]) => {
        try {
            const params: any = { page, graine: await graineAppareil(), ...position(latitude, longitude), ...filtreCategories(categories) };
            const response = await apiClient.get('/api/accueil', { params });
            return {
                statut: true,
                data: response.data?.data || null,
            };
        } catch (error: any) {
            return {
                statut: false,
                message: error?.message || 'Les départs n’ont pas pu être chargés. Tirez vers le bas pour réessayer.',
                data: null,
            };
        }
    },

    /** Les autres voyages d'une compagnie (bouton « Voir les autres voyages » d'une carte). */
    autresVoyagesCompagnie: async (compId: number, latitude?: number, longitude?: number, page = 1, categories?: string[]) => {
        try {
            const response = await apiClient.get(`/api/accueil/compagnies/${compId}/voyages`, { params: { page, ...position(latitude, longitude), ...filtreCategories(categories) } });
            return { statut: true, data: response.data?.data || null };
        } catch (error: any) {
            return { statut: false, message: error?.message || 'Les voyages de cette compagnie n’ont pas pu être chargés. Réessayez.', data: null };
        }
    },
};
