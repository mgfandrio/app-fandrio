import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Ionicons } from '@expo/vector-icons';
import { remboursementAdminService } from '@/app/services/remboursements/remboursementAdminService';
import { useConfirmDialog } from '@/app/components/common/ConfirmDialog';
import { Skeleton } from '@/app/components/common/Skeleton';
import { Bouton, Carte, ChampSaisie, EnTete, Segmente, Texte } from '@/app/components/ui';
import { couleurs, formatAriary, tonalites } from '@/app/theme/ocean';

type Filtre = 'en_attente' | 'traites' | 'recus';

/** État d'un remboursement : couleur + mot (contestation du client en rouge). */
function Etiquette({ r }: { r: any }) {
  const statut = Number(r.statut);
  const conteste = statut === 1 && Number(r.contestations) > 0;
  const ton = conteste ? 'danger' : statut === 1 ? 'alerte' : statut === 2 ? 'info' : statut === 4 ? 'succes' : 'neutre';
  const t = tonalites[ton];
  const libelle = r.statut_label || (statut === 1 ? 'À rembourser' : statut === 2 ? 'En attente de confirmation du client' : statut === 4 ? 'Reçu par le client' : 'Ancien refus');
  return (
    <View style={{ alignSelf: 'flex-start', minHeight: 22, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: t.fond, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {conteste && <Ionicons name="alert-circle" size={13} color={t.texte} />}
      <Texte graisse="gras" taille={11} couleur={t.texte}>{libelle}</Texte>
    </View>
  );
}

function Ligne({ libelle, valeur }: { libelle: string; valeur?: string | null }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Texte graisse="moyen" taille={12.5} couleur={couleurs.gris}>{libelle}</Texte>
      <Texte graisse="gras" taille={12.5} style={{ flexShrink: 1, textAlign: 'right' }}>{valeur || '—'}</Texte>
    </View>
  );
}

/**
 * Onglet « Remboursements » : voyages annulés par la compagnie.
 * À rembourser -> la compagnie envoie l'argent et saisit la référence ;
 * Attente du client -> le client confirme qu'il a reçu (ou non) ; Reçus.
 * La compagnie ne peut pas refuser un remboursement.
 */
export const RenderRemboursements = ({ onMenu }: { onMenu?: () => void }) => {
  const { showDialog, DialogComponent } = useConfirmDialog();
  const [filtre, setFiltre] = useState<Filtre>('en_attente');
  const [items, setItems] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ouvert, setOuvert] = useState<number | null>(null);
  const [references, setReferences] = useState<Record<number, string>>({});
  const [envoi, setEnvoi] = useState<number | null>(null);

  const message = (title: string, msg: string, type: 'success' | 'danger' | 'warning' = 'danger') =>
    showDialog({ title, message: msg, type, confirmText: 'OK', onConfirm: () => {}, onCancel: () => {} });

  const charger = useCallback(async (f: Filtre) => {
    const [l, s] = await Promise.all([remboursementAdminService.obtenirListe({ statut: f, per_page: 50 }).catch(() => null), remboursementAdminService.obtenirStatistiques().catch(() => null)]);
    const liste = l?.statut && l.data ? l.data.items || [] : [];
    setItems(liste);
    if (s?.statut && s.data) setStats(s.data);
    // La première demande à traiter est dépliée
    setOuvert(f === 'en_attente' && liste[0] ? liste[0].res_id : null);
  }, []);

  useEffect(() => {
    setLoading(true);
    charger(filtre).finally(() => setLoading(false));
  }, [filtre, charger]);

  const onRefresh = async () => {
    setRefreshing(true);
    await charger(filtre);
    setRefreshing(false);
  };

  const marquerRembourse = async (r: any) => {
    const reference = (references[r.res_id] || '').trim();
    if (reference.length < 3) return message('Référence manquante', 'Saisissez la référence reçue par SMS après l’envoi de l’argent.', 'warning');
    const ok = await new Promise<boolean>((resolve) =>
      showDialog({
        title: 'Vous avez envoyé l’argent ?',
        message: `${formatAriary(Number(r.montant) || 0)} Ar à ${r.client?.nom || 'ce client'}, référence ${reference}. Le client devra confirmer qu’il l’a bien reçu.`,
        type: 'warning',
        confirmText: 'Oui, c’est envoyé',
        cancelText: 'Pas encore',
        onConfirm: () => resolve(true),
        onCancel: () => resolve(false),
      }),
    );
    if (!ok) return;
    setEnvoi(r.res_id);
    try {
      const res = await remboursementAdminService.marquerTraite(r.res_id, { reference });
      if (res?.statut) {
        message('Remboursement enregistré', res?.message || `${r.client?.nom || 'Le client'} va confirmer qu’il l’a bien reçu.`, 'success');
        await charger(filtre);
      } else message('Action impossible', res?.message || 'Le remboursement n’a pas été enregistré. Vérifiez votre connexion et réessayez.');
    } finally {
      setEnvoi(null);
    }
  };

  const aRendre = Number(stats?.en_attente?.montant) || 0;
  const nbATraiter = Number(stats?.en_attente?.nombre) || 0;
  const nbNonRecus = Number(stats?.non_recus) || 0;
  const nbAttente = Number(stats?.traites?.nombre) || 0;

  return (
    <View style={{ flex: 1, backgroundColor: couleurs.fond }}>
      <DialogComponent />
      <EnTete titre="Remboursements" sousTitre={stats ? (aRendre ? `${formatAriary(aRendre)} Ar à rendre` : 'Rien à rendre') : undefined} gauche="menu" onGauche={onMenu} />
      <KeyboardAwareScrollView bottomOffset={24}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={couleurs.ocean800} colors={[couleurs.ocean800]} />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Segmente<Filtre>
          libelleAccessible="Statut"
          valeur={filtre}
          onChange={setFiltre}
          options={[
            { valeur: 'en_attente', libelle: 'À rembourser', compteur: nbATraiter || undefined },
            { valeur: 'traites', libelle: 'Attente du client', compteur: nbAttente || undefined },
            { valeur: 'recus', libelle: 'Reçus' },
          ]}
        />

        {filtre === 'en_attente' && nbNonRecus > 0 && (
          <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, backgroundColor: couleurs.dangerFond, borderWidth: 1, borderColor: couleurs.dangerBord }}>
            <Ionicons name="alert-circle" size={20} color={couleurs.danger} />
            <Texte graisse="gras" taille={13} couleur={couleurs.danger} style={{ flex: 1, lineHeight: 19 }}>
              {nbNonRecus === 1 ? 'Un client dit n’avoir rien reçu' : `${nbNonRecus} clients disent n’avoir rien reçu`}. Vérifiez le numéro, renvoyez l’argent puis saisissez la nouvelle référence.
            </Texte>
          </View>
        )}

        {loading ? (
          [1, 2].map((i) => <Skeleton key={i} height={130} borderRadius={16} />)
        ) : items.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 36, gap: 6 }}>
            <Ionicons name="checkmark-done-circle-outline" size={38} color={couleurs.grisClair} />
            <Texte graisse="tresGras" taille={15}>
              {filtre === 'en_attente' ? 'Aucun remboursement à faire' : filtre === 'traites' ? 'Aucun client à attendre' : 'Aucun remboursement reçu'}
            </Texte>
          </View>
        ) : (
          items.map((r) => {
            const deplie = ouvert === r.res_id && r.statut === 1;
            const conteste = r.statut === 1 && Number(r.contestations) > 0;
            return (
              <Carte key={r.res_id} style={{ gap: 12, borderColor: conteste ? couleurs.danger : deplie ? couleurs.ocean200 : couleurs.ligne, backgroundColor: conteste ? couleurs.dangerFond : couleurs.surface }}>
                <Pressable onPress={() => r.statut === 1 && setOuvert(deplie ? null : r.res_id)} disabled={r.statut !== 1} accessibilityRole="button" style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Texte graisse="tresGras" taille={15} numberOfLines={1}>{r.client?.nom || 'Client'}</Texte>
                      <Texte graisse="moyen" taille={12} couleur={couleurs.gris} numberOfLines={1}>
                        {[r.res_numero, r.voyage?.trajet, r.voyage?.date].filter(Boolean).join(' · ')}
                      </Texte>
                    </View>
                    <Texte variante="montant" taille={17}>{formatAriary(Number(r.montant) || 0)} Ar</Texte>
                  </View>
                  <Etiquette r={r} />
                </Pressable>

                {(deplie || r.statut !== 1) && (
                  <View style={{ gap: 6, padding: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: couleurs.fond }}>
                    <Ligne libelle="À renvoyer sur" valeur={[r.paiement?.type, r.paiement?.numero || r.client?.telephone].filter(Boolean).join(' · ')} />
                    <Ligne libelle="Voyage annulé le" valeur={r.date_annulation} />
                    {conteste && <Ligne libelle="Ancienne référence" valeur={r.reference} />}
                    {(r.statut === 2 || r.statut === 4) && <Ligne libelle="Référence" valeur={r.reference} />}
                    {(r.statut === 2 || r.statut === 4) && <Ligne libelle="Envoyé le" valeur={r.date_traitement} />}
                    {r.statut === 4 && r.canal !== 'guichet' && <Ligne libelle="Reçu confirmé le" valeur={r.confirme_le} />}
                    {r.statut === 3 && <Ligne libelle="Note" valeur={r.note} />}
                  </View>
                )}

                {deplie && (
                  <>
                    <ChampSaisie
                      libelle={conteste ? 'Nouvelle référence du transfert' : 'Référence du transfert'}
                      value={references[r.res_id] || ''}
                      onChangeText={(t) => setReferences((x) => ({ ...x, [r.res_id]: t }))}
                      placeholder="Ex. : MP261108.0915.B12345"
                      filtre="reference"
                      maxLength={50}
                    />
                    <Bouton titre={conteste ? 'J’ai renvoyé l’argent' : 'J’ai remboursé'} icone="checkmark-circle-outline" onPress={() => marquerRembourse(r)} chargement={envoi === r.res_id} />
                  </>
                )}
              </Carte>
            );
          })
        )}

        {filtre === 'en_attente' && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <Ionicons name="information-circle-outline" size={18} color={couleurs.ocean800} />
            <Texte graisse="moyen" taille={12.5} couleur={couleurs.gris} style={{ flex: 1, lineHeight: 18 }}>
              Voyage annulé par la compagnie : vous devez rendre au client ce qu’il a payé. Envoyez l’argent par mobile money au numéro indiqué, puis saisissez la référence. Le client confirme ensuite qu’il l’a bien reçu.
            </Texte>
          </View>
        )}
      </KeyboardAwareScrollView>

    </View>
  );
};
