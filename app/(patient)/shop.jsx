import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Star,
  Upload,
  Pill,
  ShieldCheck,
  X,
  ArrowUpDown,
  Building2,
  AlertCircle,
  ChevronRight,
  Sparkles,
  Tag,
} from 'lucide-react-native';
import { Header } from '../../src/components/common/Header';
import TopCropImage from '../../src/components/common/TopCropImage';
import colors from '../../src/theme/colors';
import { productService } from '../../src/services/api/productService';
import { categoryService } from '../../src/services/api/categoryService';
import { pharmacyService } from '../../src/services/api/pharmacyService';
import useCartStore from '../../src/store/useCartStore';

const SORT_OPTIONS = [
  { key: 'featured', label: 'Default' },
  { key: 'price_asc', label: 'Low-High' },
  { key: 'price_desc', label: 'High-Low' },
  { key: 'discount', label: 'Top Savings' },
];

const normalizeCuratedCategoryItem = (item, categoryKey) => {
  if (!item || typeof item !== 'object') return null;
  const rawPrice =
    item.mrpPaise != null
      ? Number(item.mrpPaise) / 100
      : Number(item.mrp || item.price || 0);
  const discPrice =
    item.salePricePaise != null
      ? Number(item.salePricePaise) / 100
      : item.sellingPrice != null
      ? Number(item.sellingPrice)
      : item.discountPrice != null
      ? Number(item.discountPrice)
      : rawPrice;
  return {
    id: item.productId || item.id,
    productId: item.productId || item.id,
    name: item.name || item.title || 'Healthcare Item',
    genericName: item.genericName || item.subtitle || item.composition || '',
    brand: item.brand || item.manufacturer || '',
    price: rawPrice,
    discountPrice: discPrice,
    discountPercent:
      item.discountPercent ||
      (discPrice && rawPrice && rawPrice > discPrice
        ? Math.round(((rawPrice - discPrice) / rawPrice) * 100)
        : 0),
    prescriptionRequired: Boolean(
      item.prescriptionRequired || item.isRx || item.requiresPrescription
    ),
    category: item.categoryName || item.category || categoryKey || 'Medicines',
    categorySlug: String(item.categorySlug || categoryKey || 'medicines')
      .toLowerCase()
      .replace(/\s+/g, '-'),
    rating: item.rating ? Number(item.rating).toFixed(1) : null,
    inStock: item.inStock !== false,
    image: item.image || item.imageUrl || '',
    unit: item.unit || item.packSize || item.packaging || '',
  };
};

