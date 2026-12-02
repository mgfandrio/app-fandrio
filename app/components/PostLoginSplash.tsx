import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { couleurs, polices } from '../theme/ocean';

interface PostLoginSplashProps {
  userName: string;
  onFinish: () => void;
}

/**
 * Écran juste après la connexion « Marine uni » : le « F » blanc, « Bon retour, Jean »,
 * le même trait de chargement fin qu'à l'ouverture. Un seul fondu, ≈ 1,8 s.
 */
export default function PostLoginSplash({ userName, onFinish }: PostLoginSplashProps) {
  const insets = useSafeAreaInsets();
  const texte = useRef(new Animated.Value(0)).current;
  const progression = useRef(new Animated.Value(0)).current;
  const ecran = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(texte, { toValue: 1, duration: 450, delay: 100, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.timing(progression, { toValue: 1, duration: 1300, delay: 200, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start(() => {
      Animated.timing(ecran, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => onFinish());
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prenom = (userName || '').trim().split(/\s+/)[0];

  return (
    <Animated.View style={[StyleSheet.absoluteFillObject, { backgroundColor: couleurs.ocean950, opacity: ecran }]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 24 }}>
        <Animated.Image
          source={require('../../assets/images/fandrio-f-blanc.png')}
          resizeMode="contain"
          accessibilityLabel="FANDRIO"
          style={{ width: 52, height: 52 }}
        />
        <Animated.View style={{ alignItems: 'center', gap: 6, opacity: texte }}>
          <Animated.Text style={{ fontFamily: polices.moyen, fontSize: 15, color: couleurs.texteSurMarine }}>
            {prenom ? 'Bon retour,' : 'Bon retour'}
          </Animated.Text>
          {!!prenom && (
            <Animated.Text accessibilityRole="header" numberOfLines={1} style={{ fontFamily: polices.tresGras, fontSize: 32, color: couleurs.surface }}>
              {prenom}
            </Animated.Text>
          )}
        </Animated.View>
      </View>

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
    </Animated.View>
  );
}
