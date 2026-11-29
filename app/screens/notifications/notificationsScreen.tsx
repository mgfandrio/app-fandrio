import React, { useEffect, useCallback, useState } from 'react';
import { View, ScrollView, RefreshControl, Pressable, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNotifications } from '@/app/hooks/useNotifications';
import { Skeleton } from '@/app/components/common/Skeleton';
import { Bouton, EnTete, Texte } from '@/app/components/ui';
import { couleurs, tonalites, Tonalite } from '@/app/theme/ocean';
import { ouvrirNotification } from '@/app/utils/navigationNotification';

type NomIcone = keyof typeof Ionicons.glyphMap;

/** Icône et tonalité selon le type de notification (1 confirmée, 2 rappel, 3 annulée, 4 billet). */
const getNotifIcon = (type: number): { nom: NomIcone; tonalite: Tonalite } => {
    switch (type) {
        case 1: return { nom: 'checkmark-circle', tonalite: 'succes' };
        case 2: return { nom: 'alarm', tonalite: 'alerte' };
        case 3: return { nom: 'close-circle', tonalite: 'danger' };
        case 4: return { nom: 'ticket', tonalite: 'info' };
        case 13: return { nom: 'bus', tonalite: 'info' }; // voiture en route vers vous
        case 14: return { nom: 'flag', tonalite: 'succes' }; // voiture arrivée
        case 15: return { nom: 'warning', tonalite: 'danger' }; // voiture en retard
        case 16: return { nom: 'time', tonalite: 'alerte' }; // embarquement non clôturé
        case 17: return { nom: 'people', tonalite: 'neutre' }; // partenariat
        case 12: return { nom: 'checkmark-circle', tonalite: 'succes' }; // paiement confirmé : billet prêt
        case 20: return { nom: 'cash', tonalite: 'danger' }; // paiement à vérifier (compagnie)
        case 21: return { nom: 'close-circle', tonalite: 'danger' }; // paiement refusé (client)
        case 22: return { nom: 'wallet', tonalite: 'danger' }; // remboursement à confirmer (client)
        case 23: return { nom: 'refresh-circle', tonalite: 'danger' }; // remboursement à faire / non reçu (compagnie)
        case 24: return { nom: 'cash', tonalite: 'danger' }; // versement de commission à vérifier (admin)
        case 25: return { nom: 'alert-circle', tonalite: 'danger' }; // versement de commission refusé (compagnie)
        default: return { nom: 'notifications', tonalite: 'neutre' };
    }
};

const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffH = Math.floor(diffMs / 3600000);
    const diffD = Math.floor(diffMs / 86400000);

    if (diffMin < 1) return "À l'instant";
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    if (diffH < 24) return `Il y a ${diffH} h`;
    if (diffD < 7) return `Il y a ${diffD} j`;
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

/**
 * Une notification : fond légèrement bleuté et point tant qu'elle n'est pas lue.
 * Urgente (paiement à vérifier, remboursement...) : tout en ROUGE.
 */
function LigneNotification({ notif, onPress }: { notif: any; onPress: () => void }) {
    const [presse, setPresse] = useState(false);
    const type = Number(notif.notif_type);
    const urgent = notif.urgent === true || (type >= 20 && type <= 25);
    const icone = urgent ? { nom: getNotifIcon(type).nom, tonalite: 'danger' as Tonalite } : getNotifIcon(type);
    const t = tonalites[icone.tonalite];
    const nonLue = notif.notif_statut !== 3;
    const bord = urgent ? (nonLue ? couleurs.danger : couleurs.dangerBord) : nonLue ? couleurs.ocean200 : couleurs.ligne;
    const fond = presse ? (urgent ? couleurs.dangerBord : couleurs.ocean50) : urgent ? couleurs.dangerFond : nonLue ? '#F5F9FE' : couleurs.surface;
    return (
        <Pressable
            onPress={onPress}
            onPressIn={() => setPresse(true)}
            onPressOut={() => setPresse(false)}
            accessibilityRole="button"
            accessibilityLabel={`${urgent ? 'Urgent. ' : ''}${nonLue ? 'Non lue. ' : ''}${notif.notif_titre}. ${notif.notif_message}`}
            style={{
                flexDirection: 'row',
                gap: 12,
                padding: 14,
                borderRadius: 16,
                borderWidth: urgent && nonLue ? 1.5 : 1,
                borderColor: bord,
                backgroundColor: fond,
            }}
        >
            <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: urgent ? couleurs.danger : t.fond, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={icone.nom} size={21} color={urgent ? couleurs.surface : t.texte} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Texte graisse={nonLue ? 'tresGras' : 'gras'} taille={14.5} couleur={urgent ? couleurs.danger : nonLue ? couleurs.encre : couleurs.encreDouce} numberOfLines={1} style={{ flex: 1 }}>
                        {notif.notif_titre}
                    </Texte>
                    {nonLue && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: urgent ? couleurs.danger : couleurs.ocean500 }} />}
                </View>
                <Texte graisse="moyen" taille={13} couleur={urgent ? couleurs.danger : couleurs.encreDouce} numberOfLines={urgent ? 5 : 3} style={{ lineHeight: 19 }}>
                    {notif.notif_message}
                </Texte>
                <Texte variante="legende" taille={11.5}>{formatDate(notif.created_at)}</Texte>
            </View>
        </Pressable>
    );
}

export default function NotificationsScreen() {
    const insets = useSafeAreaInsets();
    const { notifications, loading, unreadCount, fetchNotifications, markAsRead, markAllAsRead } = useNotifications();
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        fetchNotifications(1);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchNotifications(1);
        setRefreshing(false);
    };

    const handleNotificationPress = useCallback(async (notif: any) => {
        if (notif.notif_statut !== 3) markAsRead(notif.notif_id);

        // Écran lié au type (paiement à vérifier, remboursement, réservation...)
        ouvrirNotification({ type: notif.notif_type, res_id: notif.res_id }, true);
    }, [markAsRead]);

    return (
        <View style={{ flex: 1, backgroundColor: couleurs.fond }}>
            <Stack.Screen options={{ headerShown: false }} />
            <StatusBar barStyle="dark-content" backgroundColor={couleurs.surface} />
            <EnTete
                titre="Notifications"
                sousTitre={unreadCount > 0 ? `${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : 'Tout est lu'}
                droite={unreadCount > 0 ? <Bouton titre="Tout lire" variante="lien" compact onPress={markAllAsRead} /> : undefined}
            />

            <ScrollView
                contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 8, flexGrow: 1 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={couleurs.ocean800} colors={[couleurs.ocean800]} />}
                showsVerticalScrollIndicator={false}
            >
                {loading && notifications.length === 0 ? (
                    [1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={92} borderRadius={16} />)
                ) : notifications.length === 0 ? (
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60, gap: 6 }}>
                        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: couleurs.ocean50, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
                            <Ionicons name="notifications-off-outline" size={32} color={couleurs.ocean800} />
                        </View>
                        <Texte graisse="tresGras" taille={15}>Aucune notification</Texte>
                        <Texte variante="legende" centre>Vous serez prévenu des confirmations, rappels et annulations.</Texte>
                    </View>
                ) : (
                    notifications.map((notif: any) => (
                        <LigneNotification key={notif.notif_id} notif={notif} onPress={() => handleNotificationPress(notif)} />
                    ))
                )}
            </ScrollView>
        </View>
    );
}