export default function ShopScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams();

  const {
    items: cartItems,
    addItem,
    updateQuantity,
    fetchCart,
    getTotalCount,
    getTotal,
  } = useCartStore();

  const [searchQuery, setSearchQuery] = useState(
    typeof params?.q === 'string' ? params.q : ''
  );
  const [selectedCat, setSelectedCat] = useState(
    typeof params?.category === 'string' ? params.category : 'All'
  );
  const [rxFilter, setRxFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('featured');

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [primaryPharmacy, setPrimaryPharmacy] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (typeof params?.category === 'string' && params.category) {
      setSelectedCat(params.category);
    }
    if (typeof params?.q === 'string') {
      setSearchQuery(params.q);
    }
  }, [params?.category, params?.q]);

  const loadShopData = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setIsLoading(true);
        setErrorMsg('');

        const [prodRes, catRes, catItemsMap, hubRes] = await Promise.all([
          productService.getProducts({ page: 1, limit: 100 }),
          categoryService.getCategories(),
          categoryService.getCategoryItems(),
          pharmacyService.getPrimaryPharmacy(),
        ]);

        let baseProducts = Array.isArray(prodRes?.products)
          ? [...prodRes.products]
          : [];
        if (prodRes?.total > 100) {
          const page2 = await productService.getProducts({ page: 2, limit: 100 });
          if (Array.isArray(page2?.products)) {
            baseProducts = [...baseProducts, ...page2.products];
          }
        }

        if (prodRes?.error && baseProducts.length === 0) {
          setErrorMsg(prodRes.error);
        }

        const mergedMap = new Map();
        baseProducts.forEach((p) => {
          if (p?.id) mergedMap.set(String(p.id), p);
        });

        if (catItemsMap && typeof catItemsMap === 'object') {
          const entries = Array.isArray(catItemsMap)
            ? [['Curated', catItemsMap]]
            : Object.entries(catItemsMap);
          entries.forEach(([catKey, list]) => {
            if (!Array.isArray(list)) return;
            list.forEach((raw) => {
              const norm = normalizeCuratedCategoryItem(raw, catKey);
              if (!norm) return;
              const key = String(norm.id || norm.name.toLowerCase());
              if (!mergedMap.has(key)) {
                mergedMap.set(key, norm);
              }
            });
          });
        }

        setProducts(Array.from(mergedMap.values()));
        setCategories(Array.isArray(catRes) ? catRes : []);
        setPrimaryPharmacy(hubRes || null);
        if (typeof fetchCart === 'function') {
          fetchCart();
        }
      } catch (err) {
        console.warn('Shop load error:', err?.message);
        setErrorMsg(err?.message || 'Unable to load catalog.');
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [fetchCart]
  );

  useFocusEffect(
    useCallback(() => {
      loadShopData(products.length > 0);
    }, [loadShopData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadShopData(true);
  };

  const categoryChips = useMemo(() => {
    const names = categories.map((c) => c.name).filter(Boolean);
    return ['All', ...Array.from(new Set(names))];
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (rxFilter === 'OTC' && p.prescriptionRequired) return false;
      if (rxFilter === 'RX' && !p.prescriptionRequired) return false;

      if (selectedCat !== 'All') {
        const matchedCat = categories.find(
          (c) =>
            String(c.id) === String(selectedCat) ||
            String(c.slug).toLowerCase() === String(selectedCat).toLowerCase() ||
            String(c.name).toLowerCase() === String(selectedCat).toLowerCase()
        );
        const targetNames = [
          String(selectedCat).toLowerCase(),
          matchedCat?.name?.toLowerCase(),
          matchedCat?.slug?.toLowerCase(),
          matchedCat?.id ? String(matchedCat.id).toLowerCase() : null,
        ].filter(Boolean);
        const prodCat = String(p.category || '').toLowerCase();
        const prodSlug = String(p.categorySlug || '').toLowerCase();
        if (
          !targetNames.some(
            (t) =>
              prodCat === t ||
              prodSlug === t ||
              prodSlug.includes(t.replace(/\s+/g, '-'))
          )
        ) {
          return false;
        }
      }

      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.genericName || '').toLowerCase().includes(q) ||
        String(p.brand || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price_asc') {
      return [...list].sort(
        (a, b) => (a.discountPrice || a.price || 0) - (b.discountPrice || b.price || 0)
      );
    }
    if (sortBy === 'price_desc') {
      return [...list].sort(
        (a, b) => (b.discountPrice || b.price || 0) - (a.discountPrice || a.price || 0)
      );
    }
    if (sortBy === 'discount') {
      return [...list].sort(
        (a, b) => (b.discountPercent || 0) - (a.discountPercent || 0)
      );
    }
    return list;
  }, [products, categories, searchQuery, selectedCat, rxFilter, sortBy]);

  const getCartQty = (id) => {
    const found = cartItems.find((i) => String(i.id) === String(id));
    return found ? found.quantity : 0;
  };

  const cartTotalCount = getTotalCount();
  const cartTotalAmount = getTotal();
  const numCols = width >= 720 ? 3 : 2;
  const gap = 10;
  const horizontalPad = 14;
  const cardWidth = Math.floor(
    (width - horizontalPad * 2 - gap * (numCols - 1)) / numCols
  );

  return (
    <View style={styles.root}>
      <Header />

      {/* Top Store Search & Cart Strip */}
      <View style={styles.searchSurface}>
        <View style={styles.searchActionRow}>
          <View style={styles.searchBar}>
            <Search size={17} color={colors.forestPrimary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search medicines, salts, essentials..."
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {!!searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.cartBtn}
            onPress={() => router.push('/cart')}
          >
            <ShoppingBag size={16} color="#FFFFFF" />
            <Text style={styles.cartBtnText}>Cart</Text>
            {cartTotalCount > 0 && (
              <View style={styles.cartCountPill}>
                <Text style={styles.cartCountPillTxt}>{cartTotalCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPad },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {/* Hero Dispensary & Oshud Coins Bonus Banner */}
        <View style={styles.storeBannerCard}>
          <View style={styles.storeBannerGlow} />
          <View style={styles.storeBannerLeft}>
            <View style={styles.hubBadgeRow}>
              <View style={styles.liveDot} />
              <ShieldCheck size={13} color="#6EE7B7" />
              <Text style={styles.hubBadgeTxt} numberOfLines={1}>
                {primaryPharmacy ? primaryPharmacy.name : 'Verified Main Dispensary'}
              </Text>
            </View>
            <Text style={styles.storeBannerTitle}>100% Genuine Medicines</Text>
            <View style={styles.bonusPromoPill}>
              <Sparkles size={11} color="#FDE68A" />
              <Text style={styles.bonusPromoTxt}>
                Order &gt; ₹299 to earn +500 Oshud Coins (₹5)
              </Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.bannerRxBtn}
            onPress={() => router.push('/upload-prescription')}
          >
            <Upload size={14} color={colors.forestDark} />
            <Text style={styles.bannerRxBtnText}>Upload Rx</Text>
          </TouchableOpacity>
        </View>

        {/* Categories Row */}
        {categoryChips.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.catScroll}
            contentContainerStyle={styles.catContent}
          >
            {categoryChips.map((cat) => {
              const active = selectedCat === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  activeOpacity={0.8}
                  style={[styles.catChip, active && styles.catChipActive]}
                  onPress={() => setSelectedCat(cat)}
                >
                  <Text style={[styles.catText, active && styles.catTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Rx/OTC Switcher + Sort Pills */}
        <View style={styles.filterToolbar}>
          <View style={styles.rxFilterGroup}>
            {[
              { key: 'ALL', label: 'All' },
              { key: 'OTC', label: 'OTC' },
              { key: 'RX', label: 'Rx' },
            ].map((item) => {
              const active = rxFilter === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  activeOpacity={0.85}
                  style={[styles.miniPill, active && styles.miniPillActive]}
                  onPress={() => setRxFilter(item.key)}
                >
                  <Text
                    style={[
                      styles.miniPillText,
                      active && styles.miniPillTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sortRow}
          >
            {SORT_OPTIONS.map((opt) => {
              const active = sortBy === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  activeOpacity={0.85}
                  style={[styles.sortPill, active && styles.sortPillActive]}
                  onPress={() => setSortBy(opt.key)}
                >
                  <ArrowUpDown
                    size={11}
                    color={active ? '#FFFFFF' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.sortPillText,
                      active && styles.sortPillTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {errorMsg ? (
          <View style={styles.emptyCard}>
            <AlertCircle size={30} color="#DC2626" />
            <Text style={styles.emptyTitle}>Catalog Connection Notice</Text>
            <Text style={styles.emptySub}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.uploadEmptyBtn}
              onPress={() => loadShopData(false)}
            >
              <Text style={styles.uploadEmptyBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.centerNote}>Loading pharmacy storefront...</Text>
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Pill size={36} color={colors.forestPrimary} />
            <Text style={styles.emptyTitle}>No Medicines Found</Text>
            <Text style={styles.emptySub}>
              Try another keyword or upload your prescription so our pharmacist can fulfill your medicines directly.
            </Text>
            <TouchableOpacity
              style={styles.uploadEmptyBtn}
              onPress={() => router.push('/upload-prescription')}
            >
              <Text style={styles.uploadEmptyBtnText}>Upload Prescription</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.grid, { gap }]}>
            {filteredProducts.map((item) => {
              const qty = getCartQty(item.id);
              const selling = item.discountPrice || item.price || 0;
              const mrp = item.price || selling;
              return (
                <View
                  key={String(item.id)}
                  style={[styles.productCard, { width: cardWidth }]}
                >
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() =>
                      item.id &&
                      router.push(`/products/${item.productId || item.id}`)
                    }
                  >
                    <View style={styles.imgBox}>
                      {item.image ? (
                        <TopCropImage
                          source={{ uri: item.image }}
                          style={styles.prodImg}
                          resizeMode="contain"
                        />
                      ) : (
                        <View style={styles.prodImgFallback}>
                          <Pill size={30} color={colors.forestPrimary} />
                        </View>
                      )}
                      {item.discountPercent > 0 && (
                        <View style={styles.discBadge}>
                          <Text style={styles.discBadgeText}>
                            {item.discountPercent}% OFF
                          </Text>
                        </View>
                      )}
                      {item.prescriptionRequired && (
                        <View style={styles.rxTag}>
                          <Text style={styles.rxTagText}>Rx</Text>
                        </View>
                      )}
                    </View>

                    <Text style={styles.prodName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={styles.prodMeta} numberOfLines={1}>
                      {item.genericName || item.unit || item.category}
                    </Text>

                      {item.unit ? (
                        <View style={styles.unitRow}>
                          <Tag size={10} color={colors.forestPrimary} />
                          <Text style={styles.unitTxt} numberOfLines={1}>
                            {item.unit}
                          </Text>
                        </View>
                      ) : null}

                      {item.rating ? (
                        <View style={styles.ratingRow}>
                          <Star size={11} color="#D97706" fill="#D97706" />
                          <Text style={styles.ratingText}>{item.rating}</Text>
                        </View>
                      ) : null}
                  </TouchableOpacity>

                  <View style={styles.priceActionRow}>
                    <View style={{ flexShrink: 1 }}>
                      <Text style={styles.sellingPrice}>
                        {selling > 0 ? `₹${selling.toFixed(0)}` : 'MRP'}
                      </Text>
                      {mrp > selling && (
                        <Text style={styles.mrpPrice}>₹{mrp.toFixed(0)}</Text>
                      )}
                    </View>

                    {!item.inStock ? (
                      <View style={styles.outBadge}>
                        <Text style={styles.outStockText}>Out</Text>
                      </View>
                    ) : qty > 0 ? (
                      <View style={styles.qtyStepper}>
                        <TouchableOpacity
                          style={styles.qtyStepBtn}
                          onPress={() => updateQuantity(item.id, -1)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        >
                          <Minus size={13} color="#FFFFFF" />
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{qty}</Text>
                        <TouchableOpacity
                          style={styles.qtyStepBtn}
                          onPress={() => updateQuantity(item.id, 1)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        >
                          <Plus size={13} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        style={styles.addBtn}
                        onPress={() => addItem(item, 1)}
                      >
                        <Plus size={13} color="#FFFFFF" />
                        <Text style={styles.addBtnText}>Add</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Bottom Checkout Summary Bar */}
      {cartTotalCount > 0 && (
        <View style={styles.floatingCartWrap}>
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.floatingCartBar}
            onPress={() => router.push('/cart')}
          >
            <View>
              <Text style={styles.floatingCount}>
                {cartTotalCount} item{cartTotalCount > 1 ? 's' : ''} in cart
              </Text>
              <Text style={styles.floatingTotal}>
                ₹{Number(cartTotalAmount || 0).toFixed(2)}
              </Text>
            </View>
            <View style={styles.floatingCtaRow}>
              <Text style={styles.floatingCtaText}>View Cart</Text>
              <ChevronRight size={16} color={colors.forestDark} />
            </View>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surfaceBg,
  },
  searchSurface: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
  },
  searchActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F6FAF7',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: '#CFE3D7',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: colors.textMain,
  },
  cartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 2,
  },
  cartBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cartCountPill: {
    backgroundColor: '#FCD34D',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  cartCountPillTxt: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.forestDark,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: 96,
    gap: 12,
  },
  storeBannerCard: {
    overflow: 'hidden',
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: colors.forestDark,
    borderRadius: 20,
    padding: 15,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  storeBannerGlow: {
    position: 'absolute',
    right: -30,
    bottom: -40,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(110, 231, 183, 0.13)',
  },
  storeBannerLeft: {
    flex: 1,
    gap: 4,
  },
  hubBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  hubBadgeTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#A7F3D0',
    flexShrink: 1,
  },
  storeBannerTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  bonusPromoPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 2,
  },
  bonusPromoTxt: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FDE68A',
  },
  bannerRxBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#6EE7B7',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
  },
  bannerRxBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.forestDark,
  },
  catScroll: {
    marginVertical: 1,
  },
  catContent: {
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E6DC',
  },
  catChipActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  catText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  catTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  filterToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rxFilterGroup: {
    flexDirection: 'row',
    backgroundColor: '#E5EFE8',
    borderRadius: 11,
    padding: 3,
    gap: 2,
  },
  miniPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  miniPillActive: {
    backgroundColor: colors.forestPrimary,
  },
  miniPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  miniPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  sortRow: {
    gap: 6,
    paddingRight: 8,
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E6DC',
  },
  sortPillActive: {
    borderColor: colors.forestPrimary,
    backgroundColor: colors.forestPrimary,
  },
  sortPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  sortPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 10,
  },
  centerNote: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: '#DCE8E0',
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  emptySub: {
    fontSize: 12.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  uploadEmptyBtn: {
    marginTop: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
  },
  uploadEmptyBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  productCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 11,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    justifyContent: 'space-between',
    gap: 8,
    elevation: 2,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  imgBox: {
    height: 118,
    borderRadius: 13,
    backgroundColor: '#F3FAF5',
    borderWidth: 1,
    borderColor: '#E5F2EA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 8,
    position: 'relative',
  },
  prodImg: {
    width: '100%',
    height: '100%',
  },
  prodImgFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  discBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#059669',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  discBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  rxTag: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rxTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#B91C1C',
  },
  prodName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forestDark,
    lineHeight: 18,
    minHeight: 36,
  },
  prodMeta: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  unitTxt: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMain,
  },
  priceActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    gap: 6,
  },
  sellingPrice: {
    fontSize: 15.5,
    fontWeight: '900',
    color: colors.forestDark,
  },
  mrpPrice: {
    fontSize: 11,
    color: colors.textSecondary,
    textDecorationLine: 'line-through',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
  },
  qtyStepBtn: {
    padding: 2,
  },
  qtyText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  outBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
  },
  outStockText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B91C1C',
  },
  floatingCartWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
  },
  floatingCartBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.forestDark,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 6,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
  },
  floatingCount: {
    fontSize: 11,
    color: '#A7F3D0',
    fontWeight: '700',
  },
  floatingTotal: {
    fontSize: 17,
    color: '#FFFFFF',
    fontWeight: '900',
  },
  floatingCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#6EE7B7',
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 12,
  },
  floatingCtaText: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.forestDark,
  },
});
