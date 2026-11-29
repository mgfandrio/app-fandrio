import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as SecureStore from 'expo-secure-store';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { reservationAdminService } from '../../../services/reservations/reservationAdminService';
import { couleurs, formatAriary } from '../../../theme/ocean';
import { useConfirmDialog } from '../../common/ConfirmDialog';
import { Skeleton } from '../../common/Skeleton';
import { Bouton, Carte, ChampSaisie, FeuilleModale, Pastille, Segmente, Texte } from '../../ui';
import { JournalCommission, ProgressionTranche } from '../../commission/Commission';
import { depuisJours, etatCollecte } from '../../systeme/outils';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Onglet « Portefeuille » : solde du mois, commission FANDRIO à verser (par tranche de voyages), encaissements, transactions. */
export function RenderPortefeuille() {
  const insets = useSafeAreaInsets();
  const { showDialog, DialogComponent } = useConfirmDialog();
  const [data, setData] = useState<any>(null);
  const [collecte, setCollecte] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [page, setPage] = useState({ courante: 1, derniere: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [suite, setSuite] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Déclaration « J'ai versé » : tranche choisie, opérateur (compte FANDRIO) et référence du SMS
  const [declaration, setDeclaration] = useState<any | null>(null);
  const [typePaie, setTypePaie] = useState('');
  const [reference, setReference] = useState('');
  const [envoiDecl, setEnvoiDecl] = useState(false);
  const [historique, setHistorique] = useState(false);
  const [compagnie, setCompagnie] = useState('');

  const charger = useCallback(async () => {
    try {
      const u = JSON.parse((await SecureStore.getItemAsync('fandrioUser')) || '{}');
      setCompagnie(u?.compagnie?.nom || '');
    } catch {}
    const [p, c] = await Promise.all([
      reservationAdminService.obtenirPortefeuille({ page: 1, per_page: 20 }).catch(() => null),
      reservationAdminService.obtenirMaCollecte().catch(() => null),
    ]);
    if (p?.statut && p.data) {
      setData(p.data);
      setTransactions(p.data.transactions || []);
      setPage({ courante: p.data.pagination?.current_page || 1, derniere: p.data.pagination?.last_page || 1, total: p.data.pagination?.total || 0 });
    }
    if (c?.statut && c.data) setCollecte(c.data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      charger().finally(() => setLoading(false));
    }, [charger])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await charger();
    setRefreshing(false);
  };

  const plus = async () => {
    if (suite || page.courante >= page.derniere) return;
    setSuite(true);
    try {
      const r = await reservationAdminService.obtenirPortefeuille({ page: page.courante + 1, per_page: 20 });
      if (r.statut && r.data) {
        setTransactions((t) => [...t, ...(r.data.transactions || [])]);
        setPage((x) => ({ ...x, courante: r.data.pagination?.current_page || x.courante + 1 }));
      }
    } finally {
      setSuite(false);
    }
  };

  const comptesFandrio: any[] = (collecte?.comptes_fandrio || []).filter((c: any) => c.actif !== false);

  const message = (title: string, msg: string, type: 'success' | 'danger' | 'warning' = 'danger') =>
    showDialog({ title, message: msg, type, confirmText: 'OK', onConfirm: () => {}, onCancel: () => {} });

  /** Ouvre le formulaire « J'ai versé » pour une tranche. */
  const ouvrirDeclaration = (t: any) => {
    setHistorique(false);
    setReference('');
    setTypePaie(comptesFandrio.length === 1 ? String(comptesFandrio[0].type_paie_id) : '');
    setDeclaration(t);
  };

  const declarer = async () => {
    if (!declaration) return;
    if (!typePaie) return message('Opérateur manquant', 'Touchez l’opérateur avec lequel vous avez envoyé l’argent.', 'warning');
    const ref = reference.trim();
    if (ref.length < 5) return message('Référence manquante', 'Recopiez la référence du SMS reçu après l’envoi (5 caractères au moins).', 'warning');
    setEnvoiDecl(true);
    try {
      const r = await reservationAdminService.declarerVersement(declaration.coll_id, { type_paie_id: Number(typePaie), reference: ref });
      if (r.statut) {
        setDeclaration(null);
        message('Versement déclaré', r.message || 'Merci ! FANDRIO va vérifier votre versement et vous prévenir.', 'success');
        charger();
      } else message('Déclaration impossible', r.message || 'Réessayez dans un instant.');
    } finally {
      setEnvoiDecl(false);
    }
  };

  const mois = data?.par_periode?.ce_mois || { brut: 0, commission: 0, net: 0, billets: 0, guichet: 0 };
  const taux = data?.taux_commission ?? collecte?.config?.taux;
  const aVerser: any[] = collecte?.a_verser || [];
  const seuil = Number(collecte?.config?.seuil_voyages) || 5;
  const operateurs: any[] = data?.repartition_operateur || [];
  const maxOp = Math.max(...operateurs.map((o) => Number(o.brut) || 0), 1);

  const entete = (
    <View style={{ gap: 14, marginBottom: 6 }}>
      <View>
        <Texte variante="titre" taille={26}>Portefeuille</Texte>
        <Texte graisse="moyen" taille={13} couleur={couleurs.gris}>{[compagnie, MOIS[new Date().getMonth()]].filter(Boolean).join(' · ')}</Texte>
      </View>

      {loading ? (
        <>
          <Skeleton height={170} borderRadius={20} />
          <Skeleton height={120} borderRadius={16} />
        </>
      ) : !data ? (
        <Carte style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
          <Ionicons name="cloud-offline-outline" size={30} color={couleurs.danger} />
          <Texte variante="legende" centre>Impossible de charger le portefeuille.</Texte>
          <Bouton titre="Réessayer" variante="secondaire" compact icone="refresh" onPress={onRefresh} />
        </Carte>
      ) : (
        <>
          {/* Solde du mois */}
          <View style={{ backgroundColor: couleurs.ocean950, borderRadius: 20, padding: 18, gap: 14 }}>
            <View>
              <Texte graisse="gras" taille={12} couleur={couleurs.texteSurMarine}>Solde net après commission</Texte>
              <Texte variante="montant" taille={32} couleur="#FFFFFF" style={{ letterSpacing: -0.5, marginTop: 2 }}>
                {formatAriary(mois.net)} <Texte graisse="tresGras" taille={14} couleur={couleurs.texteSurMarine}>Ar</Texte>
              </Texte>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)' }}>
              <View style={{ flex: 1 }}>
                <Texte graisse="moyen" taille={12} couleur={couleurs.texteSurMarine}>Revenu brut</Texte>
                <Texte variante="montant" taille={15} couleur="#FFFFFF">{formatAriary(mois.brut)} Ar</Texte>
                {Number(mois.guichet) > 0 && (
                  <Texte graisse="moyen" taille={11} couleur={couleurs.texteSurMarine}>dont guichet {formatAriary(mois.guichet)} Ar (sans commission)</Texte>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Texte graisse="moyen" taille={12} couleur={couleurs.texteSurMarine}>Commission FANDRIO{taux != null ? ` (${String(taux).replace('.', ',')} %)` : ''}</Texte>
                <Texte variante="montant" taille={15} couleur="#FFFFFF">− {formatAriary(mois.commission)} Ar</Texte>
              </View>
            </View>
            <Texte graisse="moyen" taille={11.5} couleur={couleurs.texteSurMarine}>
              Depuis le début : {formatAriary(data.solde?.net || 0)} Ar net · {data.solde?.total_billets || 0} billets
            </Texte>
          </View>

          {/* Compte suspendu */}
          {collecte?.suspendu && (
            <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, backgroundColor: couleurs.dangerFond }}>
              <Ionicons name="alert-circle" size={20} color={couleurs.danger} />
              <Texte graisse="gras" taille={12.5} couleur={couleurs.danger} style={{ flex: 1, lineHeight: 18 }}>
                Compte suspendu : la commission n’a pas été versée à temps. Vos voyages sont masqués aux clients jusqu’au versement.
              </Texte>
            </View>
          )}

          {/* Comptes FANDRIO où envoyer la commission */}
          {aVerser.some((t) => Number(t.statut) !== 3) && (
            <Carte style={{ gap: 8 }}>
              <Texte graisse="tresGras" taille={14}>Où envoyer la commission</Texte>
              <Texte graisse="moyen" taille={12.5} couleur={couleurs.gris} style={{ lineHeight: 18 }}>
                Envoyez le montant par mobile money sur un de ces comptes FANDRIO, puis touchez « J’ai versé » et recopiez la référence du SMS.
              </Texte>
              {comptesFandrio.length === 0 ? (
                <Texte graisse="gras" taille={12.5} couleur={couleurs.alerte}>Aucun compte FANDRIO pour le moment : contactez FANDRIO.</Texte>
              ) : (
                comptesFandrio.map((c) => (
                  <View key={c.id ?? c.type_paie_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: couleurs.ocean50 }}>
                    <Ionicons name="phone-portrait-outline" size={18} color={couleurs.ocean800} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Texte graisse="tresGras" taille={14}>{c.operateur} : <Texte graisse="tresGras" taille={15} selectable>{c.numero}</Texte></Texte>
                      {!!c.titulaire && <Texte graisse="moyen" taille={12} couleur={couleurs.gris}>Au nom de {c.titulaire}</Texte>}
                    </View>
                  </View>
                ))
              )}
            </Carte>
          )}

          {/* Commission à verser */}
          {aVerser.map((t) => {
            const declaree = Number(t.statut) === 3 || t.etat === 'declare';
            const grave = !declaree && t.etat !== 'a_verser';
            return (
              <Carte key={t.coll_id} style={{ gap: 12, borderColor: grave ? couleurs.dangerBord : declaree ? couleurs.ocean200 : couleurs.ligne }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: grave ? couleurs.dangerFond : declaree ? couleurs.ocean50 : couleurs.alerteFond, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={grave ? 'warning-outline' : declaree ? 'hourglass-outline' : 'wallet-outline'} size={20} color={grave ? couleurs.danger : declaree ? couleurs.ocean800 : couleurs.alerte} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Texte graisse="tresGras" taille={14} couleur={grave ? couleurs.danger : couleurs.encre}>
                      {declaree ? 'Versement à vérifier par FANDRIO' : grave ? 'Avertissement : commission à verser' : 'Commission à verser'}
                    </Texte>
                    <Texte graisse="moyen" taille={12} couleur={couleurs.gris}>
                      {t.nb_voyages} voyage{t.nb_voyages > 1 ? 's' : ''} terminé{t.nb_voyages > 1 ? 's' : ''}{declaree ? '' : ` · ${depuisJours(t)}`}
                    </Texte>
                  </View>
                  <Texte variante="montant" taille={16}>{formatAriary(t.montant_commission)} Ar</Texte>
                </View>
                {declaree ? (
                  <Texte graisse="moyen" taille={12} couleur={couleurs.gris} style={{ lineHeight: 17 }}>
                    {[t.operateur, t.reference ? `réf. ${t.reference}` : null, t.declaree_le ? `déclaré le ${t.declaree_le}` : null].filter(Boolean).join(' · ')}. Vous serez prévenu dès que FANDRIO aura vérifié.
                  </Texte>
                ) : (
                  <>
                    {!!t.refus_motif && (
                      <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderRadius: 12, backgroundColor: couleurs.dangerFond }}>
                        <Ionicons name="close-circle" size={18} color={couleurs.danger} />
                        <Texte graisse="gras" taille={12.5} couleur={couleurs.danger} style={{ flex: 1, lineHeight: 18 }}>
                          Versement refusé par FANDRIO : {t.refus_motif}. Vérifiez l’envoi puis déclarez-le à nouveau.
                        </Texte>
                      </View>
                    )}
                    <Texte graisse="moyen" taille={12} couleur={grave ? couleurs.danger : couleurs.gris} style={{ lineHeight: 17 }}>
                      {t.etat === 'suspendu' ? 'Vos voyages sont masqués aux clients jusqu’au versement.' : `Sans versement, vos voyages seront masqués aux clients le ${t.suspension_le}.`}
                    </Texte>
                    <Bouton titre="J’ai versé la commission" icone="paper-plane-outline" onPress={() => ouvrirDeclaration(t)} />
                  </>
                )}
              </Carte>
            );
          })}

          {collecte && <ProgressionTranche tranche={collecte.tranche_en_cours} pourCompagnie />}
          {collecte && ((collecte.collectes || []).length > 0 || (collecte.journal || []).length > 0) && (
            <Pressable onPress={() => setHistorique(true)} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 6 }}>
              <Texte graisse="tresGras" taille={13} couleur={couleurs.ocean800}>Historique des versements</Texte>
            </Pressable>
          )}

          {/* Par opérateur */}
          {operateurs.length > 0 && (
            <Carte style={{ gap: 11 }}>
              <Texte graisse="tresGras" taille={15}>Encaissements par opérateur</Texte>
              {operateurs.map((o) => (
                <View key={o.operateur} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Texte graisse="gras" taille={12.5} style={{ width: 96 }} numberOfLines={1}>{o.operateur}</Texte>
                  <View style={{ flex: 1, height: 8, borderRadius: 999, backgroundColor: couleurs.ocean50, overflow: 'hidden' }}>
                    <View style={{ width: `${((Number(o.brut) || 0) / maxOp) * 100}%`, height: '100%', borderRadius: 999, backgroundColor: couleurs.ocean800 }} />
                  </View>
                  <Texte variante="montant" taille={12.5} style={{ width: 92, textAlign: 'right' }}>{formatAriary(o.brut)}</Texte>
                </View>
              ))}
            </Carte>
          )}

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 2, marginTop: 4 }}>
            <Texte graisse="tresGras" taille={16}>Transactions</Texte>
            <Texte graisse="moyen" taille={12.5} couleur={couleurs.gris}>{page.total} au total</Texte>
          </View>
        </>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: couleurs.fond }}>
      <DialogComponent />
      <FlatList
        data={loading || !data ? [] : transactions}
        keyExtractor={(t) => String(t.res_id)}
        ListHeaderComponent={entete}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top + 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={couleurs.ocean800} colors={[couleurs.ocean800]} />}
        onEndReached={plus}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          !loading && data ? (
            <View style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }}>
              <Ionicons name="receipt-outline" size={32} color={couleurs.grisClair} />
              <Texte variante="legende" centre>Aucune transaction pour le moment.</Texte>
            </View>
          ) : null
        }
        ListFooterComponent={suite ? <ActivityIndicator color={couleurs.ocean800} style={{ paddingVertical: 14 }} /> : null}
        renderItem={({ item: t, index }) => (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 11,
              paddingHorizontal: 14,
              backgroundColor: couleurs.surface,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              borderColor: couleurs.ligne,
              borderTopWidth: 1,
              borderTopColor: index === 0 ? couleurs.ligne : couleurs.separateur,
              borderBottomWidth: index === transactions.length - 1 ? 1 : 0,
              borderTopLeftRadius: index === 0 ? 16 : 0,
              borderTopRightRadius: index === 0 ? 16 : 0,
              borderBottomLeftRadius: index === transactions.length - 1 ? 16 : 0,
              borderBottomRightRadius: index === transactions.length - 1 ? 16 : 0,
            }}
          >
            <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: couleurs.ocean50, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="ticket-outline" size={18} color={couleurs.ocean800} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Texte graisse="tresGras" taille={13.5} numberOfLines={1}>
                Billet {t.res_numero} · {t.nb_voyageurs} place{t.nb_voyageurs > 1 ? 's' : ''}
              </Texte>
              <Texte graisse="moyen" taille={12} couleur={couleurs.gris} numberOfLines={1}>{[t.operateur, t.date, t.client].filter(Boolean).join(' · ')}</Texte>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Texte variante="montant" taille={14} couleur={couleurs.succes}>+{formatAriary(t.net)}</Texte>
              <Texte graisse="moyen" taille={11} couleur={couleurs.gris}>sur {formatAriary(t.brut)}</Texte>
            </View>
          </View>
        )}
      />

      <FeuilleModale visible={historique} onClose={() => setHistorique(false)} titre="Historique des versements" sousTitre={`Commission ${collecte?.config?.taux ?? 5} % · versement tous les ${seuil} voyages`} hauteur="pleine">
        <FlatList
          data={collecte?.collectes || []}
          keyExtractor={(c) => String(c.coll_id)}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
          ListEmptyComponent={<Texte variante="legende" centre style={{ paddingVertical: 16 }}>Aucun versement pour le moment.</Texte>}
          renderItem={({ item: c, index }) => {
            const e = etatCollecte(c);
            return (
              <View style={{ paddingVertical: 12, gap: 6, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: couleurs.separateur }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Texte graisse="tresGras" taille={14} style={{ flex: 1 }}>{c.nb_voyages} voyage{c.nb_voyages > 1 ? 's' : ''} · du {c.periode_debut} au {c.periode_fin}</Texte>
                  <Pastille libelle={e.libelle} tonalite={e.tonalite} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Texte graisse="moyen" taille={12} couleur={couleurs.gris}>
                    {c.nb_billets} billets · ventes {formatAriary(c.montant_brut)} Ar
                  </Texte>
                  <Texte variante="montant" taille={13.5}>− {formatAriary(c.montant_commission)} Ar</Texte>
                </View>
                <Texte graisse="moyen" taille={11.5} couleur={couleurs.gris}>
                  {c.date_confirmation
                    ? `Versée le ${c.date_confirmation}${c.reference ? ` · réf. ${c.reference}` : ''}`
                    : Number(c.statut) === 3
                      ? `Déclarée le ${c.declaree_le || '—'}${c.reference ? ` · réf. ${c.reference}` : ''} · FANDRIO vérifie`
                      : `À verser ${depuisJours(c)}`}
                </Texte>
                {!!c.refus_motif && Number(c.statut) === 1 && (
                  <Texte graisse="gras" taille={11.5} couleur={couleurs.danger}>Refusé : {c.refus_motif}</Texte>
                )}
                {c.payable && <Bouton titre="J’ai versé" compact onPress={() => ouvrirDeclaration(c)} />}
              </View>
            );
          }}
          ListFooterComponent={
            <View style={{ gap: 8, marginTop: 18 }}>
              <Texte graisse="tresGras" taille={15}>Historique des actions</Texte>
              <JournalCommission journal={collecte?.journal} />
            </View>
          }
        />
      </FeuilleModale>

      <FeuilleModale
        visible={!!declaration}
        onClose={() => setDeclaration(null)}
        titre="J’ai versé la commission"
        sousTitre={declaration ? `${formatAriary(declaration.montant_commission)} Ar · ${declaration.nb_voyages} voyage${declaration.nb_voyages > 1 ? 's' : ''}` : undefined}
        pied={<Bouton titre="Envoyer à FANDRIO" icone="paper-plane-outline" onPress={declarer} chargement={envoiDecl} />}
      >
        <View style={{ paddingHorizontal: 20, paddingBottom: 8, gap: 12 }}>
          <Texte graisse="moyen" taille={13} couleur={couleurs.gris} style={{ lineHeight: 19 }}>
            1. Envoyez {declaration ? `${formatAriary(declaration.montant_commission)} Ar` : 'le montant'} sur le compte FANDRIO de l’opérateur choisi.{'\n'}2. Recopiez la référence du SMS de confirmation.
          </Texte>
          {comptesFandrio.length > 0 ? (
            <>
              <Texte graisse="gras" taille={13}>Opérateur utilisé</Texte>
              <Segmente<string>
                libelleAccessible="Opérateur utilisé"
                valeur={typePaie}
                onChange={setTypePaie}
                options={comptesFandrio.map((c) => ({ valeur: String(c.type_paie_id), libelle: c.operateur }))}
              />
              {(() => {
                const c = comptesFandrio.find((x) => String(x.type_paie_id) === typePaie);
                return c ? (
                  <View style={{ padding: 10, borderRadius: 12, backgroundColor: couleurs.ocean50 }}>
                    <Texte graisse="tresGras" taille={15} selectable>{c.operateur} : {c.numero}</Texte>
                    {!!c.titulaire && <Texte graisse="moyen" taille={12} couleur={couleurs.gris}>Au nom de {c.titulaire}</Texte>}
                  </View>
                ) : null;
              })()}
            </>
          ) : (
            <Texte graisse="gras" taille={13} couleur={couleurs.alerte}>Aucun compte FANDRIO disponible : contactez FANDRIO.</Texte>
          )}
          <ChampSaisie
            libelle="Référence du SMS"
            value={reference}
            onChangeText={setReference}
            placeholder="Ex. : MP261129.1015.A12345"
            autoCapitalize="characters"
            autoCorrect={false}
            aide="FANDRIO compare cette référence avec l’argent reçu."
          />
        </View>
      </FeuilleModale>
    </View>
  );
}
