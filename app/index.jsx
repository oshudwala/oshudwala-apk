import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  Animated,
  Easing,
  StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowRight, Sparkles, ShieldCheck } from 'lucide-react-native';
import useAuthStore from '../src/store/useAuthStore';

const { width, height } = Dimensions.get('window');

export default function AppOpenInterface() {
  const router = useRouter();
  const hasNavigated = useRef(false);
  const { isAuthenticated, user, initAuth } = useAuthStore();

  // Animation values for 3D staging and entrance
  const entranceAnim = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  // Redirection after interface launch: If already logged in -> Home, else -> Login
  const navigateNext = () => {
    if (hasNavigated.current) return;
    hasNavigated.current = true;

    try {
      const authState = useAuthStore.getState();
      if (authState.isAuthenticated && authState.user) {
        if (authState.user.role === 'RIDER') {
          router.replace('/(rider)/home');
          return;
        }
        router.replace('/(patient)/home');
        return;
      }
      // Not logged in -> redirect to login page
      router.replace('/(auth)/login');
    } catch {
      try {
        router.replace('/(auth)/login');
      } catch (err) {
        console.warn('Navigation error:', err);
      }
    }
  };

  // Skip for now action -> goes directly to Patient Home as guest
  const handleSkipForNow = () => {
    if (hasNavigated.current) return;
    hasNavigated.current = true;
    try {
      router.replace('/(patient)/home');
    } catch {
      try {
        router.push('/(patient)/home');
      } catch (err) {
        console.warn('Navigation error:', err);
      }
    }
  };

  useEffect(() => {
    // Restore session
    initAuth().catch(() => {});

    // 1. Entrance 3D scale, tilt and fade-in
    Animated.spring(entranceAnim, {
      toValue: 1,
      tension: 35,
      friction: 7,
      useNativeDriver: true,
    }).start();

    // 2. Continuous 3D floating & tilting loop (perspective breath)
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();

    // 3. Radial ambient medical pulse loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // 4. Smooth automatic launch progress (2.8s) -> auto-redirect
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 2800,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        navigateNext();
      }
    });

    // 5. Safe timer fallback: guaranteed redirection within 3.2s
    const safetyTimer = setTimeout(() => {
      navigateNext();
    }, 3200);

    return () => {
      clearTimeout(safetyTimer);
    };
  }, []);

  // 3D Transform Interpolations
  const scale = entranceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.72, 1],
  });

  const rotateY = floatAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['-10deg', '8deg', '-10deg'],
  });

  const rotateX = floatAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['7deg', '-6deg', '7deg'],
  });

  const translateY = floatAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [-6, 6, -6],
  });

  const capsule1TranslateY = floatAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [7.2, -7.2, 7.2],
  });

  const capsule2TranslateY = floatAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [-8.4, 8.4, -8.4],
  });

  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 1.8],
  });

  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [0.7, 0.3, 0],
  });

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#06432F" />

      {/* Decorative Ambient 3D Glows */}
      <View style={styles.ambientGlowTop} />
      <View style={styles.ambientGlowCenter} />

      {/* Floating 3D Background Capsules */}
      <Animated.View
        style={[
          styles.bgCapsule1,
          {
            transform: [
              { translateY: capsule1TranslateY },
              { rotate: '-32deg' },
            ],
          },
        ]}
      >
        <View style={styles.capsuleHalfGreen} />
        <View style={styles.capsuleHalfWhite} />
      </Animated.View>

      <Animated.View
        style={[
          styles.bgCapsule2,
          {
            transform: [
              { translateY: capsule2TranslateY },
              { rotate: '38deg' },
            ],
          },
        ]}
      >
        <View style={styles.capsuleHalfGreenSmall} />
        <View style={styles.capsuleHalfWhiteSmall} />
      </Animated.View>

      {/* Main Center/Top Focal Container */}
      <View style={styles.centerStage}>
        {/* Animated Radial Pulse Rings behind Emblem */}
        <Animated.View
          style={[
            styles.pulseRing,
            {
              transform: [{ scale: pulseScale }],
              opacity: pulseOpacity,
            },
          ]}
        />
        <View style={styles.pulseInnerRing} />

        {/* 3D Floating Emblem Card */}
        <Animated.View
          style={[
            styles.emblemCard3D,
            {
              transform: [
                { scale },
                { translateY },
                { rotateX },
                { rotateY },
              ],
            },
          ]}
        >
          {/* Subtle 3D Glass Edge Highlight */}
          <View style={styles.emblemGlassHighlight} />

          {/* Official Emblem Image */}
          <Image
            source={require('../assets/emblem.png')}
            style={styles.emblemImg}
            resizeMode="contain"
          />
        </Animated.View>

        {/* Brand Reveal: Official Oshudwala Logo */}
        <Animated.View
          style={[
            styles.brandBlock,
            {
              opacity: entranceAnim,
              transform: [
                {
                  translateY: entranceAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [24, 0],
                  }),
                },
              ],
            },
          ]}
        >
          {/* Logo with Emblem, Divider, Oshudwala & Pharmacy • Doctor • Care */}
          <Image
            source={require('../assets/logo-white.png')}
            style={styles.logoImg}
            resizeMode="contain"
          />

          {/* Subtitle Badge */}
          <View style={styles.ecosystemBadge}>
            <Sparkles size={13} color="#4ADE80" />
            <Text style={styles.ecosystemBadgeText}>
              Medicines • Doctors • Care
            </Text>
          </View>
        </Animated.View>

        {/* Interactive Action & Launch Progress (Center-Mid Screen) */}
        <Animated.View
          style={[
            styles.actionSection,
            {
              opacity: entranceAnim,
            },
          ]}
        >
          {/* Skip for now action button */}
          <TouchableOpacity
            style={styles.skipButton}
            activeOpacity={0.85}
            onPress={handleSkipForNow}
          >
            <Text style={styles.skipButtonText}>Skip for now</Text>
            <View style={styles.skipBtnIconWrap}>
              <ArrowRight size={15} color="#06432F" />
            </View>
          </TouchableOpacity>

          {/* Progress Bar with Auto-Transition Hint */}
          <View style={styles.progressContainer}>
            <View style={styles.progressBarBg}>
              <Animated.View
                style={[styles.progressBarFill, { width: progressWidth }]}
              />
            </View>
            <View style={styles.progressLabelRow}>
              <View style={styles.secureBadge}>
                <ShieldCheck size={12} color="#A7F3D0" />
                <Text style={styles.secureText}>Verified Healthcare Ecosystem</Text>
              </View>
            </View>
          </View>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#06432F', // Oshud Wala Deep Forest Green
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  ambientGlowTop: {
    position: 'absolute',
    top: -height * 0.1,
    width: width * 1.2,
    height: width * 1.2,
    borderRadius: (width * 1.2) / 2,
    backgroundColor: 'rgba(22, 135, 91, 0.22)',
  },
  ambientGlowCenter: {
    position: 'absolute',
    top: height * 0.2,
    width: width * 0.9,
    height: width * 0.9,
    borderRadius: (width * 0.9) / 2,
    backgroundColor: 'rgba(7, 92, 64, 0.35)',
  },
  // Floating Background 3D Capsules
  bgCapsule1: {
    position: 'absolute',
    top: height * 0.16,
    right: 24,
    width: 38,
    height: 76,
    borderRadius: 19,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 10,
    elevation: 8,
    opacity: 0.85,
  },
  capsuleHalfGreen: {
    flex: 1,
    backgroundColor: '#16875B',
  },
  capsuleHalfWhite: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  bgCapsule2: {
    position: 'absolute',
    top: height * 0.38,
    left: 20,
    width: 32,
    height: 64,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 6,
    opacity: 0.8,
  },
  capsuleHalfGreenSmall: {
    flex: 1,
    backgroundColor: '#16875B',
  },
  capsuleHalfWhiteSmall: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  // Main Center/Top Stage
  centerStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -height * 0.04, // Positioned at upper-center of viewport
  },
  // Pulse waves
  pulseRing: {
    position: 'absolute',
    top: -24,
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 2,
    borderColor: '#34D399',
  },
  pulseInnerRing: {
    position: 'absolute',
    top: -6,
    width: 154,
    height: 154,
    borderRadius: 77,
    backgroundColor: 'rgba(231, 244, 235, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  // 3D Glass Emblem Card
  emblemCard3D: {
    width: 136,
    height: 136,
    borderRadius: 36,
    backgroundColor: 'rgba(7, 92, 64, 0.82)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.32)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 16 },
    shadowRadius: 20,
    elevation: 14,
    marginBottom: 20,
  },
  emblemGlassHighlight: {
    position: 'absolute',
    top: 4,
    left: 14,
    right: 14,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  emblemImg: {
    width: 96,
    height: 96,
  },
  // Brand Block (Logo & Taglines)
  brandBlock: {
    alignItems: 'center',
    width: '100%',
    marginBottom: 26,
  },
  logoImg: {
    width: width * 0.76,
    height: 72,
    marginBottom: 10,
  },
  ecosystemBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  ecosystemBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D1FAE5',
    letterSpacing: 0.3,
  },
  // Action Section (Center-Mid Screen)
  actionSection: {
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
  },
  skipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#FAFCFA',
    paddingVertical: 12,
    paddingHorizontal: 26,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 6,
    minWidth: 170,
  },
  skipButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#06432F',
    letterSpacing: 0.2,
  },
  skipBtnIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Progress Bar
  progressContainer: {
    width: '74%',
    alignItems: 'center',
    marginTop: 22,
  },
  progressBarBg: {
    width: '100%',
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#4ADE80',
    borderRadius: 2,
  },
  progressLabelRow: {
    marginTop: 10,
    alignItems: 'center',
  },
  secureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  secureText: {
    fontSize: 11,
    color: '#A7F3D0',
    fontWeight: '500',
  },
});
