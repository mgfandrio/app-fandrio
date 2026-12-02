import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { couleurs, polices } from '../theme/ocean';

interface SplashScreenAnimatedProps {
  onFinish: () => void;
  /** Appelé quand le trait de chargement est plein : la vérification de session peut commencer. */
  onAnimationReady?: () => void;
}

/** Taille du « F » : la même que l'écran de démarrage natif (app.json), pour un passage sans saut. */
export const TAILLE_F = 84;

/**
 * Écran d'ouverture « Marine uni » : fond marine, le « F » FANDRIO en blanc au centre,
 * le nom en lettres espacées, un trait de chargement fin en bas. Un seul fondu, ≈ 1,8 s.
 */
export default function SplashScreenAnimated({ onFinish, onAnimationReady }: SplashScreenAnimatedProps) {
  const insets = useSafeAreaInsets();
  const nom = useRef(new Animated.Value(0)).current;
  const progression = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(nom, { toValue: 1, duration: 500, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.timing(progression, { toValue: 1, duration: 1500, delay: 300, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start(() => {
      onAnimationReady?.();
      onFinish();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[StyleSheet.absoluteFillObject, { backgroundColor: couleurs.ocean950 }]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Le « F » reste exactement au centre, comme sur l'écran natif qui le précède */}
      <View style={[StyleSheet.absoluteFillObject, { alignItems: 'center', justifyContent: 'center' }]}>
        <Animated.Image
          source={require('../../assets/images/fandrio-f-blanc.png')}
          resizeMode="contain"
          accessibilityLabel="FANDRIO"
          style={{ width: TAILLE_F, height: TAILLE_F }}
        />
        <Animated.Text
          accessibilityRole="header"
          style={{
            position: 'absolute',
            top: '50%',
            marginTop: TAILLE_F / 2 + 22,
            fontFamily: polices.tresGras,
            fontSize: 24,
            letterSpacing: 5,
            color: couleurs.surface,
            opacity: nom,
          }}
        >
          FANDRIO
        </Animated.Text>
      </View>

      {/* Trait de chargement très fin */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 64, alignItems: 'center' }}>
        <View style={{ width: 64, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
          <Animated.View
            style={{
              height: 2,
              backgroundColor: couleurs.ocean300,
              width: progression.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            }}
          />
        </View>
      </View>
    </View>
  );
}
