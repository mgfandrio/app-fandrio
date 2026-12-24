import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import commissionService from '../../services/commissions/commissionService';
import { useConfirmDialog } from '../common/ConfirmDialog';
import { Skeleton } from '../common/Skeleton';
import { Bouton, BoutonIcone, Carte, ChampSaisie, EnTete, FeuilleModale, Pastille, Segmente, Texte } from '../ui';
import { couleurs } from '../../theme/ocean';
import { LigneInterrupteur } from '../flotte/communs';
import { MESSAGE_TELEPHONE, saisirTelephone, telephoneValide } from '../../utils/telephone';
import { donnees } from './outils';

interface Compte {
  type_paie_id: number;
  operateur?: string;
  numero: string;
  titulaire: string;
  actif: boolean;
}

interface Operateur {
  id: number;
  nom: string;
}

/** « 0341234567 » -> « 034 12 345 67 » */
const formatNumero = (n: string) => {
  const c = (n || '').replace(/\D/g, '');
  return c.length === 10 ? `${c.slice(0, 3)} ${c.slice(3, 5)} ${c.slice(5, 8)} ${c.slice(8)}` : n;
};

/**
 * Comptes mobile money de FANDRIO : les compagnies y envoient la commission,
 * puis déclarent « J'ai versé » avec la référence. Un compte par opérateur.
 */
