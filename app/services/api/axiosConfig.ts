import config from '@/app/config/env';
import { checkOnlineNow } from '@/app/hooks/useNetwork';
import { ApiError, ApiResponse } from '@/app/types/api';
import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';

// Créer l'instance axios
const apiClient: AxiosInstance = axios.create({
  baseURL: config.API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-API-KEY': config.X_API_KEY,
  },
});

// Intercepteur de requête pour ajouter le token + pré-check réseau
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // Court-circuit si on sait déjà qu'on est hors-ligne (évite un timeout 30s)
    const online = await checkOnlineNow();
    if (!online) {
      const err: any = new Error('Hors-ligne. Vérifiez votre connexion internet.');
      err.offline = true;
      err.isNetworkError = true;
      throw err;
    }
    try {
      const token = await SecureStore.getItemAsync('fandrioToken');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.warn('Erreur lors de la récupération du token:', error);
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

/** Messages français par code HTTP quand l'API n'en donne pas de lisible. */
const MESSAGES_STATUT: Record<number, string> = {
  401: 'Votre session a expiré. Reconnectez-vous.',
  403: 'Vous n\'avez pas accès à cette action.',
  404: 'Élément introuvable : il a peut-être été supprimé. Actualisez la page.',
  408: 'Le serveur met trop de temps à répondre. Réessayez dans un instant.',
  413: 'Le fichier est trop lourd. Choisissez une image plus petite (5 Mo maximum).',
  419: 'Votre session a expiré. Reconnectez-vous.',
  429: 'Trop d\'essais d\'affilée. Patientez une minute, puis réessayez.',
};

/** Textes techniques (anglais du framework, SQL…) qu'il ne faut jamais montrer tels quels. */
const TEXTE_TECHNIQUE = /unauthenticated|too many attempts|server error|no query results|sqlstate|exception|undefined|call to |stack trace|route \[/i;

/** Premier message d'erreur de champ (validation 422), quelle que soit la clé utilisée. */
function premierMessageChamp(erreurs: any): string | undefined {
  if (!erreurs || typeof erreurs !== 'object') return undefined;
  for (const v of Object.values(erreurs)) {
    const m = Array.isArray(v) ? v[0] : v;
    if (typeof m === 'string' && m.trim()) return m;
  }
  return undefined;
}

/** Transforme une réponse d'erreur de l'API en un message clair pour l'utilisateur. */
export function messageDepuisReponse(status: number, data: any): string {
  const erreurs = data?.erreurs ?? data?.errors;
  const brut: string | undefined = typeof data?.message === 'string' ? data.message.trim() : undefined;
  if (status >= 500) {
    // L'API filtre déjà ses messages techniques : une phrase française lisible est gardée
    return brut && !TEXTE_TECHNIQUE.test(brut)
      ? brut
      : 'Le serveur a rencontré un problème. Réessayez dans un instant ; si cela continue, contactez FANDRIO.';
  }
  if (status === 422) {
    const champ = premierMessageChamp(erreurs);
    if (champ && (!brut || /donn[ée]es invalides|given data was invalid|validation/i.test(brut))) return champ;
  }
  if (brut && !TEXTE_TECHNIQUE.test(brut)) return brut;
  return MESSAGES_STATUT[status] ?? premierMessageChamp(erreurs) ?? 'L\'action n\'a pas abouti. Réessayez dans un instant.';
}

let redirectionSessionEnCours = false;

// Intercepteur de réponse pour gérer les erreurs
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error: any) => {
    // Erreur lévée par notre pré-check hors-ligne
    if (error?.offline) {
      return Promise.reject({
        message: error.message || 'Hors-ligne. Vérifiez votre connexion internet.',
        erreurs: {},
        offline: true,
        isNetworkError: true,
      });
    }
    if (error.response) {
      // Erreur de réponse du serveur
      const { status, data } = error.response;

      // Token expiré ou non valide
      // On ne purge PAS la session si l'erreur vient de l'endpoint de
      // rafraîchissement du token : c'est le splash (verifierSession)
      // qui décidera quoi faire, pour ne pas casser le "Se souvenir de moi".
      const requestUrl: string = error.config?.url || '';

      // Mot de passe provisoire non changé : l'API refuse tout le reste
      if (status === 403 && data?.code === 'MDP_PROVISOIRE') {
        try {
          const json = await SecureStore.getItemAsync('fandrioUser');
          if (json) await SecureStore.setItemAsync('fandrioUser', JSON.stringify({ ...JSON.parse(json), mdp_provisoire: true }));
          router.replace('/screens/authentification/premierMotDePasse');
        } catch (e) {
          console.warn('Redirection mot de passe provisoire impossible:', e);
        }
      }
      const isRefreshEndpoint = requestUrl.includes('/api/rafraichir-token');

      const avaitUneSession = !!(await SecureStore.getItemAsync('fandrioToken').catch(() => null));
      if (status === 401 && !isRefreshEndpoint && avaitUneSession) {
        try {
          await SecureStore.deleteItemAsync('fandrioToken');
          await SecureStore.deleteItemAsync('fandrioUser');
        } catch (e) {
          console.warn('Erreur lors de la suppression du token:', e);
        }
        // Session expirée : retour à la connexion (une seule fois, même si plusieurs requêtes échouent)
        if (!redirectionSessionEnCours) {
          redirectionSessionEnCours = true;
          try { router.replace('/screens/authentification/loginScreen'); } catch {}
          setTimeout(() => { redirectionSessionEnCours = false; }, 3000);
        }
      }

      const message = status === 401 && avaitUneSession && !isRefreshEndpoint
        ? MESSAGES_STATUT[401]
        : messageDepuisReponse(status, data);
      const erreurs = data?.erreurs ?? data?.errors ?? {};
      return Promise.reject({
        message,
        erreurs,
        errors: erreurs,
        status,
        // Compatibilité : beaucoup d'écrans lisent encore error.response.data.message
        response: { status, data: { ...(typeof data === 'object' && data ? data : {}), message, erreurs } },
      });
    } else if (error.request) {
      // Pas de réponse du serveur (timeout / coupure pendant la requête)
      // Vérifier si c'est un problème réseau
      const stillOnline = await checkOnlineNow();
      return Promise.reject({
        message: stillOnline
          ? 'Le serveur ne répond pas. Réessayez dans un instant.'
          : 'Connexion perdue pendant l\'envoi. Réessayez dès que vous êtes en ligne.',
        erreurs: {},
        offline: !stillOnline,
        isNetworkError: true,
      });
    } else {
      // Erreur de configuration
      return Promise.reject({
        message: 'Une erreur inattendue est survenue.',
        erreurs: {},
      });
    }
  }
);

export default apiClient;

// Fonction helper pour gérer les réponses
export const handleApiResponse = <T>(response: any): ApiResponse<T> => {
  return {
    statut: response.data.statut || true,
    data: response.data.data,
    message: response.data.message,
  };
};

// Fonction helper pour gérer les erreurs
export const handleApiError = (error: any): ApiError => {
  return {
    statut: false,
    message: error.message || 'L\'action n\'a pas abouti. Réessayez dans un instant.',
    erreurs: error.erreurs || {},
  };
};

