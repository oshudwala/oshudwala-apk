import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  Search,
  Plus,
  Minus,
  Check,
  ShoppingBag,
  Filter,
  FileText,
  ArrowRight,
  X,
  Star,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import Header from '../../src/components/common/Header';
import { productService } from '../../src/services/api/productService';
import { categoryService } from '../../src/services/api/categoryService';
import useCartStore from '../../src/store/useCartStore';

const PRESCRIPTION_FILTERS = [
  { id: 'all', label: 'All Products' },
  { id: 'rx', label: 'Prescription (Rx)' },
  { id: 'otc', label: 'Over The Counter (OTC)' },
];

const SORT_OPTIONS = [
  { id: 'featured', label: 'Featured' },
  { id: 'price-low', label: 'Price: Low to High' },
  { id: 'price-high', label: 'Price: High to Low' },
  { id: 'rating', label: 'Top Rated' },
];

export default function ShopScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { addItem, updateQuantity, items: cartItems, getTotalCount, getTotal } = useCartStore();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(params.categoryId || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [prescriptionFilter, setPrescriptionFilter] = useState('all');
  const [sortBy, setSortBy] = useState('featured');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    categoryService.getCategories().then((cats) => {
      setCategories([{ id: 'all', name: 'All Categories' }, ...cats]);
    });
  }, []);

  useEffect(() => {
    loadProducts();
  }, [selectedCategory, searchQuery, prescriptionFilter, sortBy]);

  const loadProducts = async () => {
    setIsLoading(true);
    try {
      let rxReq = null;
      if (prescriptionFilter === 'rx') rxReq = true;
      if (prescriptionFilter === 'otc') rxReq = false;

      const res = await productService.getProducts({
        category: selectedCategory === 'all' ? undefined : selectedCategory,
        search: searchQuery || undefined,
        prescriptionRequired: rxReq,
        sort: sortBy,
      });

      setProducts(res.products || []);
    } catch (e) {
      console.warn('Error loading shop products', e);
    } finally {
      setIsLoading(false);
    }
  };

  const getCartQuantity = (productId) => {
    const found = (cartItems || []).find((i) => i.id === productId);
    return found ? found.quantity : 0;
  };

  const cartTotalCount =
    typeof getTotalCount === 'function'
      ? getTotalCount()
      : (cartItems || []).reduce((acc, i) => acc + (i.quantity || 0), 0);

  const cartTotalAmount =
    typeof getTotal === 'function'
      ? getTotal()
      : (cartItems || []).reduce((acc, i) => acc + (i.discountPrice || i.price || 0) * (i.quantity || 1), 0);

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <Header />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Prescription Upload Hero Banner (Matching Web App) */}
        <View style={styles.prescriptionHero}>
          <View style={styles.heroTextCol}>
            <Text style={styles.heroBadge}>FAST PRESCRIPTION DISPENSING</Text>
            <Text style={styles.heroHeading}>Have a Doctor's Prescription?</Text>
            <Text style={styles.heroSub}>
              Upload your prescription and our registered pharmacists will dispense and deliver your medicines in 45 minutes.
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(patient)/prescriptions/upload')}
              style={styles.uploadCtaBtn}
            >
              <FileText size={14} color="#06432F" />
              <Text style={styles.uploadCtaText}>Upload Prescription</Text>
              <ArrowRight size={13} color="#06432F" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBarContainer}>
          <Search size={16} color="#94A3B8" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by brand, generic, or composition..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Rx vs OTC Filter Chips */}
        <View style={styles.rxFilterRow}>
          {PRESCRIPTION_FILTERS.map((f) => {
            const isActive = prescriptionFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => setPrescriptionFilter(f.id)}
                activeOpacity={0.7}
                style={[styles.rxChip, isActive && styles.rxChipActive]}
              >
                <Text style={[styles.rxChipText, isActive && styles.rxChipTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Category Selector Scrollbar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesScroll}
        >
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id || selectedCategory === cat.slug;
            return (
              <TouchableOpacity
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id || cat.slug)}
                activeOpacity={0.7}
                style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
              >
                <Text style={[styles.categoryText, isSelected && styles.categoryTextActive]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Sort Filter Row */}
        <View style={styles.sortBar}>
          <Text style={styles.productCountText}>
            Showing <Text style={styles.countBold}>{products.length}</Text> genuine medicines
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortChips}>
            {SORT_OPTIONS.map((opt) => {
              const isSortActive = sortBy === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => setSortBy(opt.id)}
                  style={[styles.sortChip, isSortActive && styles.sortChipActive]}
                >
                  <Text style={[styles.sortChipText, isSortActive && styles.sortChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Product Grid (2 Columns) */}
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.loadingText}>Fetching genuine medicine catalog...</Text>
          </View>
        ) : products.length === 0 ? (
          <View style={styles.emptyCard}>
            <ShoppingBag size={40} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No medicines found</Text>
            <Text style={styles.emptySub}>Try searching for another composition or browse all categories</Text>
          </View>
        ) : (
          <View style={styles.productGrid}>
            {products.map((item) => {
              const qty = getCartQuantity(item.id);
              return (
                <View key={item.id} style={styles.productCard}>
                  {/* Badges */}
                  <View style={styles.badgeRow}>
                    {item.prescriptionRequired ? (
                      <View style={styles.rxBadge}>
                        <Text style={styles.rxBadgeText}>Rx Required</Text>
                      </View>
                    ) : (
                      <View style={styles.otcBadge}>
                        <Text style={styles.otcBadgeText}>OTC</Text>
                      </View>
                    )}

                    {item.discountPercent ? (
                      <View style={styles.discountBadge}>
                        <Text style={styles.discountText}>{item.discountPercent}% OFF</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Product Image */}
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => router.push(`/(patient)/products/${item.id}`)}
                    style={styles.imageWrapper}
                  >
                    <Image source={{ uri: item.image }} style={styles.productImg} resizeMode="contain" />
                  </TouchableOpacity>

                  {/* Product Details */}
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => router.push(`/(patient)/products/${item.id}`)}
                  >
                    <Text style={styles.productBrand} numberOfLines={1}>{item.brand}</Text>
                    <Text style={styles.productName} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.genericText} numberOfLines={1}>{item.genericName}</Text>
                  </TouchableOpacity>

                  {/* Pricing Row */}
                  <View style={styles.priceRow}>
                    <View>
                      <Text style={styles.priceCurrent}>₹{item.discountPrice || item.price}</Text>
                      {item.discountPrice && item.discountPrice < item.price ? (
                        <Text style={styles.priceOriginal}>₹{item.price}</Text>
                      ) : null}
                    </View>

                    {/* Cart Action Button / Quantity Controller */}
                    {qty === 0 ? (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => addItem(item, 1)}
                        style={styles.addCartBtn}
                      >
                        <Plus size={14} color="#FFFFFF" />
                        <Text style={styles.addCartBtnText}>Add</Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.qtyController}>
                        <TouchableOpacity
                          onPress={() => updateQuantity(item.id, qty - 1)}
                          style={styles.qtyBtn}
                        >
                          <Minus size={12} color={colors.forestPrimary} />
                        </TouchableOpacity>
                        <Text style={styles.qtyVal}>{qty}</Text>
                        <TouchableOpacity
                          onPress={() => updateQuantity(item.id, qty + 1)}
                          style={styles.qtyBtn}
                        >
                          <Plus size={12} color={colors.forestPrimary} />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={{ height: cartTotalCount > 0 ? 80 : 30 }} />
      </ScrollView>

      {/* Floating Cart Bar (Matching Web App) */}
      {cartTotalCount > 0 && (
        <View style={styles.floatingCartBar}>
          <View style={styles.floatingCartLeft}>
            <View style={styles.floatingCartCount}>
              <Text style={styles.floatingCountText}>{cartTotalCount}</Text>
            </View>
            <View>
              <Text style={styles.floatingCartTitle}>Cart Total: ₹{cartTotalAmount}</Text>
              <Text style={styles.floatingCartSub}>Standard doorstep delivery</Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(patient)/cart')}
            style={styles.viewCartActionBtn}
          >
            <Text style={styles.viewCartActionText}>View Cart</Text>
            <ArrowRight size={15} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    backgroundColor: colors.surfaceBg,
    paddingBottom: 110,
  },
  prescriptionHero: {
    backgroundColor: '#06432F',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 22,
    padding: 18,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  heroTextCol: {},
  heroBadge: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#34D399',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  heroHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  heroSub: {
    fontSize: 11,
    color: '#A7F3D0',
    lineHeight: 15,
    marginBottom: 12,
  },
  uploadCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  uploadCtaText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#06432F',
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6EFE8',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textMain,
  },
  rxFilterRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    gap: 6,
    marginBottom: 10,
  },
  rxChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2EFE5',
  },
  rxChipActive: {
    backgroundColor: '#E7F4EB',
    borderColor: colors.forestPrimary,
  },
  rxChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  rxChipTextActive: {
    color: colors.forestPrimary,
    fontWeight: '800',
  },
  categoriesScroll: {
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  categoryPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2EFE5',
  },
  categoryPillActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  categoryTextActive: {
    color: '#FFFFFF',
  },
  sortBar: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  productCountText: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  countBold: {
    fontWeight: '800',
    color: colors.forestDeep,
  },
  sortChips: {
    gap: 6,
  },
  sortChip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E6EFE8',
  },
  sortChipActive: {
    backgroundColor: '#06432F',
    borderColor: '#06432F',
  },
  sortChipText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  sortChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDark,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    gap: 10,
  },
  productCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 4,
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  rxBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rxBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D97706',
  },
  otcBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  otcBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#065F46',
  },
  discountBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discountText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#DC2626',
  },
  imageWrapper: {
    width: '100%',
    height: 95,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  productImg: {
    width: '85%',
    height: '85%',
  },
  productBrand: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  productName: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestDark,
    lineHeight: 16,
    marginTop: 2,
  },
  genericText: {
    fontSize: 10.5,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F2',
  },
  priceCurrent: {
    fontSize: 14,
    fontWeight: '900',
    color: colors.forestPrimary,
  },
  priceOriginal: {
    fontSize: 10,
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  addCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  addCartBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  qtyController: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E7F4EB',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 2,
    gap: 5,
  },
  qtyBtn: {
    padding: 3,
  },
  qtyVal: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  floatingCartBar: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
    backgroundColor: '#06432F',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  floatingCartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  floatingCartCount: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#16875B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingCountText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  floatingCartTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  floatingCartSub: {
    color: '#A7F3D0',
    fontSize: 10,
  },
  viewCartActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  viewCartActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
});
