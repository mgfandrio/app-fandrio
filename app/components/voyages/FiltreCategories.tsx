import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Texte } from '@/app/components/ui';
import { couleurs, paletteCategorie } from '@/app/theme/ocean';

const LIBELLES: Record<string, string> = { classique: 'Classique', premium: 'Premium', vip: 'VIP' };

/**
 * Cases à cocher des catégories de voyage, sous le titre de la liste des voyages.
 * Seules les catégories présentes sont proposées ; aucune case cochée = tous les voyages.
 * Masqué s'il n'y a qu'une seule catégorie (rien à filtrer).
 */
export function FiltreCategories({
  disponibles,
  cochees,
  onChange,
}: {
  disponibles: string[];
  cochees: string[];
  onChange: (cochees: string[]) => void;
}) {
  // Une case cochée reste affichée même si sa catégorie disparaît (pour pouvoir la décocher)
  const cases = Object.keys(LIBELLES).filter((c) => disponibles.includes(c) || cochees.includes(c));
  if (cases.length < 2) return null;

  const basculer = (c: string) => onChange(cochees.includes(c) ? cochees.filter((x) => x !== c) : [...cochees, c]);

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {cases.map((c) => {
        const coche = cochees.includes(c);
        const p = paletteCategorie(c);
        return (
          <Pressable
            key={c}
            onPress={() => basculer(c)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: coche }}
            accessibilityLabel={`Voyages ${LIBELLES[c]}`}
            hitSlop={4}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              minHeight: 40,
              paddingLeft: 10,
              paddingRight: 14,
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: coche ? p.accent : couleurs.champ,
              backgroundColor: coche ? p.fond : couleurs.surface,
            }}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 6,
                borderWidth: 2,
                borderColor: coche ? p.accent : couleurs.grisClair,
                backgroundColor: coche ? p.accent : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {coche && <Ionicons name="checkmark" size={14} color={p.fond} />}
            </View>
            <Texte graisse="gras" taille={13.5} couleur={coche ? p.texte : couleurs.encre}>
              {LIBELLES[c]}
            </Texte>
          </Pressable>
        );
      })}
    </View>
  );
}

export default FiltreCategories;
