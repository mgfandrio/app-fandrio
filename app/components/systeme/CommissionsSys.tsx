import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import commissionService from '../../services/commissions/commissionService';
import { Skeleton } from '../common/Skeleton';
import { Carte, Segmente, Texte } from '../ui';
import { couleurs, formatAriary } from '../../theme/ocean';
import { donnees, initialesNom, MOIS } from './outils';

type Periode = 'cette_semaine' | 'ce_mois' | 'cette_annee';

const ar = (n: any) => `${formatAriary(Number(n) || 0)} Ar`;

/**
 * Onglet « Commissions » : ce que FANDRIO a gagné.
 * Les billets sont payés sur le compte marchand FANDRIO : les 5 % sont gardés
 * automatiquement à chaque paiement, il n'y a plus rien à réclamer aux compagnies.
 */
export function CommissionsSys() {
  const insets = useSafeAreaInsets();
  const [periode, setPeriode] = useState<Periode>('ce_mois');
  const [dash, setDash] = useState<any>(null);
  const [chargement, setChargement] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const charger = useCallback(async () => {
    setDash(donnees(await commissionService.getDashboard().catch(() => null)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      setChargement(true);
      charger().finally(() => setChargement(false));
    }, [charger])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await charger();
    setRefreshing(false);
  };

  const p = dash?.par_periode?.[periode] || {};
  const evolution: any[] = dash?.evolution_mensuelle || [];
  const precedent = evolution.length >= 2 ? Number(evolution[evolution.length - 2]?.commission) || 0 : 0;
  const variation = periode === 'ce_mois' && precedent > 0 ? ((Number(p.commission) || 0) - precedent) / precedent * 100 : null;
  const cies: any[] = dash?.top_compagnies || [];
  const operateurs: any[] = dash?.repartition_operateur || [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: couleurs.fond }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top + 14, paddingBottom: 24, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={couleurs.ocean800} colors={[couleurs.ocean800]} />}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Texte variante="titre" taille={26}>Commissions</Texte>
        <Texte graisse="moyen" taille={13} couleur={couleurs.gris}>
          {dash?.taux_commission != null ? `${String(dash.taux_commission).replace('.', ',')} % gardés automatiquement sur chaque billet payé dans l’application` : ' '}
        </Texte>
      </View>

      <Segmente<Periode>
        libelleAccessible="Période"
        valeur={periode}
        onChange={setPeriode}
        options={[
          { valeur: 'cette_semaine', libelle: 'Semaine' },
          { valeur: 'ce_mois', libelle: MOIS[new Date().getMonth()].replace(/^./, (x) => x.toUpperCase()) },
          { valeur: 'cette_annee', libelle: 'Année' },
        ]}
      />

      {chargement ? (
        <>
          <Skeleton height={150} borderRadius={20} />
          <Skeleton height={180} borderRadius={16} />
        </>
      ) : (
        <>
          <View style={{ backgroundColor: couleurs.ocean950, borderRadius: 20, padding: 18, gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <View>
                <Texte graisse="gras" taille={12} couleur={couleurs.texteSurMarine}>Commission FANDRIO</Texte>
                <Texte variante="montant" taille={30} couleur="#FFFFFF" style={{ letterSpacing: -0.5, marginTop: 2 }}>
                  {formatAriary(Number(p.commission) || 0)} <Texte graisse="tresGras" taille={14} couleur={couleurs.texteSurMarine}>Ar</Texte>
                </Texte>
              </View>
              {variation !== null && (
                <View style={{ alignSelf: 'flex-start', height: 22, paddingHorizontal: 8, borderRadius: 999, backgroundColor: 'rgba(46,143,224,0.18)', justifyContent: 'center' }}>
                  <Texte graisse="tresGras" taille={11} couleur="#CFE6FB">{variation >= 0 ? '+' : '−'}{Math.abs(variation).toFixed(1).replace('.', ',')} %</Texte>
                </View>
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 18 }}>
              <View>
                <Texte graisse="moyen" taille={12} couleur={couleurs.texteSurMarine}>Ventes en ligne</Texte>
                <Texte variante="montant" taille={14} couleur="#FFFFFF">{ar(p.brut)}</Texte>
              </View>
              <View>
                <Texte graisse="moyen" taille={12} couleur={couleurs.texteSurMarine}>Billets vendus</Texte>
                <Texte variante="montant" taille={14} couleur="#FFFFFF">{formatAriary(Number(p.billets) || 0)}</Texte>
              </View>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, backgroundColor: couleurs.ocean50 }}>
            <Ionicons name="information-circle-outline" size={20} color={couleurs.ocean800} />
            <Texte graisse="moyen" taille={12.5} couleur={couleurs.ocean800} style={{ flex: 1 }}>
              Le client paie sur le compte FANDRIO. FANDRIO garde sa commission et envoie le reste à la compagnie, sur son numéro du même opérateur. Les ventes au guichet ne paient pas de commission.
            </Texte>
          </View>

          <Carte padding={0}>
            <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
              <Texte graisse="tresGras" taille={14}>Par compagnie</Texte>
              <Texte graisse="moyen" taille={12} couleur={couleurs.gris}>Depuis le début · commission déjà gardée</Texte>
            </View>
            {cies.length === 0 ? (
              <Texte variante="legende" style={{ padding: 14 }}>Aucune vente en ligne pour le moment.</Texte>
            ) : (
              cies.map((c: any, i: number) => (
                <View key={c.comp_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: couleurs.separateur }}>
                  <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: couleurs.ocean50, alignItems: 'center', justifyContent: 'center' }}>
                    <Texte graisse="tresGras" taille={11.5} couleur={couleurs.ocean800}>{initialesNom(c.comp_nom)}</Texte>
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Texte graisse="tresGras" taille={13.5} numberOfLines={1}>{c.comp_nom}</Texte>
                    <Texte graisse="moyen" taille={11.5} couleur={couleurs.gris} numberOfLines={1}>
                      {formatAriary(Number(c.billets) || 0)} billet{Number(c.billets) > 1 ? 's' : ''} · {ar(c.brut)} de ventes
                    </Texte>
                  </View>
                  <Texte variante="montant" taille={13.5}>{ar(c.commission)}</Texte>
                </View>
              ))
            )}
          </Carte>

          {operateurs.length > 0 && (
            <Carte padding={0}>
              <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
                <Texte graisse="tresGras" taille={14}>Par opérateur</Texte>
              </View>
              {operateurs.map((o: any, i: number) => (
                <View key={`${o.type_id}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: couleurs.separateur }}>
                  <View>
                    <Texte graisse="tresGras" taille={13.5}>{o.operateur}</Texte>
                    <Texte graisse="moyen" taille={11.5} couleur={couleurs.gris}>{o.nb} paiement{Number(o.nb) > 1 ? 's' : ''}</Texte>
                  </View>
                  <Texte variante="montant" taille={13.5}>{ar(o.commission)}</Texte>
                </View>
              ))}
            </Carte>
          )}
        </>
      )}
    </ScrollView>
  );
}

export default CommissionsSys;
