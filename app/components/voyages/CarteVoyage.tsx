import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pastille, Texte } from '@/app/components/ui';
import { couleurs, formatAriary, paletteCategorie, rayons } from '@/app/theme/ocean';
import type { CarteCategorie } from '@/app/theme/ocean';
import { heureCourte, iconeCreneau } from '@/app/components/voyages/ChoixDepart';
import type { Depart } from '@/app/components/voyages/ChoixDepart';

/** Initiales d'un nom de compagnie : « Mahery Trans » -> « MT ». */
export function initiales(nom?: string) {
  return (nom || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]!.toUpperCase())
    .join('');
}

/** Nom d'une province, qu'elle soit renvoyée en objet ou en texte. */
export function nomProvince(p: any, defaut: string) {
  return (typeof p === 'object' ? p?.nom : p) || defaut;
}

/** Pastille de places restantes. */
/**
 * Places restantes : la couleur change à mesure qu'elles diminuent
 * (vert au-delà de 10, orange de 6 à 10, rouge à 5 ou moins pour alerter le client).
 */
function PastillePlaces({ places, complet }: { places?: number; complet?: boolean }) {
  if (complet || places === 0) return <Pastille libelle="Complet" tonalite="neutre" />;
  if (places === undefined || places === null) return null;
  const tonalite = places <= 5 ? 'danger' : places <= 10 ? 'alerte' : 'succes';
  return <Pastille libelle={places > 1 ? `${places} places disponibles` : '1 place disponible'} tonalite={tonalite} />;
}

/** Forme « billet » des cartes de voyage : deux coins très arrondis en diagonale, deux coins vifs. */
const FORME_BILLET = { borderTopLeftRadius: 28, borderBottomRightRadius: 28, borderTopRightRadius: 10, borderBottomLeftRadius: 10 } as const;

/** Catégorie du voyage, toujours affichée (Classique, VIP, Premium). */
function libelleCategorie(categorie: string): string {
  if (categorie === 'vip') return 'VIP';
  if (categorie === 'premium') return 'Premium';
  return 'Classique';
}

/** Point « Départ » / « Arrivée » du trajet, aux couleurs de la catégorie. */
function PointTrajet({ type, ville, p }: { type: 'depart' | 'arrivee'; ville: string; p: CarteCategorie }) {
  const depart = type === 'depart';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 26, alignItems: 'center' }}>
        {depart ? (
          <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: p.texte, backgroundColor: couleurs.succesVif }} />
        ) : (
          <Ionicons name="location" size={20} color={p.texte} />
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texte graisse="gras" taille={11.5} couleur={p.libelle} style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
          {depart ? 'Départ' : 'Arrivée'}
        </Texte>
        <Texte graisse="tresGras" taille={17} couleur={p.texte} numberOfLines={1}>{ville}</Texte>
      </View>
    </View>
  );
}

/**
 * Carte « billet » d'un voyage (accueil, autres voyages d'une compagnie).
 * `onAutres` + `voyage.autres_voyages` > 0 : bouton « Voir les N autres voyages » sous la carte.
 */
