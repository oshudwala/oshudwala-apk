import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  useWindowDimensions,
} from 'react-native';
import { Layers, ArrowRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';

export const CategoryGrid = ({ categories = [], categoryItemsMap = {} }) => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t } = useLanguageStore();

  const visibleCategories = Array.isArray(categories) ? categories.slice(0, 6) : [];
  const [activeParentId, setActiveParentId] = useState(
    visibleCategories[0]?.id || visibleCategories[0]?.slug || ''
  );

  useEffect(() => {
    if (
      visibleCategories.length > 0 &&
      !visibleCategories.some(
        (c) => c.id === activeParentId || c.slug === activeParentId
      )
    ) {
      setActiveParentId(visibleCategories[0].id || visibleCategories[0].slug);
    }
  }, [categories]);

  if (visibleCategories.length === 0) return null;

  const currentParent =
    visibleCategories.find(
      (c) => c.id === activeParentId || c.slug === activeParentId
    ) || visibleCategories[0];

  const itemsFromMap =
    categoryItemsMap[activeParentId] ||
    (currentParent?.id ? categoryItemsMap[currentParent.id] : null) ||
    (currentParent?.slug ? categoryItemsMap[currentParent.slug] : null) ||
    [];

  const hasSubItems = Array.isArray(itemsFromMap) && itemsFromMap.length > 0;
  const visibleCards = hasSubItems ? itemsFromMap.slice(0, 8) : categories.slice(0, 8);

  const isTablet = width >= 640;
  const isCompact = width < 350;
  const padX = isTablet ? 20 : 12;
  const cols = isTablet ? 4 : isCompact ? 2 : 3;
  const gap = 10;
  const tileWidth = (width - padX * 2 - gap * (cols - 1)) / cols;

  return (
    <View style={[styles.container, { paddingHorizontal: padX }]}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={[styles.heading, isTablet && { fontSize: 20 }]}>
            {t('categories_title', 'Categories')}
          </Text>
          {isTablet && (
            <Text style={styles.subHeading}>
              {t(
                'categories_subtitle',
                'Browse genuine medicines, personal care, and specialized healthcare products'
              )}
            </Text>
          )}
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() =>
            router.push({
              pathname: '/(patient)/shop',
              params: activeParentId ? { category: activeParentId } : undefined,
            })
          }
          style={styles.viewAllBtn}
        >
          <Text style={styles.viewAllTxt}>
            {t('view_all_shop', 'View All in Shop')}
          </Text>
          <ArrowRight size={13} color={colors.forestPrimary} />
        </TouchableOpacity>
      </View>

      {/* Top Horizontal Category Tabs matching Web CategoryGrid */}
      <View style={styles.tabsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScroll}
        >
          {visibleCategories.map((parent) => {
            const isActive =
              activeParentId === parent.id || activeParentId === parent.slug;
            return (
              <TouchableOpacity
                key={parent.id || parent.slug}
                activeOpacity={0.8}
                onPress={() => setActiveParentId(parent.id || parent.slug)}
                style={styles.tabItem}
              >
                <View style={styles.tabThumbBox}>
                  {parent.image ? (
                    <Image
                      source={{ uri: parent.image }}
                      style={styles.tabThumbImg}
                      resizeMode="contain"
                    />
                  ) : (
                    <View style={styles.tabThumbFallback}>
                      <Layers size={16} color={colors.forestPrimary} />
                    </View>
                  )}
                </View>

                <Text
                  style={[styles.tabLabel, isActive && styles.tabLabelActive]}
                  numberOfLines={1}
                >
                  {parent.name}
                </Text>

                {isActive && <View style={styles.activeUnderline} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Bottom Responsive Item Grid */}
      <View style={[styles.grid, { gap }]}>
        {visibleCards.map((item) => (
          <TouchableOpacity
            key={item.id || item.slug || item.name}
            activeOpacity={0.85}
            onPress={() =>
              router.push({
                pathname: '/(patient)/shop',
                params: {
                  categoryId: hasSubItems
                    ? activeParentId
                    : item.id || item.slug,
                },
              })
            }
            style={[styles.gridTile, { width: tileWidth }]}
          >
            <View style={styles.tileBox}>
              {item.image ? (
                <Image
                  source={{ uri: item.image }}
                  style={styles.tileImg}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.tileFallback}>
                  <Layers size={22} color={colors.forestPrimary} />
                </View>
              )}
            </View>
            <Text style={styles.tileName} numberOfLines={2}>
              {item.name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  heading: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forestDark,
    letterSpacing: -0.3,
  },
  subHeading: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewAllTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  tabsWrap: {
    borderBottomWidth: 1,
    borderBottomColor: '#DCEBE1',
    marginBottom: 14,
  },
  tabsScroll: {
    gap: 16,
    paddingBottom: 2,
  },
  tabItem: {
    alignItems: 'center',
    paddingBottom: 8,
    minWidth: 74,
    position: 'relative',
  },
  tabThumbBox: {
    width: 48,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabThumbImg: {
    width: '100%',
    height: '100%',
  },
  tabThumbFallback: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#EAF6ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 4,
    maxWidth: 96,
  },
  tabLabelActive: {
    color: colors.forestDark,
    fontWeight: '800',
  },
  activeUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.forestPrimary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridTile: {
    alignItems: 'center',
    marginBottom: 4,
  },
  tileBox: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    backgroundColor: '#F6F8FC',
    borderWidth: 1,
    borderColor: '#E8EDF5',
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tileImg: {
    width: '100%',
    height: '100%',
  },
  tileFallback: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#EAF6ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDeep,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 14,
  },
});

export default CategoryGrid;
