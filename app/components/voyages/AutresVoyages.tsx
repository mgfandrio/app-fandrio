import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { accueilService } from '@/app/services/accueil/accueilService';
import { Bouton, FeuilleModale, Texte } from '@/app/components/ui';
import { couleurs } from '@/app/theme/ocean';
import { CarteVoyage } from '@/app/components/voyages/CarteVoyage';

/**
 * Les autres voyages d'une compagnie, ouverts depuis le bouton « Voir les autres voyages »
 * d'une carte de l'accueil (l'accueil ne montre qu'une carte par compagnie).
 */
export function AutresVoyages({
  carte,
  position,
  categories,
  onClose,
  onChoisir,
}: {
  /** Carte de l'accueil dont on veut voir les autres voyages (null : fermé). */
  carte: any | null;
  position?: { lat: number; lng: number } | null;
  /** Catégories cochées sur l'accueil : la liste suit le même filtre. */
  categories?: string[];
  onClose: () => void;
  onChoisir: (voyage: any) => void;
}) {
  const [voyages, setVoyages] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [aSuivre, setASuivre] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const compId = Number(carte?.compagnie?.id) || 0;
  const nom = carte?.compagnie?.nom || 'Compagnie';
  const total = Number(carte?.autres_voyages) || 0;

  const charger = async (p: number) => {
    if (!compId) return;
    setChargement(true);
    setErreur('');
    const r: any = await accueilService.autresVoyagesCompagnie(compId, position?.lat, position?.lng, p, categories);
    if (r?.statut && r.data) {
      setVoyages((prev) => (p === 1 ? r.data.voyages || [] : [...prev, ...(r.data.voyages || [])]));
      setPage(p);
      setASuivre(!!r.data.pagination?.a_suivre);
    } else {
      setErreur(r?.message || 'Les voyages de cette compagnie n’ont pas pu être chargés. Réessayez.');
    }
    setChargement(false);
  };

  useEffect(() => {
    if (carte) {
      setVoyages([]);
      charger(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carte?.voyage_id]);

  return (
    <FeuilleModale
      visible={!!carte}
      onClose={onClose}
      titre={`Voyages de ${nom}`}
      sousTitre={total > 1 ? `${total} autres voyages proposés` : 'Un autre voyage proposé'}
      hauteur="pleine"
    >
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 12 }} showsVerticalScrollIndicator={false}>
        {voyages.map((v) => (
          <CarteVoyage key={v.voyage_id} voyage={v} onPress={() => onChoisir(v)} />
        ))}

        {chargement && (
          <View style={{ paddingVertical: 24, alignItems: 'center' }}>
            <ActivityIndicator color={couleurs.ocean800} />
          </View>
        )}

        {!chargement && !!erreur && (
          <View style={{ alignItems: 'center', gap: 10, paddingVertical: 20 }}>
            <Ionicons name="cloud-offline-outline" size={30} color={couleurs.gris} />
            <Texte graisse="gras" taille={14} centre style={{ maxWidth: 280 }}>{erreur}</Texte>
            <Bouton titre="Réessayer" variante="secondaire" compact onPress={() => charger(page)} />
          </View>
        )}

        {!chargement && !erreur && voyages.length === 0 && (
          <Texte variante="legende" centre style={{ paddingVertical: 20 }}>
            Ces voyages viennent d’être complets. Tirez l’accueil vers le bas pour actualiser.
          </Texte>
        )}

        {!chargement && aSuivre && (
          <Bouton titre="Afficher plus de voyages" variante="secondaire" onPress={() => charger(page + 1)} />
        )}
      </ScrollView>
    </FeuilleModale>
  );
}

export default AutresVoyages;