export function CarteVoyage({ voyage, onPress, onAutres }: { voyage: any; onPress: () => void; onAutres?: () => void }) {
  const [pressee, setPressee] = useState(false);
  const autres = Number(voyage.autres_voyages) || 0;
  const nomCompagnie = voyage.compagnie?.nom || 'cette compagnie';
  const categorie = String(voyage.categorie || voyage.trajet?.categorie || '').toLowerCase();
  const departs: Depart[] = voyage.departs || [];
  const plusieurs = departs.length > 1;
  const placesTotal = plusieurs ? departs.reduce((t, d) => t + (Number(d.places_disponibles) || 0), 0) : voyage.places_disponibles;
  const complet = plusieurs ? placesTotal === 0 : voyage.est_complet || voyage.places_disponibles === 0;
  const depart = nomProvince(voyage.trajet?.province_depart, 'Départ');
  const arrivee = nomProvince(voyage.trajet?.province_arrivee, 'Arrivée');
  // Couleurs de la carte : Classique marine, VIP or, Premium bordeaux et or rosé
  const p = paletteCategorie(categorie);
  return (
    <View
      style={{
        ...FORME_BILLET,
        backgroundColor: p.fond,
        opacity: complet ? 0.6 : 1,
        transform: [{ scale: pressee ? 0.98 : 1 }],
        shadowColor: p.ombre,
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.3,
        shadowRadius: 18,
        elevation: 7,
      }}
    >
    <Pressable
      onPress={complet ? undefined : onPress}
      onPressIn={() => setPressee(true)}
      onPressOut={() => setPressee(false)}
      accessibilityRole="button"
      accessibilityLabel={
        plusieurs
          ? `${voyage.compagnie?.nom || 'Compagnie'}, ${libelleCategorie(categorie)}, ${depart} vers ${arrivee}, le ${voyage.date || ''}, ${departs.length} départs : ${departs.map((d) => heureCourte(d.heure_depart)).join(', ')}. Touchez pour choisir votre heure.`
          : `${voyage.compagnie?.nom || 'Compagnie'}, ${libelleCategorie(categorie)}, ${depart} vers ${arrivee}, date de départ ${voyage.date || ''} à ${heureCourte(voyage.heure_depart || '')}`
      }
      style={{ ...FORME_BILLET, overflow: 'hidden', padding: 16, gap: 14 }}
    >
      {/* Fond du billet : dégradé, reflet et motif de la catégorie en filigrane */}
      <LinearGradient colors={p.degrade} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: -80, right: -70, width: 200, height: 200, borderRadius: 100, backgroundColor: p.accent, opacity: 0.1 }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: -40, right: -30, width: 120, height: 120, borderRadius: 60, borderWidth: 1.5, borderColor: p.accent, opacity: 0.18 }} />
      <Ionicons pointerEvents="none" name={p.motif} size={110} color={p.texte} style={{ position: 'absolute', right: -14, top: 52, opacity: 0.06 }} />
      <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 60 }} />

      {/* Compagnie + catégorie */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: couleurs.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {voyage.compagnie?.logo ? (
            <Image source={{ uri: voyage.compagnie.logo }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          ) : (
            <Texte graisse="tresGras" taille={13} couleur={p.fond}>{initiales(voyage.compagnie?.nom)}</Texte>
          )}
        </View>
        <Texte graisse="tresGras" taille={15.5} couleur={p.texte} numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
          {voyage.compagnie?.nom || 'Compagnie'}
        </Texte>
        <View style={{ paddingHorizontal: 10, height: 26, borderRadius: rayons.pilule, justifyContent: 'center', backgroundColor: p.badgeFond }}>
          <Texte graisse="tresGras" taille={12} couleur={p.badgeTexte} style={{ letterSpacing: 0.6 }}>
            {libelleCategorie(categorie)}
          </Texte>
        </View>
      </View>

      {/* Départ et arrivée */}
      <View style={{ gap: 2 }}>
        <PointTrajet type="depart" ville={depart} p={p} />
        <View style={{ width: 26, alignItems: 'center' }}>
          <View style={{ width: 2, height: 14, borderRadius: 1, backgroundColor: p.accent, opacity: 0.6 }} />
        </View>
        <PointTrajet type="arrivee" ville={arrivee} p={p} />
      </View>

      {/* Perforation du billet : deux encoches et un pointillé */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -16, marginVertical: -2 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: couleurs.fond, marginLeft: -11 }} />
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 }}>
          {Array.from({ length: 22 }).map((_, i) => (
            <View key={i} style={{ width: 6, height: 2, borderRadius: 1, backgroundColor: p.accent, opacity: 0.45 }} />
          ))}
        </View>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: couleurs.fond, marginRight: -11 }} />
      </View>

      {/* Date et heure de départ */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="calendar-outline" size={17} color={p.accent} />
        <Texte graisse="moyen" taille={13.5} couleur={p.secondaire} style={{ flex: 1 }}>
          Date de départ :{' '}
          <Texte graisse="tresGras" taille={13.5} couleur={p.texte}>
            {plusieurs ? `${voyage.date || '—'}, ${departs.length} horaires` : `${voyage.date || '—'} à ${heureCourte(voyage.heure_depart || '') || '—'}`}
          </Texte>
        </Texte>
      </View>

      {/* Plusieurs heures de départ : bien visibles */}
      {plusieurs && (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {departs.map((d) => (
              <View
                key={d.voyage_id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 10, borderRadius: 999, backgroundColor: couleurs.surface, opacity: d.est_complet ? 0.45 : 1 }}
              >
                <Ionicons name={iconeCreneau(d.heure_depart)} size={14} color={couleurs.ocean800} />
                <Texte graisse="tresGras" taille={13} couleur={couleurs.ocean950} style={{ fontVariant: ['tabular-nums'] }}>{heureCourte(d.heure_depart)}</Texte>
              </View>
            ))}
          </View>
          <Texte graisse="gras" taille={12} couleur={p.secondaire}>Touchez pour choisir votre heure de départ</Texte>
        </View>
      )}

      {/* Prix + places restantes */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Texte graisse="tresGras" taille={22} couleur={p.prix}>
          {typeof voyage.trajet?.tarif === 'number' ? formatAriary(voyage.trajet.tarif) : voyage.trajet?.tarif ?? '—'}
          <Texte graisse="gras" taille={13} couleur={p.libelle}> Ar / place</Texte>
        </Texte>
        <PastillePlaces places={placesTotal ?? voyage.places_disponibles_restantes} complet={complet} />
      </View>
    </Pressable>
    {autres > 0 && onAutres && (
      <Pressable
        onPress={onAutres}
        accessibilityRole="button"
        accessibilityLabel={`Voir les ${autres} autres voyages de ${nomCompagnie}`}
        hitSlop={4}
        style={{
          flexDirection: 'row', alignItems: 'center', gap: 10,
          marginHorizontal: 12, marginBottom: 12, marginTop: -4,
          paddingVertical: 11, paddingHorizontal: 14,
          borderRadius: 14, borderTopLeftRadius: 18, borderBottomRightRadius: 18,
          backgroundColor: p.badgeFond === 'rgba(255,255,255,0.14)' ? 'rgba(255,255,255,0.16)' : p.badgeFond,
          borderWidth: 1, borderColor: p.accent,
        }}
      >
        <View style={{ minWidth: 34, height: 34, paddingHorizontal: 7, borderRadius: 17, backgroundColor: p.badgeTexte, alignItems: 'center', justifyContent: 'center' }}>
          <Texte graisse="tresGras" taille={14} couleur={p.badgeFond.startsWith('rgba') ? p.fond : p.badgeFond}>+{autres}</Texte>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texte graisse="tresGras" taille={14} couleur={p.badgeTexte} numberOfLines={2}>
            Voir {autres > 1 ? `les ${autres} autres voyages` : 'l’autre voyage'} de {nomCompagnie}
          </Texte>
          <Texte graisse="gras" taille={12} couleur={p.badgeTexte} style={{ opacity: 0.8 }} numberOfLines={1}>
            {autres > 1 ? 'Autres dates et destinations' : 'Autre date ou destination'}
          </Texte>
        </View>
        <Ionicons name="chevron-forward" size={20} color={p.badgeTexte} />
      </Pressable>
    )}
    </View>
  );
}

export default CarteVoyage;
