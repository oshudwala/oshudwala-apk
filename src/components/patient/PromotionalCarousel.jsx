import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Animated,
  Linking,
  useWindowDimensions,
} from 'react-native';
import { ArrowRight, Tag, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';

export const PromotionalCarousel = ({
  banners = [],
  isLoading = false,
  onOpenPrescription,
}) => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isTablet = width >= 640;
  const horizontalPad = isTablet ? 20 : 12;
  const cardWidth = Math.max(260, width - horizontalPad * 2);

  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef(null);
  const shimmerAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!isLoading) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 0.85,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0.35,
          duration: 850,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isLoading, shimmerAnim]);

  const activeBanners = Array.isArray(banners) ? banners : [];

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % activeBanners.length;
        if (scrollRef.current) {
          scrollRef.current.scrollTo({ x: next * (cardWidth + 12), animated: true });
        }
        return next;
      });
    }, 5500);
    return () => clearInterval(interval);
  }, [activeBanners.length, cardWidth]);

  const handleScrollEnd = (event) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / (cardWidth + 12));
    if (idx >= 0 && idx < activeBanners.length) {
      setActiveIndex(idx);
    }
  };

  const scrollToSlide = (index) => {
    if (index >= 0 && index < activeBanners.length && scrollRef.current) {
      scrollRef.current.scrollTo({ x: index * (cardWidth + 12), animated: true });
      setActiveIndex(index);
    }
  };

  const handleAction = (rawLink) => {
    if (!rawLink) return;
    let raw = String(rawLink).trim();
    if (raw.includes('||')) {
      const parts = raw.split('||').map((x) => x.trim());
      raw = parts.find((x) => x.startsWith('/')) || parts[0] || '/shop';
    }
    if (
      raw === 'prescription_modal' ||
      raw === 'upload_prescription' ||
      raw.includes('prescription')
    ) {
      if (typeof onOpenPrescription === 'function') {
        onOpenPrescription();
        return;
      }
      router.push('/upload-prescription');
      return;
    }
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      Linking.openURL(raw).catch(() => {});
      return;
    }
    if (raw.includes('featured-doctors')) {
      router.push('/featured-doctors');
    } else if (raw.includes('featured-clinics')) {
      router.push('/featured-clinics');
    } else if (raw.includes('doctor')) {
      router.push('/doctors');
    } else if (raw.includes('clinic')) {
      router.push({
        pathname: '/pharmacies',
        params: { initialFilter: 'Clinics with Chambers' },
      });
    } else if (raw.includes('pharmacy')) {
      router.push('/pharmacies');
    } else if (raw.includes('appointment')) {
      router.push('/(patient)/appointments');
    } else {
      router.push('/(patient)/shop');
    }
  };

  if (isLoading && activeBanners.length === 0) {
    return (
      <View style={[styles.container, { paddingHorizontal: horizontalPad }]}>
        <View style={[styles.card, isTablet ? styles.cardTablet : styles.cardPhone]}>
          {isTablet ? (
            <>
              <View style={styles.tabletTextCol}>
                <Animated.View style={[styles.skelBadge, { opacity: shimmerAnim }]} />
                <Animated.View style={[styles.skelTitle, { opacity: shimmerAnim }]} />
                <Animated.View style={[styles.skelSub, { opacity: shimmerAnim }]} />
              </View>
              <Animated.View style={[styles.skelPhotoTablet, { opacity: shimmerAnim }]} />
            </>
          ) : (
            <>
              <Animated.View style={[styles.skelPhotoPhone, { opacity: shimmerAnim }]} />
              <View style={styles.phoneCtaRow}>
                <Animated.View style={[styles.skelBtn, { opacity: shimmerAnim }]} />
                <Animated.View style={[styles.skelBtn, { opacity: shimmerAnim }]} />
              </View>
            </>
          )}
        </View>
      </View>
    );
  }

  if (activeBanners.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.sliderWrapper}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled={false}
          snapToInterval={cardWidth + 12}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScrollEnd}
          contentContainerStyle={{ paddingHorizontal: horizontalPad, gap: 12 }}
        >
          {activeBanners.map((banner, index) => {
            const title = (banner.heading || banner.headline || '').trim();
            const subtitle = (banner.paragraph || banner.subtext || '').trim();
            const couponCode = (banner.couponCode || '').trim();
            const badge = couponCode ? `USE CODE: ${couponCode}` : banner.badge || '';
            const primaryText = banner.buttonText || banner.ctaText || '';
            const primaryLink = banner.buttonLink || banner.ctaLink || '/shop';
            const secondaryText =
              banner.secondaryButtonText || banner.secondaryCtaText || '';
            const secondaryLink =
              banner.secondaryButtonLink || banner.secondaryCtaLink || '';
            const imgUrl = banner.imageUrl || banner.image || '';

            const renderPhoto = (isWideTablet) => (
              <View
                style={[
                  styles.imageFrame,
                  isWideTablet ? styles.imageFrameTablet : styles.imageFramePhone,
                ]}
              >
                {imgUrl ? (
                  <Image
                    source={{ uri: imgUrl }}
                    style={styles.bannerImage}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={styles.noImagePlaceholder}>
                    <Image
                      source={require('../../../assets/images/emblem-dark.png')}
                      style={styles.fallbackLogo}
                      resizeMode="contain"
                    />
                  </View>
                )}
                {isWideTablet && (
                  <View style={styles.verifiedOverlay}>
                    <View style={styles.verifiedDot} />
                    <Text style={styles.verifiedTxt}>
                      Verified West Bengal Pharmacies
                    </Text>
                  </View>
                )}
              </View>
            );

            const renderBadgeAndCtas = () => (
              <View style={isTablet ? styles.tabletTextCol : styles.phoneContentCol}>
                {badge ? (
                  <View style={styles.couponBadge}>
                    <Tag size={10} color={colors.forestDark} />
                    <Text style={styles.couponText} numberOfLines={1}>
                      {badge}
                    </Text>
                  </View>
                ) : null}

                {isTablet && title ? (
                  <Text style={styles.tabletTitle} numberOfLines={3}>
                    {title}
                  </Text>
                ) : !isTablet && title && !imgUrl ? (
                  <Text style={styles.phoneTitle} numberOfLines={2}>
                    {title}
                  </Text>
                ) : null}

                {isTablet && subtitle ? (
                  <Text style={styles.tabletSubtitle} numberOfLines={3}>
                    {subtitle}
                  </Text>
                ) : !isTablet && subtitle && !imgUrl ? (
                  <Text style={styles.phoneSubtitle} numberOfLines={2}>
                    {subtitle}
                  </Text>
                ) : null}

                {(primaryText || secondaryText) && (
                  <View style={styles.ctaRow}>
                    {primaryText ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleAction(primaryLink)}
                        style={styles.ctaButton}
                      >
                        <Text style={styles.ctaText} numberOfLines={1}>
                          {primaryText}
                        </Text>
                        <ArrowRight size={12} color="#FFFFFF" strokeWidth={2.5} />
                      </TouchableOpacity>
                    ) : null}

                    {secondaryText ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleAction(secondaryLink)}
                        style={styles.secondaryBtn}
                      >
                        <Text style={styles.secondaryBtnText} numberOfLines={1}>
                          {secondaryText}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}
              </View>
            );

            return (
              <TouchableOpacity
                key={banner.id || index}
                activeOpacity={0.94}
                onPress={() => handleAction(primaryLink || secondaryLink)}
                style={[
                  styles.card,
                  { width: cardWidth },
                  isTablet ? styles.cardTablet : styles.cardPhone,
                ]}
              >
                {/* Ambient subtle mint circles matching Web HeroBanner */}
                <View style={styles.ambientTop} />
                <View style={styles.ambientBottom} />

                {/* Web Parity: Photo TOP full-width on mobile; Text Left + Photo Right on tablet */}
                {isTablet ? (
                  <>
                    {renderBadgeAndCtas()}
                    {renderPhoto(true)}
                  </>
                ) : (
                  <>
                    {renderPhoto(false)}
                    {(badge || primaryText || secondaryText || (!imgUrl && title)) &&
                      renderBadgeAndCtas()}
                  </>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {isTablet && activeBanners.length > 1 && activeIndex > 0 && (
          <TouchableOpacity
            style={[styles.arrowCircle, { left: 10 }]}
            onPress={() => scrollToSlide(activeIndex - 1)}
          >
            <ChevronLeft size={18} color={colors.forestDark} />
          </TouchableOpacity>
        )}

        {isTablet && activeBanners.length > 1 && activeIndex < activeBanners.length - 1 && (
          <TouchableOpacity
            style={[styles.arrowCircle, { right: 10 }]}
            onPress={() => scrollToSlide(activeIndex + 1)}
          >
            <ChevronRight size={18} color={colors.forestDark} />
          </TouchableOpacity>
        )}
      </View>

      {activeBanners.length > 1 && (
        <View style={styles.pagination}>
          {activeBanners.map((_, i) => (
            <TouchableOpacity
              key={i}
              activeOpacity={0.8}
              onPress={() => scrollToSlide(i)}
              style={[styles.dot, i === activeIndex ? styles.activeDot : styles.inactiveDot]}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    marginBottom: 8,
  },
  sliderWrapper: {
    position: 'relative',
  },
  card: {
    backgroundColor: '#EDF7F0',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#CBEAD5',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  cardPhone: {
    padding: 12,
    gap: 10,
  },
  cardTablet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 24,
    gap: 20,
    minHeight: 240,
  },
  ambientTop: {
    position: 'absolute',
    top: -40,
    left: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(167, 243, 208, 0.35)',
  },
  ambientBottom: {
    position: 'absolute',
    bottom: -45,
    right: '20%',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(7, 92, 64, 0.06)',
  },
  imageFrame: {
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  imageFramePhone: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
    borderWidth: 2,
  },
  imageFrameTablet: {
    width: '46%',
    aspectRatio: 16 / 9,
    borderRadius: 18,
    borderWidth: 3,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  noImagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3FAF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackLogo: {
    width: 64,
    height: 64,
    opacity: 0.8,
  },
  verifiedOverlay: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  verifiedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  verifiedTxt: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.forestDark,
  },
  phoneContentCol: {
    gap: 8,
    zIndex: 2,
  },
  tabletTextCol: {
    flex: 1,
    gap: 8,
    zIndex: 2,
  },
  couponBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(7, 92, 64, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(7, 92, 64, 0.2)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  couponText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  phoneTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.forestDark,
    lineHeight: 21,
  },
  phoneSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  tabletTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.forestDark,
    lineHeight: 30,
  },
  tabletSubtitle: {
    fontSize: 13.5,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
  },
  secondaryBtnText: {
    color: colors.forestDark,
    fontSize: 12,
    fontWeight: '800',
  },
  arrowCircle: {
    position: 'absolute',
    top: '42%',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  dot: { height: 6, borderRadius: 3 },
  activeDot: { width: 20, backgroundColor: colors.forestPrimary },
  inactiveDot: { width: 6, backgroundColor: '#CBD5E1' },

  skelPhotoPhone: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
    backgroundColor: '#D1FAE5',
  },
  phoneCtaRow: { flexDirection: 'row', gap: 8 },
  skelBtn: { width: 110, height: 32, borderRadius: 16, backgroundColor: '#A7F3D0' },
  skelPhotoTablet: { width: '46%', aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: '#D1FAE5' },
  skelBadge: { width: 90, height: 18, borderRadius: 9, backgroundColor: '#A7F3D0' },
  skelTitle: { width: '80%', height: 24, borderRadius: 8, backgroundColor: '#A7F3D0' },
  skelSub: { width: '65%', height: 14, borderRadius: 6, backgroundColor: '#D1FAE5' },
});

export default PromotionalCarousel;
