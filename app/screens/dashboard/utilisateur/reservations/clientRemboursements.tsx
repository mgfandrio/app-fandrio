import React, { useEffect, useState, useCallback } from 'react';
import { View, ScrollView, RefreshControl, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { remboursementService } from '@/app/services/remboursements/remboursementService';
import { Skeleton } from '@/app/components/common/Skeleton';
import { Bouton, Carte, EnTete, Pastille, Texte } from '@/app/components/ui';
import { useConfirmDialog } from '@/app/components/common/ConfirmDialog';
import { couleurs, formatAriary, tonalites, Tonalite } from '@/app/theme/ocean';

interface Remboursement {
    res_id: number;
    res_numero: string;
    voyage: { trajet: string; date: string; heure: string; compagnie?: string };
    montant: number;
    statut: number; // 1 = en attente de la compagnie, 2 = envoyé (à confirmer par vous), 4 = reçu
    statut_label: string;
    a_confirmer?: boolean;
    confirme_le?: string | null;
    date_traitement: string | null;
    reference: string | null;
    note: string | null;
    date_annulation: string;
}

const TONALITE: Record<number, Tonalite> = { 1: 'alerte', 2: 'info', 4: 'succes', 3: 'neutre' };

/** Encadré coloré sous une carte de remboursement (référence, motif, info). */
function Encadre({ tonalite, titre, children }: { tonalite: Tonalite; titre?: string; children: React.ReactNode }) {
    const t = tonalites[tonalite];
    return (
        <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: t.fond, gap: 3 }}>
            {!!titre && <Texte graisse="tresGras" taille={10.5} couleur={t.texte} style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>{titre}</Texte>}
            {children}
        </View>
    );
}

