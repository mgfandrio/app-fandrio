import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { reservationAdminService } from '@/app/services/reservations/reservationAdminService';
import { useConfirmDialog } from '@/app/components/common/ConfirmDialog';
import { Skeleton } from '@/app/components/common/Skeleton';
import { Bouton, Carte, ChampSaisie, EnTete, FeuilleModale, Texte } from '@/app/components/ui';
import { couleurs, formatAriary } from '@/app/theme/ocean';

/** Un paiement envoyé par un client, en attente de vérification par la compagnie. */
export interface PaiementAVerifier {
  res_id: number;
  billet: string;
  client?: string | null;
  telephone?: string | null;
  voyage?: string | null;
  voyage_id?: number;
  nb_places?: number;
  sieges?: (string | number)[];
  voyageurs?: string[];
  operateur?: string | null;
  reference?: string | null;
  part_payee?: number;
  montant_attendu: number;
  montant_total?: number;
  reste_au_guichet?: number;
  envoye_le?: string | null;
  minutes: number;
  en_retard?: boolean;
}

function Ligne({ libelle, valeur }: { libelle: string; valeur?: string | null }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Texte graisse="moyen" taille={13} couleur={couleurs.gris}>{libelle}</Texte>
      <Texte graisse="gras" taille={13} style={{ flexShrink: 1, textAlign: 'right' }}>{valeur || '—'}</Texte>
    </View>
  );
}

/** « 3 min », « 1 h 05 ». */
function duree(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  return `${h} h ${String(minutes % 60).padStart(2, '0')}`;
}

/**
 * « Paiements à vérifier » : les clients ont envoyé l'argent par mobile money et saisi la référence.
 * L'admin compare chaque référence avec le SMS reçu sur le téléphone de la compagnie,
 * puis confirme (le billet est envoyé) ou refuse (les places sont remises en vente).
 */
