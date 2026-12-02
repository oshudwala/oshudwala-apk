import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  ScrollView,
  TouchableOpacity,
  Image,
  Animated,
} from 'react-native';
import { ArrowRight, Tag, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 32;

export const PromotionalCarousel = ({ banners = [], isLoading = false }) => {
  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef(null);
  const shimmerAnim = useRef(new Animated.Value(0.3)).current;

  // Pulse animation for loading skeleton
  useEffect(() => {
    if (isLoading) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(shimmerAnim, {
            toValue: 0.8,
            duration: 900,
            useNativeDriver: true,
          }),
          Animated.timing(shimmerAnim, {
            toValue: 0.3,
            duration: 900,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [isLoading]);

  // Clean active banners list from backend (Strictly real backend banners, no demo fallback)
  const activeBanners = Array.isArray(banners) ? banners : [];

  useEffect(() => {
    if (!activeBanners || activeBanners.length <= 1) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % activeBanners.length;
        if (scrollRef.current) {
          scrollRef.current.scrollTo({ x: next * CARD_WIDTH, animated: true });
        }
        return next;
      });
    }, 5500);

    return () => clearInterval(interval);
  }, [activeBanners.length]);

  const handleScroll = (event) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / CARD_WIDTH);
    if (idx !== activeIndex && idx >= 0 && idx < activeBanners.length) {
      setActiveIndex(idx);
    }
  };

  const scrollToSlide = (index) => {
    if (index >= 0 && index < activeBanners.length && scrollRef.current) {
      scrollRef.current.scrollTo({ x: index * CARD_WIDTH, animated: true });
      setActiveIndex(index);
    }
  };

  // 1. Sleek Skeleton Loader when fetching real banners
  if (isLoading && activeBanners.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.scrollContent}>
          <View style={[styles.card, styles.skeletonCard, { width: CARD_WIDTH }]}>
            <View style={styles.contentCol}>
              <Animated.View style={[styles.skeletonBadge, { opacity: shimmerAnim }]} />
              <Animated.View style={[styles.skeletonTitle, { opacity: shimmerAnim }]} />
              <Animated.View style={[styles.skeletonTitle, { width: '55%', opacity: shimmerAnim }]} />
              <Animated.View style={[styles.skeletonSub, { opacity: shimmerAnim }]} />
              <Animated.View style={[styles.skeletonBtn, { opacity: shimmerAnim }]} />
            </View>
            <View style={styles.imageCol}>
              <Animated.View style={[styles.skeletonImage, { opacity: shimmerAnim }]} />
            </View>
          </View>
        </View>
      </View>
    );
  }

  // 2. No demo data fallback: if no banners configured in backend, do not display fake demo banners
  if (!activeBanners || activeBanners.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.sliderWrapper}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScroll}
          contentContainerStyle={styles.scrollContent}
        >
          {activeBanners.map((banner, index) => {
            const title =
              banner.heading ||
              banner.headline ||
              banner.title ||
              '';
            const subtitle =
              banner.paragraph ||
              banner.subtext ||
              banner.subtitle ||
              '';
            const ctaText =
              banner.buttonText || banner.ctaText || 'Explore Services';
            const targetRoute =
              banner.buttonLink ||
              banner.ctaLink ||
              banner.route ||
              '/(patient)/shop';
            const imgUrl = banner.imageUrl || banner.image;

            return (
              <View
                key={banner.id || index}
                style={[styles.card, { width: CARD_WIDTH }]}
              >
                {/* Left Content Area */}
                <View style={styles.contentCol}>
                  {banner.couponCode ? (
                    <View style={styles.couponBadge}>
                      <Tag size={11} color="#065F46" />
                      <Text style={styles.couponText}>{banner.couponCode}</Text>
                    </View>
                  ) : null}

                  {title ? (
                    <Text style={styles.title} numberOfLines={2}>
                      {title}
                    </Text>
                  ) : null}

                  {subtitle ? (
                    <Text style={styles.subtitle} numberOfLines={3}>
                      {subtitle}
                    </Text>
                  ) : null}

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      if (targetRoute.includes('appointment') || targetRoute.includes('doctor')) {
                        router.push('/(patient)/doctors/index');
                      } else if (targetRoute.includes('prescription')) {
                        router.push('/(patient)/prescriptions/upload');
                      } else if (targetRoute.includes('pharmacy') || targetRoute.includes('clinic')) {
                        router.push('/(patient)/pharmacies/index');
                      } else {
                        router.push('/(patient)/shop');
                      }
                    }}
                    style={styles.ctaButton}
                  >
                    <Text style={styles.ctaText}>{ctaText}</Text>
                    <ArrowRight size={13} color="#FFFFFF" strokeWidth={2.5} />
                  </TouchableOpacity>
                </View>

                {/* Right Hero Image */}
                <View style={styles.imageCol}>
                  {imgUrl ? (
                    <Image
                      source={{ uri: imgUrl }}
                      style={styles.bannerImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Image
                      source={require('../../../assets/images/emblem-dark.png')}
                      style={styles.bannerGraphic}
                      resizeMode="contain"
                    />
                  )}
                </View>
              </View>
            );
          })}
        </ScrollView>

        {/* Subtle Prev Arrow Indicator on Left edge */}
        {activeBanners.length > 1 && activeIndex > 0 && (
          <TouchableOpacity
            style={styles.navArrowLeft}
            activeOpacity={0.7}
            onPress={() => scrollToSlide(activeIndex - 1)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <ChevronLeft size={16} color="#06432F" />
          </TouchableOpacity>
        )}

        {/* Subtle Next Arrow Indicator on Right edge */}
        {activeBanners.length > 1 && activeIndex < activeBanners.length - 1 && (
          <TouchableOpacity
            style={styles.navArrowRight}
            activeOpacity={0.7}
            onPress={() => scrollToSlide(activeIndex + 1)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <ChevronRight size={16} color="#06432F" />
          </TouchableOpacity>
        )}
      </View>

      {/* Pagination Dot Indicators */}
      {activeBanners.length > 1 && (
        <View style={styles.pagination}>
          {activeBanners.map((_, i) => (
            <TouchableOpacity
              key={i}
              activeOpacity={0.8}
              onPress={() => scrollToSlide(i)}
            >
              <View
                style={[
                  styles.dot,
                  i === activeIndex ? styles.activeDot : styles.inactiveDot,
                ]}
              />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 14,
  },
  sliderWrapper: {
    position: 'relative',
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  card: {
    backgroundColor: '#E7F4EB', // Oshud Wala Fresh Mint
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 195,
    marginRight: 16,
    borderWidth: 1.2,
    borderColor: '#CCE5D3',
    overflow: 'hidden',
    shadowColor: '#075C40',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  contentCol: {
    flex: 1.15,
    paddingRight: 12,
    justifyContent: 'center',
  },
  couponBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  couponText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
    letterSpacing: 0.3,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#06432F', // Forest Deep
    letterSpacing: -0.4,
    lineHeight: 27,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 12.5,
    color: '#3D5E4E',
    lineHeight: 17.5,
    marginBottom: 16,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#06432F',
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 9.5,
    borderRadius: 22,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 5,
    elevation: 3,
  },
  ctaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  imageCol: {
    width: 135,
    height: 145,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerImage: {
    width: 130,
    height: 140,
    borderRadius: 18,
    backgroundColor: '#D7ECD9',
  },
  bannerGraphic: {
    width: 90,
    height: 90,
  },
  navArrowLeft: {
    position: 'absolute',
    left: 22,
    top: '46%',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
    zIndex: 10,
  },
  navArrowRight: {
    position: 'absolute',
    right: 38,
    top: '46%',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
    zIndex: 10,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    gap: 6,
  },
  dot: {
    height: 5,
    borderRadius: 2.5,
  },
  activeDot: {
    width: 18,
    backgroundColor: colors.forestPrimary,
  },
  inactiveDot: {
    width: 6,
    backgroundColor: '#C5DCCB',
  },
  // Skeleton Styles
  skeletonCard: {
    backgroundColor: '#E8F5EC',
    borderColor: '#D4EAD9',
  },
  skeletonBadge: {
    width: 80,
    height: 18,
    borderRadius: 8,
    backgroundColor: '#CBE5D2',
    marginBottom: 10,
  },
  skeletonTitle: {
    width: '90%',
    height: 20,
    borderRadius: 6,
    backgroundColor: '#BFDEC8',
    marginBottom: 8,
  },
  skeletonSub: {
    width: '75%',
    height: 14,
    borderRadius: 4,
    backgroundColor: '#D1EBD7',
    marginBottom: 16,
  },
  skeletonBtn: {
    width: 120,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#A8D2B3',
  },
  skeletonImage: {
    width: 125,
    height: 135,
    borderRadius: 18,
    backgroundColor: '#C5E2CD',
  },
});

export default PromotionalCarousel;