export function ComptesFandrioSys({ onRetour }: { onRetour: () => void }) {
  const insets = useSafeAreaInsets();
  const { showDialog, DialogComponent } = useConfirmDialog();
  const [comptes, setComptes] = useState<Compte[]>([]);
  const [operateurs, setOperateurs] = useState<Operateur[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreurChargement, setErreurChargement] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  // Feuille d'ajout / modification : `origine` = opérateur du compte modifié (null = nouveau)
  const [feuille, setFeuille] = useState<{ visible: boolean; origine: number | null }>({ visible: false, origine: null });
  const [typePaie, setTypePaie] = useState<number | null>(null);
  const [numero, setNumero] = useState('');
  const [titulaire, setTitulaire] = useState('');
  const [actif, setActif] = useState(true);
  const [erreurs, setErreurs] = useState<{ operateur?: string; numero?: string; titulaire?: string }>({});

  const appliquer = (d: any) => {
    setComptes(
      ((d?.comptes || []) as any[]).map((c) => ({
        type_paie_id: Number(c.type_paie_id),
        operateur: c.operateur,
        numero: String(c.numero || ''),
        titulaire: String(c.titulaire || ''),
        actif: c.actif !== false,
      }))
    );
  };

  const charger = useCallback(async () => {
    const r: any = await commissionService.getComptesFandrio().catch(() => null);
    const d: any = donnees(r);
    setErreurChargement(!d);
    if (d) {
      appliquer(d);
      setOperateurs(((d.operateurs || []) as any[]).map((o) => ({ id: Number(o.id), nom: String(o.nom) })));
    }
  }, []);

  useEffect(() => {
    charger().finally(() => setChargement(false));
  }, [charger]);

  const onRefresh = async () => {
    setRefreshing(true);
    await charger();
    setRefreshing(false);
  };

  const message = (title: string, msg: string, type: 'success' | 'danger' | 'warning' = 'danger') =>
    showDialog({ title, message: msg, type, confirmText: 'OK', onConfirm: () => {}, onCancel: () => {} });

  /** Opérateurs encore libres (un seul compte par opérateur). */
  const libres = (origine: number | null) => operateurs.filter((o) => o.id === origine || !comptes.some((c) => c.type_paie_id === o.id));

  const ouvrir = (c?: Compte) => {
    const dispo = libres(c?.type_paie_id ?? null);
    if (!c && dispo.length === 0) {
      return message('Tous les opérateurs ont un compte', 'Il y a déjà un compte pour chaque opérateur. Touchez un compte pour le modifier.', 'warning');
    }
    setTypePaie(c?.type_paie_id ?? (dispo.length === 1 ? dispo[0].id : null));
    setNumero(c?.numero || '');
    setTitulaire(c?.titulaire || '');
    setActif(c ? c.actif : true);
    setErreurs({});
    setFeuille({ visible: true, origine: c?.type_paie_id ?? null });
  };

  /** Envoie la liste complète (l'API remplace la liste). */
  const envoyer = async (liste: Compte[], succes: string) => {
    setEnvoi(true);
    try {
      const r: any = await commissionService.enregistrerComptesFandrio(
        liste.map((c) => ({ type_paie_id: c.type_paie_id, numero: c.numero, titulaire: c.titulaire.trim(), actif: c.actif }))
      );
      if (r?.statut === false) {
        const detail = r?.erreurs && Object.keys(r.erreurs).length ? Object.values(r.erreurs).flat().join('\n') : r?.message;
        message('Enregistrement impossible', detail || 'Le compte n’a pas été enregistré. Vérifiez votre connexion et réessayez.');
        return false;
      }
      const d: any = donnees(r);
      if (d) appliquer(d);
      else await charger();
      setFeuille({ visible: false, origine: null });
      message('C’est fait', succes, 'success');
      return true;
    } finally {
      setEnvoi(false);
    }
  };

  const enregistrer = () => {
    const e: typeof erreurs = {};
    if (!typePaie) e.operateur = 'Choisissez l’opérateur.';
    if (!telephoneValide(numero)) e.numero = MESSAGE_TELEPHONE;
    if (titulaire.trim().length < 2) e.titulaire = 'Indiquez le nom inscrit sur le compte.';
    setErreurs(e);
    if (Object.keys(e).length) return;
    const nouveau: Compte = { type_paie_id: typePaie!, numero, titulaire: titulaire.trim(), actif };
    const liste = feuille.origine === null ? [...comptes, nouveau] : comptes.map((c) => (c.type_paie_id === feuille.origine ? nouveau : c));
    envoyer(liste, feuille.origine === null ? 'Le compte est ajouté. Les compagnies le voient dans leur portefeuille.' : 'Le compte est modifié.');
  };

  const retirer = () => {
    const origine = feuille.origine!;
    const nom = operateurs.find((o) => o.id === origine)?.nom || comptes.find((c) => c.type_paie_id === origine)?.operateur || 'ce compte';
    showDialog({
      title: `Retirer le compte ${nom} ?`,
      message: 'Les compagnies ne pourront plus verser la commission sur ce numéro. Vous pourrez le remettre plus tard.',
      type: 'danger',
      confirmText: 'Retirer',
      cancelText: 'Retour',
      onConfirm: async () => { await envoyer(comptes.filter((c) => c.type_paie_id !== origine), 'Le compte est retiré.'); },
      onCancel: () => {},
    });
  };

  const choix = libres(feuille.origine);
  const actifs = comptes.filter((c) => c.actif).length;

  return (
    <View style={{ flex: 1, backgroundColor: couleurs.fond }}>
      <DialogComponent />
      <EnTete
        titre="Comptes FANDRIO"
        sousTitre="Où les compagnies versent la commission"
        onGauche={onRetour}
        droite={<BoutonIcone icone="add" libelle="Ajouter un compte" variante="plein" onPress={() => ouvrir()} />}
      />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={couleurs.ocean800} colors={[couleurs.ocean800]} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderRadius: 14, backgroundColor: couleurs.ocean50 }}>
          <Ionicons name="information-circle-outline" size={18} color={couleurs.ocean800} />
          <Texte graisse="moyen" taille={12.5} couleur={couleurs.encreDouce} style={{ flex: 1, lineHeight: 18 }}>
            Les compagnies envoient la commission sur ces numéros, puis saisissent la référence du SMS. Vous vérifiez ensuite le versement dans « Commissions ».
          </Texte>
        </View>

        {chargement ? (
          <Skeleton height={180} borderRadius={16} />
        ) : erreurChargement ? (
          <View style={{ alignItems: 'center', paddingVertical: 30, gap: 10 }}>
            <Ionicons name="cloud-offline-outline" size={36} color={couleurs.grisClair} />
            <Texte variante="legende" centre>Impossible de charger les comptes. Vérifiez votre connexion.</Texte>
            <Bouton titre="Réessayer" variante="secondaire" compact onPress={() => { setChargement(true); charger().finally(() => setChargement(false)); }} />
          </View>
        ) : comptes.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 30, gap: 10 }}>
            <Ionicons name="wallet-outline" size={36} color={couleurs.danger} />
            <Texte graisse="tresGras" taille={15} centre>Aucun compte FANDRIO</Texte>
            <Texte variante="legende" centre>Les compagnies ne savent pas où verser la commission. Ajoutez au moins un compte.</Texte>
            <Bouton titre="Ajouter un compte" icone="add" onPress={() => ouvrir()} />
          </View>
        ) : (
          <>
            {actifs === 0 && (
              <Texte graisse="gras" taille={12.5} couleur={couleurs.danger} style={{ backgroundColor: couleurs.dangerFond, padding: 12, borderRadius: 12, lineHeight: 18 }}>
                Aucun compte n’est visible : les compagnies ne savent pas où verser. Activez au moins un compte.
              </Texte>
            )}
            <Carte padding={0} style={{ overflow: 'hidden' }}>
              {comptes.map((c, i) => (
                <Pressable
                  key={c.type_paie_id}
                  onPress={() => ouvrir(c)}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.operateur || 'Compte'}, ${formatNumero(c.numero)}, ${c.titulaire}, ${c.actif ? 'visible' : 'masqué'}. Modifier`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingHorizontal: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: couleurs.separateur }}
                >
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: couleurs.ocean50, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="phone-portrait-outline" size={19} color={couleurs.ocean800} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Texte graisse="tresGras" taille={14.5} numberOfLines={1}>{c.operateur || operateurs.find((o) => o.id === c.type_paie_id)?.nom || 'Opérateur'}</Texte>
                    <Texte variante="montant" taille={14}>{formatNumero(c.numero)}</Texte>
                    <Texte graisse="moyen" taille={12} couleur={couleurs.gris} numberOfLines={1}>{c.titulaire}</Texte>
                  </View>
                  <Pastille libelle={c.actif ? 'Visible' : 'Masqué'} tonalite={c.actif ? 'succes' : 'neutre'} />
                  <Ionicons name="chevron-forward" size={18} color={couleurs.grisClair} />
                </Pressable>
              ))}
            </Carte>
          </>
        )}
      </ScrollView>

      <FeuilleModale
        visible={feuille.visible}
        onClose={() => setFeuille({ visible: false, origine: null })}
        titre={feuille.origine === null ? 'Nouveau compte FANDRIO' : 'Modifier le compte'}
        pied={<Bouton titre={feuille.origine === null ? 'Ajouter le compte' : 'Enregistrer'} onPress={enregistrer} chargement={envoi} />}
      >
        <View style={{ paddingHorizontal: 20, paddingBottom: 8, gap: 14 }}>
          <View style={{ gap: 6 }}>
            <Texte graisse="gras" taille={12.5} couleur={couleurs.encreDouce}>Opérateur</Texte>
            {choix.length > 0 ? (
              <Segmente<string>
                libelleAccessible="Opérateur mobile money"
                valeur={typePaie ? String(typePaie) : ''}
                onChange={(v) => { setTypePaie(Number(v)); setErreurs((x) => ({ ...x, operateur: undefined })); }}
                options={choix.map((o) => ({ valeur: String(o.id), libelle: o.nom }))}
              />
            ) : (
              <Texte variante="legende">Aucun opérateur disponible.</Texte>
            )}
            {!!erreurs.operateur && <Texte graisse="gras" taille={12} couleur={couleurs.danger}>{erreurs.operateur}</Texte>}
          </View>
          <ChampSaisie
            libelle="Numéro du compte"
            icone="call-outline"
            value={numero}
            onChangeText={(t) => { setNumero(saisirTelephone(t)); setErreurs((x) => ({ ...x, numero: undefined })); }}
            keyboardType="number-pad"
            maxLength={10}
            placeholder="034 00 000 00"
            erreur={erreurs.numero}
          />
          <ChampSaisie
            libelle="Nom du titulaire"
            icone="person-outline"
            value={titulaire}
            onChangeText={(t) => { setTitulaire(t); setErreurs((x) => ({ ...x, titulaire: undefined })); }}
            filtre="nom"
            maxLength={100}
            placeholder="Nom affiché lors de l’envoi"
            aide="Le nom que la compagnie verra au moment d’envoyer l’argent."
            erreur={erreurs.titulaire}
          />
          <LigneInterrupteur titre="Visible pour les compagnies" detail={actif ? 'Les compagnies peuvent verser sur ce numéro' : 'Masqué : personne ne peut verser dessus'} valeur={actif} onChange={setActif} />
          {feuille.origine !== null && (
            <Pressable onPress={retirer} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 8 }}>
              <Texte graisse="tresGras" taille={14} couleur={couleurs.danger}>Retirer ce compte</Texte>
            </Pressable>
          )}
        </View>
      </FeuilleModale>
    </View>
  );
}

export default ComptesFandrioSys;