export default function ClientRemboursementsScreen() {
    const insets = useSafeAreaInsets();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [items, setItems] = useState<Remboursement[]>([]);
    const [stats, setStats] = useState<{ en_attente: number; a_confirmer?: number; total_a_recevoir: number; total_recu: number } | null>(null);
    const [envoi, setEnvoi] = useState<number | null>(null);
    const { showDialog, DialogComponent } = useConfirmDialog();

    const message = (title: string, msg: string, type: 'success' | 'danger' | 'info' = 'info') =>
        showDialog({ title, message: msg, type, confirmText: 'OK', onConfirm: () => {}, onCancel: () => {} });

    const charger = useCallback(async () => {
        try {
            const res = await remboursementService.obtenirMesRemboursements(1);
            if (res.statut && res.data) {
                setItems(res.data.items || []);
                setStats(res.data.stats || null);
            }
        } catch (e) {
            console.error('Erreur chargement remboursements:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        charger();
    }, [charger]);

    const onRefresh = () => {
        setRefreshing(true);
        charger();
    };

    /** « Oui, je l'ai reçu » / « Non, rien reçu » : toujours après confirmation. */
    const repondre = (r: Remboursement, recu: boolean) => {
        const montant = `${formatAriary(r.montant)} Ar`;
        showDialog({
            title: recu ? 'Vous avez bien reçu l’argent ?' : 'Vous n’avez rien reçu ?',
            message: recu
                ? `Confirmez seulement si les ${montant} sont bien arrivés sur votre compte mobile money (référence ${r.reference || '—'}). Le remboursement sera terminé.`
                : `Vérifiez d’abord vos SMS (référence ${r.reference || '—'}). La compagnie sera prévenue et devra vous renvoyer les ${montant}.`,
            type: recu ? 'success' : 'warning',
            confirmText: recu ? 'Oui, je l’ai reçu' : 'Non, rien reçu',
            cancelText: 'Retour',
            onConfirm: async () => {
                setEnvoi(r.res_id);
                try {
                    const rep = await remboursementService.confirmerReception(r.res_id, recu);
                    if (rep.statut) {
                        message(recu ? 'Merci !' : 'C’est noté', rep.message || (recu ? 'Le remboursement est terminé.' : 'La compagnie est prévenue.'), 'success');
                        await charger();
                    } else {
                        message('Envoi impossible', rep.message || 'Réessayez dans un instant.', 'danger');
                    }
                } finally {
                    setEnvoi(null);
                }
            },
            onCancel: () => {},
        });
    };

    return (
        <View style={{ flex: 1, backgroundColor: couleurs.fond }}>
            <StatusBar barStyle="dark-content" backgroundColor={couleurs.surface} />
            <DialogComponent />
            <EnTete titre="Remboursements" sousTitre="Voyages annulés par la compagnie" />

            {loading ? (
                <View style={{ padding: 16, gap: 12 }}>
                    <Skeleton height={112} borderRadius={20} />
                    {[1, 2, 3].map((i) => <Skeleton key={i} height={120} borderRadius={16} />)}
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={couleurs.ocean800} colors={[couleurs.ocean800]} />}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Résumé */}
                    <Carte marine style={{ flexDirection: 'row' }}>
                        <View style={{ flex: 1, gap: 2 }}>
                            <Texte graisse="gras" taille={10.5} couleur={couleurs.texteSurMarine} style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>À recevoir</Texte>
                            <Texte variante="montant" taille={21} couleur="#FFFFFF">{formatAriary(stats?.total_a_recevoir ?? 0)} Ar</Texte>
                            <Texte graisse="moyen" taille={12} couleur={couleurs.texteSurMarine}>
                                {stats?.en_attente ?? 0} en attente{stats?.a_confirmer ? ` · ${stats.a_confirmer} à confirmer` : ''}
                            </Texte>
                        </View>
                        <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.14)', marginHorizontal: 14 }} />
                        <View style={{ flex: 1, gap: 2 }}>
                            <Texte graisse="gras" taille={10.5} couleur={couleurs.texteSurMarine} style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>Déjà reçu</Texte>
                            <Texte variante="montant" taille={21} couleur="#FFFFFF">{formatAriary(stats?.total_recu ?? 0)} Ar</Texte>
                        </View>
                    </Carte>

                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 14, backgroundColor: couleurs.ocean50 }}>
                        <Ionicons name="information-circle-outline" size={18} color={couleurs.ocean800} style={{ marginTop: 1 }} />
                        <Texte graisse="gras" taille={12.5} couleur={couleurs.encreDouce} style={{ flex: 1, lineHeight: 18 }}>
                            Remboursement uniquement quand la compagnie annule le voyage. Si vous annulez vous-même, vous n'êtes pas remboursé.
                        </Texte>
                    </View>

                    {items.length === 0 ? (
                        <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 16, gap: 6 }}>
                            <Ionicons name="checkmark-done-circle-outline" size={42} color={couleurs.grisClair} />
                            <Texte graisse="tresGras" taille={15}>Aucun remboursement</Texte>
                            <Texte variante="legende" centre>Si une compagnie annule votre voyage, le remboursement apparaîtra ici.</Texte>
                        </View>
                    ) : (
                        items.map((r) => (
                            <Carte key={r.res_id}>
                                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                                        <Texte graisse="tresGras" taille={14.5} numberOfLines={1}>{r.voyage.trajet}</Texte>
                                        <Texte variante="legende" numberOfLines={1}>
                                            {r.voyage.date} · {r.voyage.heure}{r.voyage.compagnie ? ` · ${r.voyage.compagnie}` : ''}
                                        </Texte>
                                        <Texte variante="legende" taille={11.5}>N° {r.res_numero}</Texte>
                                    </View>
                                    <Pastille libelle={r.statut_label} tonalite={TONALITE[Number(r.statut)] || 'neutre'} />
                                </View>

                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: couleurs.separateur }}>
                                    <Texte graisse="moyen" taille={13.5} couleur={couleurs.gris}>Montant</Texte>
                                    <Texte variante="montant" taille={17}>{formatAriary(r.montant)} Ar</Texte>
                                </View>

                                {(r.a_confirmer || Number(r.statut) === 2) && (
                                    <Encadre tonalite="info" titre="La compagnie dit avoir envoyé l'argent">
                                        {!!r.reference && <Texte graisse="tresGras" taille={15}>Référence : {r.reference}</Texte>}
                                        {!!r.date_traitement && <Texte variante="legende">Envoyé le {r.date_traitement}</Texte>}
                                        <Texte graisse="moyen" taille={13} couleur={couleurs.encreDouce} style={{ lineHeight: 19, marginTop: 4 }}>
                                            Regardez vos SMS mobile money. Avez-vous reçu {formatAriary(r.montant)} Ar ?
                                        </Texte>
                                        <View style={{ gap: 8, marginTop: 8 }}>
                                            <Bouton titre="Oui, je l'ai reçu" icone="checkmark-circle-outline" variante="succes" onPress={() => repondre(r, true)} chargement={envoi === r.res_id} />
                                            <Bouton titre="Non, rien reçu" icone="close-circle-outline" variante="danger" onPress={() => repondre(r, false)} desactive={envoi === r.res_id} />
                                        </View>
                                    </Encadre>
                                )}
                                {Number(r.statut) === 4 && (
                                    <Encadre tonalite="succes" titre="Remboursement reçu">
                                        {!!r.reference && <Texte graisse="tresGras" taille={13.5}>Référence : {r.reference}</Texte>}
                                        {!!(r.confirme_le || r.date_traitement) && <Texte variante="legende">Confirmé le {r.confirme_le || r.date_traitement}</Texte>}
                                    </Encadre>
                                )}
                                {Number(r.statut) === 1 && (
                                    <Encadre tonalite="alerte">
                                        <Texte graisse="moyen" taille={12.5} couleur={couleurs.encreDouce}>
                                            La compagnie doit vous envoyer cet argent. Vous recevrez une notification dès qu'elle l'aura envoyé.
                                        </Texte>
                                    </Encadre>
                                )}
                            </Carte>
                        ))
                    )}
                </ScrollView>
            )}
        </View>
    );
}
