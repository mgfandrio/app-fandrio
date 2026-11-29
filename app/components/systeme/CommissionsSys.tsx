import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import commissionService from '../../services/commissions/commissionService';
import { Skeleton } from '../common/Skeleton';
import { Bouton, Carte, Pastille, Puce, Segmente, Texte } from '../ui';
import { couleurs, formatAriary } from '../../theme/ocean';
import { DetailCollecte } from './DetailCollecte';
import { depuisJours, donnees, etatCollecte, initialesNom, MOIS } from './outils';

type Periode = 'cette_semaine' | 'ce_mois' | 'cette_annee';
type Filtre = 'toutes' | 'verifier' | 'attente' | 'retard' | 'payee';

const COULEURS_ETAT = { payee: couleurs.ocean800, verifier: couleurs.ocean300, attente: couleurs.alerteVif, retard: couleurs.danger };

const ar = (n: any) => `${formatAriary(Number(n) || 0)} Ar`;

/** Une case de la vue globale : libellé simple, gros montant, une phrase d'explication. */
function CaseVue({ libelle, montant, detail, ton = 'neutre', onPress }: { libelle: string; montant: any; detail?: React.ReactNode; ton?: 'neutre' | 'alerte' | 'danger' | 'succes' | 'info'; onPress?: () => void }) {
  const [presse, setPresse] = useState(false);
  const fond = ton === 'danger' ? couleurs.dangerFond : ton === 'alerte' ? couleurs.alerteFond : ton === 'succes' ? couleurs.succesFond : ton === 'info' ? couleurs.ocean50 : couleurs.surface;
  const texte = ton === 'danger' ? couleurs.danger : ton === 'alerte' ? couleurs.alerte : ton === 'succes' ? couleurs.succes : ton === 'info' ? couleurs.ocean800 : couleurs.encre;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      onPressIn={() => setPresse(true)}
      onPressOut={() => setPresse(false)}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${libelle} : ${formatAriary(Number(montant) || 0)} ariary`}
      style={{ width: '48.5%', padding: 12, borderRadius: 16, backgroundColor: fond, borderWidth: 1, borderColor: couleurs.ligne, gap: 4, opacity: presse ? 0.75 : 1 }}
    >
      <Texte graisse="gras" taille={12} couleur={texte}>{libelle}</Texte>
      <Texte variante="montant" taille={18} couleur={texte}>{ar(montant)}</Texte>
      {detail}
    </Pressable>
  );
}

/** Onglet « Commissions » : montant prélevé, état des collectes, collectes récentes. */
export function CommissionsSys() {
  const insets = useSafeAreaInsets();
  const [periode, setPeriode] = useState<Periode>('ce_mois');
  const [filtre, setFiltre] = useState<Filtre>('toutes');
  const [dash, setDash] = useState<any>(null);
  const [collectes, setCollectes] = useState<any[]>([]);
  const [page, setPage] = useState({ courante: 1, derniere: 1, total: 0 });
  const [chargement, setChargement] = useState(true);
  const [suite, setSuite] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [detail, setDetail] = useState<number | null>(null);
  const [vue, setVue] = useState<any>(null);
  const [toutesCies, setToutesCies] = useState(false);

  const charger = useCallback(async () => {
    const [d, c, v] = await Promise.all([
      commissionService.getDashboard().catch(() => null),
      commissionService.getCollectes({ per_page: 50, page: 1 }).catch(() => null),
      commissionService.getVueGlobale().catch(() => null),
    ]);
    setDash(donnees(d));
    setVue(donnees(v));
    const dc: any = donnees(c);
    setCollectes(dc?.collectes || []);
    setPage({ courante: dc?.pagination?.current_page || 1, derniere: dc?.pagination?.last_page || 1, total: dc?.pagination?.total || 0 });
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

  const plus = async () => {
    if (suite || page.courante >= page.derniere) return;
    setSuite(true);
    try {
      const dc: any = donnees(await commissionService.getCollectes({ per_page: 50, page: page.courante + 1 }));
      if (dc) {
        setCollectes((x) => [...x, ...(dc.collectes || [])]);
        setPage((p) => ({ ...p, courante: dc.pagination?.current_page || p.courante + 1 }));
      }
    } finally {
      setSuite(false);
    }
  };

  const p = dash?.par_periode?.[periode] || {};
  const evolution: any[] = dash?.evolution_mensuelle || [];
  const precedent = evolution.length >= 2 ? Number(evolution[evolution.length - 2]?.commission) || 0 : 0;
  const variation = periode === 'ce_mois' && precedent > 0 ? ((Number(p.commission) || 0) - precedent) / precedent * 100 : null;
  const sommes = { payee: 0, verifier: 0, attente: 0, retard: 0 };
  collectes.forEach((c) => (sommes[etatCollecte(c).cle] += Number(c.montant_commission) || 0));
  const totalSommes = sommes.payee + sommes.verifier + sommes.attente + sommes.retard;
  const t = vue?.totaux || {};
  const ciesVue: any[] = (vue?.compagnies || []).filter((c: any) => Number(c.du) > 0 || Number(c.a_venir) > 0);
  const ciesAffichees = toutesCies ? ciesVue : ciesVue.slice(0, 5);
  const liste = filtre === 'toutes' ? collectes : collectes.filter((c) => etatCollecte(c).cle === filtre);

  const entete = (
    <View style={{ gap: 14, marginBottom: 10 }}>
      <View>
        <Texte variante="titre" taille={26}>Commissions</Texte>
        <Texte graisse="moyen" taille={13} couleur={couleurs.gris}>{dash?.taux_commission != null ? `${String(dash.taux_commission).replace('.', ',')} % par billet vendu` : ' '}</Texte>
      </View>
      {chargement ? (
        <Skeleton height={190} borderRadius={16} />
      ) : vue ? (
        <View style={{ gap: 10 }}>
          <Texte graisse="tresGras" taille={16} style={{ marginLeft: 2 }}>Vue globale</Texte>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
            <CaseVue
              libelle="Pas encore dû"
              montant={t.a_venir}
              detail={<Texte graisse="moyen" taille={11.5} couleur={couleurs.gris}>Voyages pas encore terminés</Texte>}
            />
            <CaseVue
              libelle="Dû, pas encore collecté"
              montant={(Number(t.non_reclame) || 0) + (Number(t.a_verser) || 0)}
              ton={Number(t.en_retard) > 0 ? 'danger' : 'alerte'}
              onPress={() => setFiltre(Number(t.en_retard) > 0 ? 'retard' : 'attente')}
              detail={
                Number(t.en_retard) > 0 ? (
                  <Texte graisse="tresGras" taille={11.5} couleur={couleurs.danger}>dont {ar(t.en_retard)} en retard</Texte>
                ) : (
                  <Texte graisse="moyen" taille={11.5} couleur={couleurs.gris}>Aucun retard</Texte>
                )
              }
            />
            <CaseVue
              libelle="Versements à vérifier"
              montant={t.a_verifier}
              ton={Number(t.nb_a_verifier) > 0 ? 'info' : 'neutre'}
              onPress={Number(t.nb_a_verifier) > 0 ? () => setFiltre('verifier') : undefined}
              detail={
                <Texte graisse={Number(t.nb_a_verifier) > 0 ? 'tresGras' : 'moyen'} taille={11.5} couleur={Number(t.nb_a_verifier) > 0 ? couleurs.ocean800 : couleurs.gris}>
                  {Number(t.nb_a_verifier) > 0 ? `${t.nb_a_verifier} à vérifier · touchez pour voir` : 'Rien à vérifier'}
                </Texte>
              }
            />
            <CaseVue
              libelle="Dans le portefeuille FANDRIO"
              montant={t.encaisse}
              ton="succes"
              detail={<Texte graisse="moyen" taille={11.5} couleur={couleurs.succes}>dont {ar(t.encaisse_mois)} ce mois</Texte>}
            />
          </View>

          {ciesVue.length > 0 && (
            <Carte padding={0}>
              <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
                <Texte graisse="tresGras" taille={14}>Par compagnie</Texte>
                <Texte graisse="moyen" taille={12} couleur={couleurs.gris}>Ce que chaque compagnie doit encore à FANDRIO</Texte>
              </View>
              {ciesAffichees.map((c: any, i: number) => (
                <View key={c.comp_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: couleurs.separateur }}>
                  <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: couleurs.ocean50, alignItems: 'center', justifyContent: 'center' }}>
                    <Texte graisse="tresGras" taille={11.5} couleur={couleurs.ocean800}>{initialesNom(c.comp_nom)}</Texte>
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Texte graisse="tresGras" taille={13.5} numberOfLines={1}>{c.comp_nom}</Texte>
                    <Texte graisse="moyen" taille={11.5} couleur={couleurs.gris} numberOfLines={2}>
                      {[
                        Number(c.a_venir) > 0 ? `${ar(c.a_venir)} pas encore dû` : null,
                        Number(c.a_verifier) > 0 ? `${ar(c.a_verifier)} à vérifier` : null,
                        Number(c.encaisse) > 0 ? `${ar(c.encaisse)} déjà reçu` : null,
                      ].filter(Boolean).join(' · ') || 'Rien d’autre'}
                    </Texte>
                    {Number(c.en_retard) > 0 && <Texte graisse="tresGras" taille={11.5} couleur={couleurs.danger}>{ar(c.en_retard)} en retard</Texte>}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Texte variante="montant" taille={13.5} couleur={Number(c.en_retard) > 0 ? couleurs.danger : couleurs.encre}>{ar(c.du)}</Texte>
                    {c.suspendue ? <Pastille libelle="Suspendue" tonalite="danger" point={false} /> : <Texte graisse="moyen" taille={11} couleur={couleurs.gris}>dû</Texte>}
                  </View>
                </View>
              ))}
              {ciesVue.length > 5 && (
                <View style={{ padding: 10, borderTopWidth: 1, borderTopColor: couleurs.separateur }}>
                  <Bouton titre={toutesCies ? 'Voir moins' : `Voir les ${ciesVue.length} compagnies`} variante="lien" compact onPress={() => setToutesCies((x) => !x)} />
                </View>
              )}
            </Carte>
          )}
        </View>
      ) : null}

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
          <Skeleton height={100} borderRadius={16} />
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
                <Texte graisse="moyen" taille={12} couleur={couleurs.texteSurMarine}>Revenu brut</Texte>
                <Texte variante="montant" taille={14} couleur="#FFFFFF">{formatAriary(Number(p.brut) || 0)} Ar</Texte>
              </View>
              <View>
                <Texte graisse="moyen" taille={12} couleur={couleurs.texteSurMarine}>Billets vendus</Texte>
                <Texte variante="montant" taille={14} couleur="#FFFFFF">{formatAriary(Number(p.billets) || 0)}</Texte>
              </View>
            </View>
          </View>

          <Carte style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Texte graisse="tresGras" taille={15}>État des versements</Texte>
              <Texte graisse="moyen" taille={12} couleur={couleurs.gris}>{page.total} tranche{page.total > 1 ? 's' : ''}</Texte>
            </View>
            {totalSommes > 0 && (
              <View style={{ flexDirection: 'row', gap: 3, height: 10, borderRadius: 999, overflow: 'hidden' }}>
                {(['payee', 'verifier', 'attente', 'retard'] as const).map((k) =>
                  sommes[k] > 0 ? <View key={k} style={{ flex: sommes[k], backgroundColor: COULEURS_ETAT[k] }} /> : null
                )}
              </View>
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              {([
                ['payee', 'Versées'],
                ['verifier', 'À vérifier'],
                ['attente', 'À verser'],
                ['retard', 'Averties (7 j +)'],
              ] as const).map(([k, l]) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: COULEURS_ETAT[k] }} />
                  <Texte graisse="gras" taille={12} couleur={couleurs.encreDouce}>{l} {formatAriary(sommes[k])}</Texte>
                </View>
              ))}
            </View>
          </Carte>

          <Texte graisse="tresGras" taille={16} style={{ marginTop: 4, marginLeft: 2 }}>Commissions à verser et versées</Texte>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {([
              ['toutes', 'Toutes'],
              ['verifier', 'À vérifier'],
              ['retard', 'Averties (7 j +)'],
              ['attente', 'À verser'],
              ['payee', 'Versées'],
            ] as [Filtre, string][]).map(([v, l]) => (
              <Puce key={v} libelle={l} active={filtre === v} onPress={() => setFiltre(v)} />
            ))}
          </View>
        </>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: couleurs.fond }}>
      <FlatList
        data={chargement ? [] : liste}
        keyExtractor={(c) => String(c.coll_id)}
        ListHeaderComponent={entete}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top + 14, paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={couleurs.ocean800} colors={[couleurs.ocean800]} />}
        onEndReached={plus}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          chargement ? null : (
            <View style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }}>
              <Ionicons name="calendar-outline" size={32} color={couleurs.grisClair} />
              <Texte variante="legende" centre>Aucune tranche de commission.</Texte>
            </View>
          )
        }
        ListFooterComponent={suite ? <ActivityIndicator color={couleurs.ocean800} style={{ paddingVertical: 14 }} /> : null}
        renderItem={({ item: c, index }) => {
          const e = etatCollecte(c);
          return (
            <Pressable
              onPress={() => setDetail(c.coll_id)}
              accessibilityRole="button"
              accessibilityLabel={`${c.comp_nom}, ${formatAriary(c.montant_commission)} ariary, ${e.libelle}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                paddingHorizontal: 14,
                backgroundColor: couleurs.surface,
                borderLeftWidth: 1,
                borderRightWidth: 1,
                borderColor: couleurs.ligne,
                borderTopWidth: 1,
                borderTopColor: index === 0 ? couleurs.ligne : couleurs.separateur,
                borderBottomWidth: index === liste.length - 1 ? 1 : 0,
                borderTopLeftRadius: index === 0 ? 16 : 0,
                borderTopRightRadius: index === 0 ? 16 : 0,
                borderBottomLeftRadius: index === liste.length - 1 ? 16 : 0,
                borderBottomRightRadius: index === liste.length - 1 ? 16 : 0,
              }}
            >
              <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: couleurs.ocean50, alignItems: 'center', justifyContent: 'center' }}>
                <Texte graisse="tresGras" taille={12} couleur={couleurs.ocean800}>{initialesNom(c.comp_nom)}</Texte>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Texte graisse="tresGras" taille={14} numberOfLines={1}>{c.comp_nom}</Texte>
                <Texte graisse="moyen" taille={12} couleur={couleurs.gris} numberOfLines={1}>
                  {c.nb_voyages} voyage{c.nb_voyages > 1 ? 's' : ''} · {c.nb_billets} billets · {e.cle === 'payee' ? `versée le ${(c.date_confirmation || '').slice(0, 10)}` : e.cle === 'verifier' ? `déclarée${c.declaree_le ? ` le ${String(c.declaree_le).slice(0, 10)}` : ''}${c.operateur ? ` · ${c.operateur}` : ''}` : `à verser ${depuisJours(c)}`}
                </Texte>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Texte variante="montant" taille={14}>{formatAriary(c.montant_commission)} Ar</Texte>
                <Pastille libelle={e.libelle} tonalite={e.tonalite} point={false} />
              </View>
            </Pressable>
          );
        }}
      />
      <DetailCollecte visible={detail !== null} collecteId={detail} onClose={() => setDetail(null)} onChange={charger} />
    </View>
  );
}

export default CommissionsSys;
