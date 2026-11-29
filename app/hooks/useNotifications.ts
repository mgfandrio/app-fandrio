import { useState, useEffect, useRef, useCallback } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { notificationService } from '../services/notifications/notificationService';
import { ouvrirNotification } from '../utils/navigationNotification';
import { couleurs } from '../theme/ocean';

// Detect if running in Expo Go (push not supported since SDK 53)
const isExpoGo = Constants.appOwnership === 'expo';

// Lazy-load expo-notifications only outside Expo Go
let Notifications: typeof import('expo-notifications') | null = null;
let Device: typeof import('expo-device') | null = null;

if (!isExpoGo) {
    try {
        Notifications = require('expo-notifications');
        Device = require('expo-device');

        Notifications?.setNotificationHandler({
            handleNotification: async () => ({
                shouldShowAlert: true,
                shouldPlaySound: true,
                shouldSetBadge: true,
                shouldShowBanner: true,
                shouldShowList: true,
            }),
        });
    } catch {
        // expo-notifications not available
    }
}

/**
 * Canaux Android, créés une seule fois au démarrage :
 * - default : notifications ordinaires ;
 * - alertes : notifications urgentes (paiement à vérifier, remboursement...),
 *   importance maximale, lumière rouge et vibration longue.
 * Le serveur choisit le canal (`channelId`) selon l'urgence.
 */
let canauxCrees = false;
async function creerCanauxAndroid() {
    if (canauxCrees || Platform.OS !== 'android' || !Notifications) return;
    canauxCrees = true;
    try {
        await Notifications.setNotificationChannelAsync('default', {
            name: 'FANDRIO',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: couleurs.ocean800,
        });
        await Notifications.setNotificationChannelAsync('alertes', {
            name: 'Alertes urgentes',
            description: 'Paiements à vérifier, remboursements et versements à traiter',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 500, 250, 500, 250, 500],
            enableVibrate: true,
            lightColor: couleurs.danger,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
    } catch (error) {
        canauxCrees = false;
        console.warn('Création des canaux de notification impossible:', error);
    }
}
creerCanauxAndroid();

// Plusieurs écrans utilisent ce hook : une notification touchée n'ouvre l'écran qu'une fois
let derniereReponseTraitee: string | null = null;

export function useNotifications() {
    const [unreadCount, setUnreadCount] = useState(0);
    // Non lues urgentes (paiement à vérifier, remboursement...) : pastille rouge
    const [urgentCount, setUrgentCount] = useState(0);
    const [notifications, setNotifications] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const notificationListener = useRef<any>(null);
    const responseListener = useRef<any>(null);
    const intervalRef = useRef<any>(null);

    /**
     * Demander la permission et enregistrer le push token
     */
    const registerForPushNotifications = useCallback(async () => {
        if (!Notifications || !Device || !Device.isDevice || isExpoGo) {
            return;
        }

        // Les canaux doivent exister avant la première notification
        await creerCanauxAndroid();

        try {
            const { status: existingStatus } = await Notifications.getPermissionsAsync();
            let finalStatus = existingStatus;

            if (existingStatus !== 'granted') {
                const { status } = await Notifications.requestPermissionsAsync();
                finalStatus = status;
            }

            if (finalStatus !== 'granted') {
                return;
            }

            const projectId = Constants.expoConfig?.extra?.eas?.projectId;
            const tokenData = await Notifications.getExpoPushTokenAsync({
                projectId: projectId || undefined,
            });

            const token = tokenData.data;

            // Enregistrer le token côté serveur
            await notificationService.registerPushToken(token);

        } catch (error) {
            console.warn('Push notification registration failed:', error);
        }
    }, []);

    /**
     * Récupérer le nombre de non lues
     */
    const fetchUnreadCount = useCallback(async () => {
        try {
            const response = await notificationService.getUnreadCount();
            if (response.statut) {
                setUnreadCount(Number(response.count) || 0);
                setUrgentCount(Number(response.urgentes) || 0);
            }
        } catch {
            // Silently fail
        }
    }, []);

    /**
     * Récupérer les notifications
     */
    const fetchNotifications = useCallback(async (page: number = 1) => {
        setLoading(true);
        try {
            const response = await notificationService.getNotifications(page);
            if (response.statut) {
                if (page === 1) {
                    setNotifications(response.notifications);
                } else {
                    setNotifications(prev => [...prev, ...response.notifications]);
                }
            }
            return response;
        } catch {
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    /**
     * Marquer comme lue
     */
    const markAsRead = useCallback(async (notifId: number) => {
        try {
            await notificationService.markAsRead(notifId);
            setNotifications(prev =>
                prev.map(n => n.notif_id === notifId ? { ...n, notif_statut: 3 } : n)
            );
            setUnreadCount(prev => Math.max(0, prev - 1));
            fetchUnreadCount();
        } catch {
            // Silently fail
        }
    }, [fetchUnreadCount]);

    /**
     * Marquer toutes comme lues
     */
    const markAllAsRead = useCallback(async () => {
        try {
            await notificationService.markAllAsRead();
            setNotifications(prev => prev.map(n => ({ ...n, notif_statut: 3 })));
            setUnreadCount(0);
            setUrgentCount(0);
        } catch {
            // Silently fail
        }
    }, []);

    useEffect(() => {
        // Enregistrer pour les push notifications
        registerForPushNotifications();

        // Fetch initial count
        fetchUnreadCount();

        // Polling toutes les 30 secondes
        intervalRef.current = setInterval(fetchUnreadCount, 30000);

        // Listeners push (seulement hors Expo Go)
        if (Notifications && !isExpoGo) {
            notificationListener.current = Notifications.addNotificationReceivedListener(() => {
                fetchUnreadCount();
            });

            // Notification touchée : ouvrir l'écran concerné
            responseListener.current = Notifications.addNotificationResponseReceivedListener((reponse) => {
                fetchUnreadCount();
                const ident = reponse?.notification?.request?.identifier ?? null;
                if (ident && ident === derniereReponseTraitee) return;
                derniereReponseTraitee = ident;
                const data: any = reponse?.notification?.request?.content?.data || {};
                if (data.type) ouvrirNotification({ type: data.type, res_id: data.res_id });
            });
        }

        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
            if (notificationListener.current) notificationListener.current.remove();
            if (responseListener.current) responseListener.current.remove();
        };
    }, [registerForPushNotifications, fetchUnreadCount]);

    return {
        unreadCount,
        urgentCount,
        notifications,
        loading,
        fetchNotifications,
        fetchUnreadCount,
        markAsRead,
        markAllAsRead,
    };
}