export const RenderVerifications = ({
  onMenu,
  onCompteur,
}: {
  onMenu?: () => void;
  /** Remonte le nombre à vérifier (pastille rouge du menu). */
  onCompteur?: (total: number) => void;
}) => {
  const { showDialog, DialogComponent } = useConfirmDialog();
  const [paiements, setPaiements] = useState<PaiementAVerifier[]>([]);
  const [comptes, setComptes] = useState<{ operateur: string; numero: string }[]>([]);
  const [delai, setDelai] = useState(10);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState<number | null>(null);
  const [refus, setRefus] = useState<PaiementAVerifier | null>(null);
  const [motif, setMotif] = useState('');
  const onCompteurRef = useRef(onCompteur);
  onCompteurRef.current = onCompteur;

  const message = (title: string, msg: string, type: 'success' | 'danger' | 'warning' = 'danger') =>
    showDialog({ title, message: msg, type, confirmText: 'OK', onConfirm: () => {}, onCancel: () => {} });

  const charger = useCallback(async () => {
    const r = await reservationAdminService.obtenirPaiementsAVerifier();
    if (r.statut) {
      setErreur(null);
      setPaiements(r.data.paiements || []);
      setComptes(r.data.comptes || []);
      setDelai(Number(r.data.delai_minutes) || 10);
      onCompteurRef.current?.(Number(r.data.total) || 0);
    } else {
      setErreur(r.message || 'Impossible de charger les paiements.');
    }
  }, []);

  useEffect(() => {
    charger().finally(() => setLoading(false));
    // Nouveaux paiements et minutes d'attente : rafraîchi toutes les 30 secondes
    const minuterie = setInterval(charger, 30000);
    return () => clearInterval(minuterie);
  }, [charger]);

  const onRefresh = async () => {
    setRefreshing(true);
    await charger();
    setRefreshing(false);
  };

  const confirmer = (p: PaiementAVerifier) => {
    showDialog({
      title: 'Confirmer ce paiement ?',
      message: `Vous avez bien reçu ${formatAriary(p.montant_attendu)} Ar${p.operateur ? ` par ${p.operateur}` : ''} avec la référence ${p.reference || '—'} ?\n\nLe client recevra aussitôt son billet.`,
      type: 'success',
      confirmText: 'Oui, j’ai reçu l’argent',
      cancelText: 'Pas encore',
      onConfirm: async () => {
        setEnvoi(p.res_id);
        try {
          const res = await reservationAdminService.confirmerPaiement(p.res_id);
          if (res?.statut) {
            message('Paiement confirmé', res.message || 'Le client a reçu son billet.', 'success');
          } else {
            message('Confirmation impossible', res?.message || 'Réessayez dans un instant.');
          }
          await charger();
        } finally {
          setEnvoi(null);
        }
      },
      onCancel: () => {},
    });
  };

  const refuser = async () => {
    const p = refus;
    if (!p) return;
    setEnvoi(p.res_id);
    try {
      const res = await reservationAdminService.refuserPaiement(p.res_id, motif.trim() || undefined);
      setRefus(null);
      if (res?.statut) {
        message('Paiement refusé', res.message || 'Les places sont de nouveau en vente et le client est prévenu.', 'success');
      } else {
        message('Refus impossible', res?.message || 'Réessayez dans un instant.');
      }
      await charger();
    } finally {
      setEnvoi(null);
    }
  };

  const nbRetard = paiements.filter((p) => p.en_retard || p.minutes >= delai).length;

  return (
    <View style={{ flex: 1, backgroundColor: couleurs.fond }}>
      <DialogComponent />
      <EnTete
        titre="Paiements à vérifier"
        sousTitre={loading ? undefined : paiements.length === 0 ? 'Tout est vérifié' : `${paiements.length} à vérifier${nbRetard ? ` · ${nbRetard} en retard` : ''}`}
        gauche="menu"
        onGauche={onMenu}
      />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={couleurs.ocean800} colors={[couleurs.ocean800]} />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Rappel : où regarder */}
        <View style={{ gap: 8, padding: 14, borderRadius: 16, backgroundColor: couleurs.alerteFond }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={couleurs.alerte} />
            <Texte graisse="gras" taille={13.5} couleur={couleurs.alerte} style={{ flex: 1, lineHeight: 19 }}>
              Comparez chaque référence avec le SMS reçu sur le téléphone de la compagnie : même référence et même montant.
            </Texte>
          </View>
          {comptes.length > 0 && (
            <View style={{ gap: 2, paddingLeft: 30 }}>
              {comptes.map((c, i) => (
                <Texte key={`${c.operateur}-${i}`} graisse="moyen" taille={13} couleur={couleurs.alerte}>
                  {c.operateur} : {c.numero}
                </Texte>
              ))}
            </View>
          )}
        </View>

        {loading ? (
          [1, 2].map((i) => <Skeleton key={i} height={240} borderRadius={16} />)
        ) : erreur && paiements.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 32, gap: 10 }}>
            <Ionicons name="cloud-offline-outline" size={38} color={couleurs.grisClair} />
            <Texte graisse="gras" taille={14} centre>{erreur}</Texte>
            <Bouton titre="Réessayer" variante="secondaire" compact onPress={onRefresh} />
          </View>
        ) : paiements.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 36, gap: 6 }}>
            <Ionicons name="checkmark-done-circle-outline" size={42} color={couleurs.succesVif} />
            <Texte graisse="tresGras" taille={16}>Aucun paiement à vérifier</Texte>
            <Texte graisse="moyen" taille={13} couleur={couleurs.gris} centre>
              Vous serez prévenu par notification dès qu’un client envoie un paiement.
            </Texte>
          </View>
        ) : (
          paiements.map((p) => {
            const retard = p.en_retard || p.minutes >= delai;
            const moitie = Number(p.part_payee) === 50;
            return (
              <Carte key={p.res_id} style={{ gap: 12, borderColor: retard ? couleurs.dangerBord : couleurs.ligne }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <Texte graisse="gras" taille={13} couleur={couleurs.gris} numberOfLines={1} style={{ flex: 1 }}>
                    {p.operateur || 'Mobile money'} · billet {p.billet}
                  </Texte>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 24, borderRadius: 8, backgroundColor: retard ? couleurs.dangerFond : couleurs.neutreFond }}>
                    <Ionicons name="time-outline" size={13} color={retard ? couleurs.danger : couleurs.neutre} />
                    <Texte graisse="tresGras" taille={12} couleur={retard ? couleurs.danger : couleurs.neutre}>
                      {retard ? `En retard · ${duree(p.minutes)}` : `Attend depuis ${duree(p.minutes)}`}
                    </Texte>
                  </View>
                </View>

                {/* Référence en très gros : c'est ce qu'on compare au SMS */}
                <View style={{ alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, borderRadius: 14, backgroundColor: couleurs.ocean50, gap: 2 }}>
                  <Texte variante="etiquette">Référence</Texte>
                  <Texte graisse="tresGras" taille={28} couleur={couleurs.ocean950} centre selectable style={{ letterSpacing: 1 }}>
                    {p.reference || '—'}
                  </Texte>
                </View>

                <View style={{ alignItems: 'center', gap: 2 }}>
                  <Texte variante="etiquette">Montant attendu</Texte>
                  <Texte variante="montant" taille={24}>{formatAriary(Number(p.montant_attendu) || 0)} Ar</Texte>
                  {moitie && (
                    <Texte graisse="gras" taille={12.5} couleur={couleurs.alerte} centre>
                      Moitié payée — reste {formatAriary(Number(p.reste_au_guichet) || 0)} Ar à encaisser au guichet le jour du voyage
                    </Texte>
                  )}
                </View>

                <View style={{ gap: 6, padding: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: couleurs.fond }}>
                  <Ligne libelle="Client" valeur={[p.client, p.telephone].filter(Boolean).join(' · ')} />
                  <Ligne libelle="Voyage" valeur={p.voyage} />
                  <Ligne
                    libelle={`${p.nb_places || p.sieges?.length || 0} place${(p.nb_places || 0) > 1 ? 's' : ''}`}
                    valeur={p.sieges?.length ? `Siège${p.sieges.length > 1 ? 's' : ''} ${p.sieges.join(', ')}` : undefined}
                  />
                  {!!p.voyageurs?.length && <Ligne libelle="Voyageurs" valeur={p.voyageurs.filter(Boolean).join(', ')} />}
                  <Ligne libelle="Envoyé le" valeur={p.envoye_le} />
                </View>

                <Bouton titre="Confirmer le paiement" variante="succes" icone="checkmark-circle-outline" onPress={() => confirmer(p)} chargement={envoi === p.res_id} />
                <Bouton
                  titre="Refuser"
                  variante="danger"
                  icone="close-circle-outline"
                  desactive={envoi === p.res_id}
                  onPress={() => {
                    setMotif('');
                    setRefus(p);
                  }}
                />
              </Carte>
            );
          })
        )}
      </ScrollView>

      <FeuilleModale
        visible={!!refus}
        onClose={() => setRefus(null)}
        titre="Refuser ce paiement ?"
        sousTitre={refus ? `Référence ${refus.reference || '—'} · ${formatAriary(Number(refus.montant_attendu) || 0)} Ar` : undefined}
        pied={<Bouton titre="Oui, refuser le paiement" variante="dangerPlein" onPress={refuser} chargement={!!refus && envoi === refus.res_id} />}
      >
        <View style={{ paddingHorizontal: 20, paddingBottom: 8, gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12, backgroundColor: couleurs.dangerFond }}>
            <Ionicons name="warning-outline" size={20} color={couleurs.danger} />
            <Texte graisse="gras" taille={13} couleur={couleurs.danger} style={{ flex: 1, lineHeight: 19 }}>
              Refusez seulement si vous n’avez reçu aucun SMS avec cette référence. La réservation sera annulée, les places remises en vente et le client prévenu. Impossible de revenir en arrière.
            </Texte>
          </View>
          <ChampSaisie
            libelle="Motif (facultatif)"
            value={motif}
            onChangeText={setMotif}
            placeholder="Ex. : aucun paiement reçu avec cette référence"
            maxLength={300}
            multiline
            style={{ minHeight: 80, textAlignVertical: 'top' }}
            aide="Le client verra ce motif dans l’application."
          />
        </View>
      </FeuilleModale>
    </View>
  );
};

export default RenderVerifications;
