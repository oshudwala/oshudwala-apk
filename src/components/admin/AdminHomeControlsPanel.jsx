import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Image,
  Switch,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  Star,
  Trash2,
  Plus,
  Edit3,
  Power,
  Save,
  X,
  Image as ImageIcon,
  Layers,
  ChevronDown,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Ticket,
  Search,
  Stethoscope,
  Building2,
  Store,
  Check,
  Calendar,
  Package,
} from 'lucide-react-native';
import StatusBadge from '../workspace/StatusBadge';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

const HOME_TABS = [
  { key: 'banners', label: 'Banners' },
  { key: 'categories', label: 'Categories' },
  { key: 'catItems', label: 'Category Items' },
  { key: 'featured', label: 'Featured' },
  { key: 'coupons', label: 'Coupons' },
];

const LINK_PRESETS = [
  { label: 'Shop', value: '/shop' },
  { label: 'Rx Upload', value: '/?uploadPrescription=1' },
  { label: 'Appointments', value: '/appointments' },
  { label: 'Doctors', value: '/doctors' },
  { label: 'Clinics', value: '/clinics' },
];

const FALLBACK_ITEM_IMG =
  'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=350';

const normalizeFeaturedRanks = (items, ordersMap = null) => {
  const list = (items || []).map((it, idx) => {
    const rawOrder = ordersMap ? (ordersMap[it.id] ?? it.featuredOrder) : it.order;
    const parsed = Number(rawOrder);
    return {
      ...it,
      _sortSeed: it.isFeatured ? (parsed > 0 && parsed < 900 ? parsed : idx + 1) : 999 + idx,
    };
  });
  const featuredSorted = list
    .filter((it) => Boolean(it.isFeatured))
    .sort((a, b) => a._sortSeed - b._sortSeed)
    .map((it, i) => {
      const { _sortSeed, ...rest } = it;
      return { ...rest, order: i + 1 };
    });
  const rankMap = new Map(featuredSorted.map((it) => [it.id, it.order]));
  return list.map((it) => {
    const { _sortSeed, ...rest } = it;
    return {
      ...rest,
      order: rankMap.has(it.id) ? rankMap.get(it.id) : 999,
    };
  });
};

export default function AdminHomeControlsPanel() {
  const [subTab, setSubTab] = useState('banners');
  const [banners, setBanners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [catItemsMap, setCatItemsMap] = useState({});
  const [selectedCatId, setSelectedCatId] = useState('');
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);

  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  const [featuredType, setFeaturedType] = useState('doctors');
  const [featuredSearch, setFeaturedSearch] = useState('');
  const [featuredFilter, setFeaturedFilter] = useState('all'); // 'all' | 'featured'

  const [coupons, setCoupons] = useState([]);
  const [couponFilter, setCouponFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [couponSearch, setCouponSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState(''); // '' | 'banner' | 'category' | 'item'
  const [togglingBannerId, setTogglingBannerId] = useState(null);
  const [togglingCouponId, setTogglingCouponId] = useState(null);

  // ---- Banner Modal State ----
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [bannerForm, setBannerForm] = useState({
    heading: '',
    paragraph: '',
    imageUrl: '',
    couponCode: '',
    sortOrder: '0',
    placement: 'HOME_TOP',
    hasButton1: true,
    buttonText: 'Order Now',
    buttonLink: '/shop',
    hasButton2: false,
    secondaryButtonText: 'Upload Prescription',
    secondaryButtonLink: '/?uploadPrescription=1',
    isActive: true,
  });

  // ---- Category Modal State ----
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({
    name: '',
    slug: '',
    imageUrl: '',
    sortOrder: '0',
    isActive: true,
  });

  // ---- Category Item Modal State ----
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [targetCatDropOpen, setTargetCatDropOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({
    categoryId: '',
    name: '',
    genericName: '',
    brand: '',
    mrp: '100',
    sellingPrice: '85',
    image: '',
    isRxRequired: false,
    inStock: true,
  });

  // ---- Coupon Modal State ----
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'PERCENT',
    discountValue: '20',
    maxDiscountRupees: '50',
    minOrderRupees: '100',
    validFrom: new Date().toISOString().slice(0, 10),
    validTo: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    usageLimitPerUser: '1',
    usageLimitTotal: '',
    isActive: true,
  });

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [bn, cats, cItems, docs, pharms, cp, settings] = await Promise.all([
        adminWorkspaceApi.getPromotionsAdmin().catch(() => []),
        adminWorkspaceApi.getCategories().catch(() => []),
        adminWorkspaceApi.getCategoryItems().catch(() => ({})),
        adminWorkspaceApi.getDoctors().catch(() => []),
        adminWorkspaceApi.getPharmacies().catch(() => []),
        adminWorkspaceApi.getCoupons().catch(() => []),
        adminWorkspaceApi.getSettings().catch(() => []),
      ]);

      const settingsMap = new Map();
      (Array.isArray(settings) ? settings : []).forEach((s) =>
        settingsMap.set(s.key, s.value)
      );

      const docOrders = settingsMap.get('featured_doctors_order') || {};
      const clinOrders = settingsMap.get('featured_clinics_order') || {};
      const pharmOrders = settingsMap.get('featured_pharmacies_order') || {};

      setBanners(bn);
      setCategories(cats);
      if (cats.length && !selectedCatId) {
        setSelectedCatId(cats[0].id || cats[0].slug);
      }
      setCatItemsMap(cItems && typeof cItems === 'object' ? cItems : {});
      setDoctors(
        normalizeFeaturedRanks(
          docs.map((d) => ({
            ...d,
            name: d.fullName,
            image: d.imageUrl || d.user?.imageUrl || '',
            specialization: Array.isArray(d.specializations)
              ? d.specializations
                  .map((s) => s.specialization?.name || s.name)
                  .filter(Boolean)
                  .join(', ')
              : 'Specialist',
          })),
          docOrders
        )
      );
      setClinics(
        normalizeFeaturedRanks(
          pharms
            .filter((p) => p.hasClinicService)
            .map((c) => ({
              ...c,
              image: c.imageUrl || c.logoUrl || '',
            })),
          clinOrders
        )
      );
      setPharmacies(
        normalizeFeaturedRanks(
          pharms
            .filter((p) => p.hasMedicineService !== false)
            .map((p) => ({
              ...p,
              image: p.imageUrl || p.logoUrl || '',
            })),
          pharmOrders
        )
      );
      setCoupons(cp);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCatId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // Shared Image Picker + Upload helper
  const pickAndUploadImage = async (target, folder, nameHint, onUrlReady) => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Gallery access is needed to pick an image.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsEditing: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setUploadingField(target);
      const uploadedUrl = await adminWorkspaceApi.uploadImage(asset.uri, folder, nameHint);
      if (uploadedUrl) {
        onUrlReady(uploadedUrl);
      }
    } catch (err) {
      Alert.alert(
        'Upload Failed',
        err?.response?.data?.message || err?.message || 'Could not upload image'
      );
    } finally {
      setUploadingField('');
    }
  };

  // ================= 1. BANNERS ACTIONS =================
  const openBannerModal = (banner = null) => {
    setEditingBanner(banner);
    if (banner) {
      let btn1Text = banner.buttonText || '';
      let btn1Link = banner.buttonLink || '/shop';
      let btn2Text = banner.secondaryButtonText || '';
      let btn2Link = banner.secondaryButtonLink || '';
      if (!btn2Text && btn1Link.includes('||')) {
        const parts = btn1Link.split('||');
        btn1Link = parts[0] || '/shop';
        btn2Text = parts[1] || '';
        btn2Link = parts[2] || '';
      }
      setBannerForm({
        heading: banner.heading || '',
        paragraph: banner.paragraph || '',
        imageUrl: banner.imageUrl || '',
        couponCode: banner.couponCode || '',
        sortOrder: String(banner.sortOrder ?? 0),
        placement: banner.placement || 'HOME_TOP',
        hasButton1: Boolean(btn1Text),
        buttonText: btn1Text || 'Order Now',
        buttonLink: btn1Link || '/shop',
        hasButton2: Boolean(btn2Text),
        secondaryButtonText: btn2Text || 'Upload Prescription',
        secondaryButtonLink: btn2Link || '/?uploadPrescription=1',
        isActive: banner.isActive !== false,
      });
    } else {
      setBannerForm({
        heading: '',
        paragraph: '',
        imageUrl: '',
        couponCode: '',
        sortOrder: String(banners.length),
        placement: 'HOME_TOP',
        hasButton1: true,
        buttonText: 'Order Now',
        buttonLink: '/shop',
        hasButton2: false,
        secondaryButtonText: 'Upload Prescription',
        secondaryButtonLink: '/?uploadPrescription=1',
        isActive: true,
      });
    }
    setBannerModalOpen(true);
  };

  const handleSaveBanner = async () => {
    if (!bannerForm.heading.trim() || !bannerForm.imageUrl.trim()) {
      Alert.alert('Required', 'Banner headline and promotional image are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        heading: bannerForm.heading.trim(),
        paragraph: bannerForm.paragraph.trim() || null,
        imageUrl: bannerForm.imageUrl.trim(),
        couponCode: bannerForm.couponCode.trim()
          ? bannerForm.couponCode.trim().toUpperCase()
          : null,
        sortOrder: Math.max(0, parseInt(bannerForm.sortOrder, 10) || 0),
        placement: bannerForm.placement || 'HOME_TOP',
        buttonText:
          bannerForm.hasButton1 && bannerForm.buttonText.trim()
            ? bannerForm.buttonText.trim()
            : null,
        buttonLink:
          bannerForm.hasButton1 && bannerForm.buttonLink.trim()
            ? bannerForm.buttonLink.trim()
            : null,
        secondaryButtonText:
          bannerForm.hasButton2 && bannerForm.secondaryButtonText.trim()
            ? bannerForm.secondaryButtonText.trim()
            : null,
        secondaryButtonLink:
          bannerForm.hasButton2 && bannerForm.secondaryButtonLink.trim()
            ? bannerForm.secondaryButtonLink.trim()
            : null,
        isActive: Boolean(bannerForm.isActive),
      };
      if (editingBanner?.id) {
        await adminWorkspaceApi.updatePromotion(editingBanner.id, payload);
      } else {
        await adminWorkspaceApi.createPromotion(payload);
      }
      setBannerModalOpen(false);
      await loadData(true);
    } catch (err) {
      Alert.alert('Save Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBannerStatus = async (b) => {
    setTogglingBannerId(b.id);
    const nextActive = !b.isActive;
    try {
      await adminWorkspaceApi.updatePromotion(b.id, { isActive: nextActive });
      setBanners((prev) =>
        prev.map((it) => (it.id === b.id ? { ...it, isActive: nextActive } : it))
      );
    } catch (err) {
      Alert.alert('Status Failed', err?.response?.data?.message || err?.message);
    } finally {
      setTogglingBannerId(null);
    }
  };

  // ================= 2. CATEGORIES ACTIONS =================
  const openCategoryModal = (cat = null) => {
    setEditingCat(cat);
    if (cat) {
      setCatForm({
        name: cat.name || '',
        slug: cat.slug || '',
        imageUrl: cat.imageUrl || cat.image || '',
        sortOrder: String(cat.sortOrder ?? 0),
        isActive: cat.isActive !== false,
      });
    } else {
      setCatForm({
        name: '',
        slug: '',
        imageUrl: '',
        sortOrder: String(categories.length),
        isActive: true,
      });
    }
    setCatModalOpen(true);
  };

  const handleSaveCategory = async () => {
    if (!catForm.name.trim()) {
      Alert.alert('Required', 'Category name is required.');
      return;
    }
    setSaving(true);
    try {
      const slug =
        (
          catForm.slug.trim() ||
          catForm.name
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
        ).replace(/^-+|-+$/g, '') || `cat-${Date.now()}`;

      const payload = {
        name: catForm.name.trim(),
        ...(editingCat ? {} : { slug }),
        imageUrl: catForm.imageUrl.trim() || null,
        sortOrder: Math.max(0, parseInt(catForm.sortOrder, 10) || 0),
        isActive: Boolean(catForm.isActive),
      };
      if (editingCat?.id) {
        await adminWorkspaceApi.updateCategory(editingCat.id, payload);
      } else {
        await adminWorkspaceApi.createCategory(payload);
      }
      setCatModalOpen(false);
      await loadData(true);
    } catch (err) {
      Alert.alert('Save Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  // ================= 3. CATEGORY ITEMS ACTIONS =================
  const currentCatObj = useMemo(() => {
    return (
      categories.find((c) => c.id === selectedCatId || c.slug === selectedCatId) ||
      categories[0] ||
      null
    );
  }, [categories, selectedCatId]);

  const effectiveCatId = currentCatObj?.id || currentCatObj?.slug || selectedCatId;

  const selectedCatItems = useMemo(() => {
    if (!currentCatObj) return [];
    const byId = currentCatObj.id ? catItemsMap[currentCatObj.id] : null;
    const bySlug = currentCatObj.slug ? catItemsMap[currentCatObj.slug] : null;
    if (Array.isArray(byId)) return byId;
    if (Array.isArray(bySlug)) return bySlug;
    return [];
  }, [catItemsMap, currentCatObj]);

  const openItemModal = (item = null) => {
    setEditingItem(item);
    setTargetCatDropOpen(false);
    if (item) {
      setItemForm({
        categoryId: item.categoryId || effectiveCatId,
        name: item.name || '',
        genericName: item.genericName || '',
        brand: item.brand || '',
        mrp: String(item.mrp || item.sellingPrice || '100'),
        sellingPrice: String(item.sellingPrice || item.price || item.mrp || '85'),
        image: item.image || '',
        isRxRequired: Boolean(item.isRxRequired),
        inStock: item.inStock !== false,
      });
    } else {
      setItemForm({
        categoryId: effectiveCatId,
        name: '',
        genericName: '',
        brand: '',
        mrp: '100',
        sellingPrice: '85',
        image: FALLBACK_ITEM_IMG,
        isRxRequired: false,
        inStock: true,
      });
    }
    setItemModalOpen(true);
  };

  const handleSaveItem = async () => {
    const targetCat =
      categories.find(
        (c) => c.id === itemForm.categoryId || c.slug === itemForm.categoryId
      ) || currentCatObj;
    if (!targetCat || !itemForm.name.trim()) {
      Alert.alert('Required', 'Select a category and enter item name.');
      return;
    }
    setSaving(true);
    try {
      const targetKey = targetCat.id || targetCat.slug;
      const existingList =
        (targetCat.id && Array.isArray(catItemsMap[targetCat.id])
          ? catItemsMap[targetCat.id]
          : null) ||
        (targetCat.slug && Array.isArray(catItemsMap[targetCat.slug])
          ? catItemsMap[targetCat.slug]
          : null) ||
        [];

      const newObj = {
        id: editingItem?.id || `item-${Date.now()}`,
        categoryId: targetKey,
        name: itemForm.name.trim(),
        genericName: itemForm.genericName.trim(),
        brand: itemForm.brand.trim(),
        mrp: String(itemForm.mrp || '0'),
        sellingPrice: String(itemForm.sellingPrice || itemForm.mrp || '0'),
        price: Number(itemForm.sellingPrice || itemForm.mrp || 0),
        image: itemForm.image.trim() || FALLBACK_ITEM_IMG,
        isRxRequired: Boolean(itemForm.isRxRequired),
        inStock: Boolean(itemForm.inStock),
      };

      const updatedList = editingItem
        ? existingList.map((it) => (it.id === editingItem.id ? newObj : it))
        : [...existingList, newObj];

      const nextMap = { ...catItemsMap, [targetKey]: updatedList };
      if (targetCat.id) nextMap[targetCat.id] = updatedList;
      if (targetCat.slug) nextMap[targetCat.slug] = updatedList;

      await adminWorkspaceApi.saveCategoryItems(nextMap);
      setCatItemsMap(nextMap);
      setSelectedCatId(targetKey);
      setItemModalOpen(false);
    } catch (err) {
      Alert.alert('Save Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCatItem = async (itemId) => {
    if (!currentCatObj) return;
    const updatedList = selectedCatItems.filter((it) => it.id !== itemId);
    const nextMap = { ...catItemsMap, [effectiveCatId]: updatedList };
    if (currentCatObj.id) nextMap[currentCatObj.id] = updatedList;
    if (currentCatObj.slug) nextMap[currentCatObj.slug] = updatedList;
    try {
      await adminWorkspaceApi.saveCategoryItems(nextMap);
      setCatItemsMap(nextMap);
    } catch (err) {
      Alert.alert('Delete Failed', err?.response?.data?.message || err?.message);
    }
  };

  // ================= 4. FEATURED ACTIONS =================
  const currentFeaturedList =
    featuredType === 'doctors'
      ? doctors
      : featuredType === 'clinics'
      ? clinics
      : pharmacies;

  const setFeaturedListByType = (nextList) => {
    if (featuredType === 'doctors') setDoctors(nextList);
    else if (featuredType === 'clinics') setClinics(nextList);
    else setPharmacies(nextList);
  };

  const liveFeaturedSequence = useMemo(() => {
    return currentFeaturedList
      .filter((it) => Boolean(it.isFeatured))
      .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
  }, [currentFeaturedList]);

  const filteredFeaturedItems = useMemo(() => {
    const q = featuredSearch.trim().toLowerCase();
    return [...currentFeaturedList]
      .sort((a, b) => {
        if (a.isFeatured && !b.isFeatured) return -1;
        if (!a.isFeatured && b.isFeatured) return 1;
        return (Number(a.order) || 999) - (Number(b.order) || 999);
      })
      .filter((it) => {
        if (featuredFilter === 'featured' && !it.isFeatured) return false;
        if (!q) return true;
        return [it.name, it.specialization, it.city, it.licenseNumber]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
  }, [currentFeaturedList, featuredFilter, featuredSearch]);

  const handleToggleFeaturedItem = async (item) => {
    const nextFeatured = !item.isFeatured;
    const rawToggled = currentFeaturedList.map((it) =>
      it.id === item.id
        ? {
            ...it,
            isFeatured: nextFeatured,
            order: nextFeatured ? liveFeaturedSequence.length + 1 : 999,
          }
        : it
    );
    const normalized = normalizeFeaturedRanks(rawToggled);
    const updatedTarget = normalized.find((it) => it.id === item.id);
    setFeaturedListByType(normalized);
    try {
      if (featuredType === 'doctors') {
        await adminWorkspaceApi.toggleFeaturedDoctor(
          item.id,
          nextFeatured,
          Number(updatedTarget?.order || 1)
        );
      } else {
        await adminWorkspaceApi.toggleFeaturedClinic(
          item.id,
          nextFeatured,
          Number(updatedTarget?.order || 1)
        );
      }
      await adminWorkspaceApi.saveFeaturedOrdering(featuredType, normalized);
    } catch (err) {
      Alert.alert('Update Failed', err?.response?.data?.message || err?.message);
    }
  };

  const handleAdjustOrder = (id, direction) => {
    const sortedFeatured = [...liveFeaturedSequence];
    const idx = sortedFeatured.findIndex((x) => x.id === id);
    if (idx === -1) return;
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= sortedFeatured.length) return;

    const swapped = [...sortedFeatured];
    const temp = swapped[idx];
    swapped[idx] = swapped[swapIdx];
    swapped[swapIdx] = temp;

    const newRankMap = new Map(swapped.map((x, i) => [x.id, i + 1]));
    const updatedList = currentFeaturedList.map((x) => ({
      ...x,
      order: newRankMap.has(x.id) ? newRankMap.get(x.id) : 999,
    }));
    setFeaturedListByType(updatedList);
  };

  const handleSaveFeaturedOrders = async () => {
    setSaving(true);
    try {
      await adminWorkspaceApi.saveFeaturedOrdering(featuredType, currentFeaturedList);
      Alert.alert('Saved', `Featured ${featuredType} ordering updated on Patient Home.`);
    } catch (err) {
      Alert.alert('Save Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  // ================= 5. COUPONS ACTIONS =================
  const openCouponModal = (coupon = null) => {
    setEditingCoupon(coupon);
    if (coupon) {
      setCouponForm({
        code: coupon.code || '',
        description: coupon.description || '',
        discountType: coupon.discountType || 'PERCENT',
        discountValue:
          coupon.discountType === 'FLAT'
            ? String(Math.round(Number(coupon.discountValue || 0) / 100))
            : String(coupon.discountValue || 10),
        maxDiscountRupees: coupon.maxDiscountPaise
          ? String(Math.round(Number(coupon.maxDiscountPaise) / 100))
          : '',
        minOrderRupees: coupon.minOrderPaise
          ? String(Math.round(Number(coupon.minOrderPaise) / 100))
          : '0',
        validFrom: coupon.validFrom
          ? new Date(coupon.validFrom).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10),
        validTo: coupon.validTo
          ? new Date(coupon.validTo).toISOString().slice(0, 10)
          : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        usageLimitPerUser: String(coupon.usageLimitPerUser ?? 1),
        usageLimitTotal: coupon.usageLimitTotal ? String(coupon.usageLimitTotal) : '',
        isActive: coupon.isActive !== false,
      });
    } else {
      setCouponForm({
        code: '',
        description: '',
        discountType: 'PERCENT',
        discountValue: '20',
        maxDiscountRupees: '50',
        minOrderRupees: '100',
        validFrom: new Date().toISOString().slice(0, 10),
        validTo: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        usageLimitPerUser: '1',
        usageLimitTotal: '',
        isActive: true,
      });
    }
    setCouponModalOpen(true);
  };

  const handleSaveCoupon = async () => {
    const cleanCode = couponForm.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3) {
      Alert.alert('Invalid Code', 'Coupon code must be at least 3 alphanumeric characters.');
      return;
    }
    const discValNum = Number(couponForm.discountValue);
    if (!(discValNum >= 1)) {
      Alert.alert('Invalid Discount', 'Discount value must be at least 1.');
      return;
    }
    const fromDt = new Date(`${couponForm.validFrom.trim()}T00:00:00Z`);
    const toDt = new Date(`${couponForm.validTo.trim()}T23:59:59Z`);
    if (Number.isNaN(fromDt.getTime()) || Number.isNaN(toDt.getTime()) || fromDt >= toDt) {
      Alert.alert('Invalid Dates', 'Valid To date must be a valid YYYY-MM-DD after Valid From.');
      return;
    }

    setSaving(true);
    try {
      if (editingCoupon?.id) {
        await adminWorkspaceApi.updateCoupon(editingCoupon.id, {
          description: couponForm.description.trim() || null,
          maxDiscountPaise:
            couponForm.discountType === 'PERCENT' && couponForm.maxDiscountRupees.trim()
              ? Math.round(Number(couponForm.maxDiscountRupees) * 100)
              : null,
          minOrderPaise: Math.round((Number(couponForm.minOrderRupees) || 0) * 100),
          validTo: toDt.toISOString(),
          usageLimitTotal: couponForm.usageLimitTotal.trim()
            ? parseInt(couponForm.usageLimitTotal, 10)
            : null,
          usageLimitPerUser: parseInt(couponForm.usageLimitPerUser, 10) || 1,
          isActive: Boolean(couponForm.isActive),
        });
      } else {
        await adminWorkspaceApi.createCoupon({
          code: cleanCode,
          description: couponForm.description.trim() || null,
          discountType: couponForm.discountType,
          discountValue:
            couponForm.discountType === 'PERCENT'
              ? Math.min(100, Math.round(discValNum))
              : Math.round(discValNum * 100),
          maxDiscountPaise:
            couponForm.discountType === 'PERCENT' && couponForm.maxDiscountRupees.trim()
              ? Math.round(Number(couponForm.maxDiscountRupees) * 100)
              : null,
          minOrderPaise: Math.round((Number(couponForm.minOrderRupees) || 0) * 100),
          validFrom: fromDt.toISOString(),
          validTo: toDt.toISOString(),
          usageLimitTotal: couponForm.usageLimitTotal.trim()
            ? parseInt(couponForm.usageLimitTotal, 10)
            : null,
          usageLimitPerUser: parseInt(couponForm.usageLimitPerUser, 10) || 1,
          isActive: Boolean(couponForm.isActive),
        });
      }
      setCouponModalOpen(false);
      await loadData(true);
    } catch (err) {
      Alert.alert('Save Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCoupon = async (cp) => {
    setTogglingCouponId(cp.id);
    const next = !cp.isActive;
    try {
      await adminWorkspaceApi.toggleCouponStatus(cp.id, next);
      setCoupons((prev) =>
        prev.map((c) => (c.id === cp.id ? { ...c, isActive: next } : c))
      );
    } catch (err) {
      Alert.alert('Failed', err?.response?.data?.message || err?.message);
    } finally {
      setTogglingCouponId(null);
    }
  };

  const filteredCoupons = useMemo(() => {
    const now = new Date();
    const q = couponSearch.trim().toLowerCase();
    return coupons.filter((c) => {
      const expired = new Date(c.validTo) < now;
      if (couponFilter === 'active' && (!c.isActive || expired)) return false;
      if (couponFilter === 'inactive' && c.isActive && !expired) return false;
      if (!q) return true;
      return (
        String(c.code || '').toLowerCase().includes(q) ||
        String(c.description || '').toLowerCase().includes(q)
      );
    });
  }, [coupons, couponFilter, couponSearch]);

  return (
    <View style={styles.root}>
      {/* Sub-Tabs Strip */}
      <View style={styles.subBarWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subBar}>
          {HOME_TABS.map((t) => {
            const active = subTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setSubTab(t.key)}
                style={[styles.subBtn, active && styles.subBtnActive]}
              >
                <Text style={[styles.subTxt, active && { color: '#ffffff' }]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            colors={['#064e3b']}
          />
        }
      >
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#064e3b" />
          </View>
        ) : subTab === 'banners' ? (
          <>
            <View style={styles.secHeadRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.secTitle}>Promotional Hero Banners</Text>
                <Text style={styles.secSub}>Slides displayed on Patient Home carousel</Text>
              </View>
              <TouchableOpacity onPress={() => openBannerModal(null)} style={styles.addActionBtn}>
                <Plus size={15} color="#ffffff" />
                <Text style={styles.addActionTxt}>Add Banner</Text>
              </TouchableOpacity>
            </View>

            {banners.length === 0 ? (
              <View style={styles.emptyBox}>
                <ImageIcon size={28} color="#94a3b8" />
                <Text style={styles.emptyTitle}>No Promotional Banners Yet</Text>
                <Text style={styles.emptySub}>Tap "Add Banner" above to publish your first carousel slide.</Text>
              </View>
            ) : (
              banners.map((b) => {
                const isToggling = togglingBannerId === b.id;
                return (
                  <View key={b.id} style={styles.card}>
                    {b.imageUrl ? (
                      <Image source={{ uri: b.imageUrl }} style={styles.bannerPreview} resizeMode="cover" />
                    ) : null}
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{b.heading || 'Banner'}</Text>
                        <Text style={styles.sub} numberOfLines={2}>
                          {b.paragraph || b.placement}
                        </Text>
                      </View>
                      <StatusBadge status={b.isActive ? 'ACTIVE' : 'PAUSED'} />
                    </View>

                    {(b.couponCode || b.buttonText) ? (
                      <View style={styles.metaChipRow}>
                        {b.couponCode ? (
                          <View style={styles.metaChipAmber}>
                            <Text style={styles.metaChipAmberTxt}>CODE: {b.couponCode}</Text>
                          </View>
                        ) : null}
                        {b.buttonText ? (
                          <View style={styles.metaChipGreen}>
                            <Text style={styles.metaChipGreenTxt}>{b.buttonText}</Text>
                          </View>
                        ) : null}
                        <View style={styles.metaChipSlate}>
                          <Text style={styles.metaChipSlateTxt}>Order #{b.sortOrder ?? 0}</Text>
                        </View>
                      </View>
                    ) : null}

                    <View style={styles.rowGap}>
                      <TouchableOpacity
                        onPress={() => openBannerModal(b)}
                        style={styles.pillBtn}
                      >
                        <Edit3 size={13} color="#064e3b" />
                        <Text style={styles.pillTxt}>Edit</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        disabled={isToggling}
                        onPress={() => handleToggleBannerStatus(b)}
                        style={styles.pillBtn}
                      >
                        {isToggling ? (
                          <ActivityIndicator size="small" color="#064e3b" />
                        ) : (
                          <>
                            <Power size={13} color="#064e3b" />
                            <Text style={styles.pillTxt}>
                              {b.isActive ? 'Pause' : 'Enable'}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Delete Banner', `Delete "${b.heading}"?`, [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: () =>
                                adminWorkspaceApi
                                  .deletePromotion(b.id)
                                  .then(() => loadData(true)),
                            },
                          ])
                        }
                        style={styles.dangerIconBtn}
                      >
                        <Trash2 size={14} color="#be123c" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        ) : subTab === 'categories' ? (
          <>
            <View style={styles.secHeadRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.secTitle}>Homepage Categories</Text>
                <Text style={styles.secSub}>Manage visual categories with icons & slugs</Text>
              </View>
              <TouchableOpacity onPress={() => openCategoryModal(null)} style={styles.addActionBtn}>
                <Plus size={15} color="#ffffff" />
                <Text style={styles.addActionTxt}>Add Category</Text>
              </TouchableOpacity>
            </View>

            {categories.length === 0 ? (
              <View style={styles.emptyBox}>
                <Layers size={28} color="#94a3b8" />
                <Text style={styles.emptyTitle}>No Categories Created Yet</Text>
                <Text style={styles.emptySub}>Tap "Add Category" to create medicine & care categories.</Text>
              </View>
            ) : (
              categories.map((c) => {
                const imgUri = c.imageUrl || c.image || '';
                return (
                  <View key={c.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={styles.catLeftRow}>
                        <View style={styles.catThumbWrap}>
                          {imgUri ? (
                            <Image source={{ uri: imgUri }} style={styles.catThumbImg} resizeMode="cover" />
                          ) : (
                            <Layers size={20} color="#064e3b" />
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemTitle}>{c.name}</Text>
                          <Text style={styles.sub}>{c.slug}</Text>
                          <View style={[styles.metaChipGreen, { alignSelf: 'flex-start', marginTop: 4 }]}>
                            <Text style={styles.metaChipGreenTxt}>
                              {c.isActive !== false ? 'Active on Home' : 'Hidden'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View style={styles.rowGap}>
                      <TouchableOpacity onPress={() => openCategoryModal(c)} style={styles.pillBtn}>
                        <Edit3 size={13} color="#064e3b" />
                        <Text style={styles.pillTxt}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Delete Category', `Remove "${c.name}"?`, [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: () =>
                                adminWorkspaceApi.deleteCategory(c.id).then(() => loadData(true)),
                            },
                          ])
                        }
                        style={styles.dangerIconBtn}
                      >
                        <Trash2 size={14} color="#be123c" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        ) : subTab === 'catItems' ? (
          <>
            {categories.length === 0 ? (
              <View style={styles.emptyBox}>
                <Package size={28} color="#94a3b8" />
                <Text style={styles.emptyTitle}>No Categories Available</Text>
                <Text style={styles.emptySub}>Create a category in Categories tab before adding items.</Text>
              </View>
            ) : (
              <>
                {/* Category Filter Dropdown & Add Button Bar */}
                <View style={styles.catFilterCard}>
                  <Text style={styles.fieldLbl}>Filter by Parent Category</Text>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setCatDropdownOpen(true)}
                    style={styles.dropdownTrigger}
                  >
                    <View style={styles.catLeftRow}>
                      <View style={styles.smallThumbWrap}>
                        {currentCatObj?.imageUrl || currentCatObj?.image ? (
                          <Image
                            source={{ uri: currentCatObj.imageUrl || currentCatObj.image }}
                            style={styles.catThumbImg}
                          />
                        ) : (
                          <Layers size={15} color="#064e3b" />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.dropdownTitle}>
                          {currentCatObj?.name || 'Select Category'}
                        </Text>
                        <Text style={styles.sub}>
                          {selectedCatItems.length} item(s) listed
                        </Text>
                      </View>
                      <ChevronDown size={18} color="#064e3b" />
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => openItemModal(null)}
                    style={styles.addFullBtn}
                  >
                    <Plus size={15} color="#ffffff" />
                    <Text style={styles.addActionTxt}>
                      Add Item to "{currentCatObj?.name || 'Category'}"
                    </Text>
                  </TouchableOpacity>
                </View>

                {selectedCatItems.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Package size={28} color="#94a3b8" />
                    <Text style={styles.emptyTitle}>No Items in This Category</Text>
                    <Text style={styles.emptySub}>
                      Tap "Add Item" above to add medicine tiles with image & price.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.itemGrid}>
                    {selectedCatItems.map((it) => (
                      <View key={it.id} style={styles.itemGridCard}>
                        <View style={styles.itemImgBox}>
                          <Image
                            source={{ uri: it.image || FALLBACK_ITEM_IMG }}
                            style={styles.itemGridImg}
                            resizeMode="contain"
                          />
                        </View>
                        <Text style={styles.itemGridName} numberOfLines={1}>
                          {it.name}
                        </Text>
                        {it.genericName ? (
                          <Text style={styles.itemGridGeneric} numberOfLines={1}>
                            {it.genericName}
                          </Text>
                        ) : null}
                        <View style={styles.priceRow}>
                          <Text style={styles.sellingTxt}>
                            ₹{it.sellingPrice || it.price || it.mrp || 0}
                          </Text>
                          {it.mrp &&
                            Number(it.mrp) > Number(it.sellingPrice || it.price || 0) && (
                              <Text style={styles.mrpStrike}>₹{it.mrp}</Text>
                            )}
                        </View>
                        <View style={styles.itemCardFooter}>
                          <View
                            style={[
                              styles.rxBadge,
                              {
                                backgroundColor: it.isRxRequired ? '#f3e8ff' : '#ecfdf5',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.rxBadgeTxt,
                                { color: it.isRxRequired ? '#7e22ce' : '#047857' },
                              ]}
                            >
                              {it.isRxRequired ? 'Rx' : 'OTC'}
                            </Text>
                          </View>
                          <View style={styles.iconActions}>
                            <TouchableOpacity
                              onPress={() => openItemModal(it)}
                              style={styles.miniIconBtn}
                            >
                              <Edit3 size={13} color="#064e3b" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleDeleteCatItem(it.id)}
                              style={styles.miniDangerBtn}
                            >
                              <Trash2 size={13} color="#be123c" />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </>
        ) : subTab === 'featured' ? (
          <>
            {/* Featured Type Switcher */}
            <View style={styles.featuredTabRow}>
              {[
                { key: 'doctors', label: `Doctors (${doctors.filter((d) => d.isFeatured).length})`, icon: Stethoscope },
                { key: 'clinics', label: `Clinics (${clinics.filter((c) => c.isFeatured).length})`, icon: Building2 },
                { key: 'pharmacies', label: `Pharmacies (${pharmacies.filter((p) => p.isFeatured).length})`, icon: Store },
              ].map((ft) => {
                const active = featuredType === ft.key;
                const Icon = ft.icon;
                return (
                  <TouchableOpacity
                    key={ft.key}
                    onPress={() => {
                      setFeaturedType(ft.key);
                      setFeaturedSearch('');
                    }}
                    style={[styles.featuredTypeBtn, active && styles.featuredTypeBtnActive]}
                  >
                    <Icon size={13} color={active ? '#064e3b' : '#64748b'} />
                    <Text style={[styles.featuredTypeTxt, active && { color: '#064e3b' }]} numberOfLines={1}>
                      {ft.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Live Home Page Carousel Order Ribbon (Matching Web) */}
            <View style={styles.carouselRibbon}>
              <View style={styles.rowBetween}>
                <View style={styles.ribbonTitleRow}>
                  <Sparkles size={14} color="#d97706" />
                  <Text style={styles.ribbonTitle}>
                    LIVE CAROUSEL SEQUENCE ({liveFeaturedSequence.length})
                  </Text>
                </View>
                <TouchableOpacity
                  disabled={saving}
                  onPress={handleSaveFeaturedOrders}
                  style={styles.saveSeqBtn}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <>
                      <Save size={12} color="#ffffff" />
                      <Text style={styles.saveSeqTxt}>Save Order</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {liveFeaturedSequence.length === 0 ? (
                <Text style={styles.ribbonEmpty}>
                  No {featuredType} featured yet. Tap "+ Feature" below to showcase profiles on Home.
                </Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.seqScroll}>
                  {liveFeaturedSequence.map((item, idx) => (
                    <View key={item.id} style={styles.seqRowWrap}>
                      <View style={styles.seqChip}>
                        <View style={styles.seqNumCircle}>
                          <Text style={styles.seqNumTxt}>{idx + 1}</Text>
                        </View>
                        <View style={{ maxWidth: 110 }}>
                          <Text style={styles.seqName} numberOfLines={1}>
                            {featuredType === 'doctors' ? `Dr. ${item.name}` : item.name}
                          </Text>
                          <Text style={styles.seqRank}>Rank #{item.order}</Text>
                        </View>
                      </View>
                      {idx < liveFeaturedSequence.length - 1 && (
                        <ChevronRight size={14} color="#94a3b8" />
                      )}
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Search & Featured Filter */}
            <View style={styles.rowGap}>
              <View style={[styles.searchBox, { flex: 1 }]}>
                <Search size={14} color="#64748b" />
                <TextInput
                  value={featuredSearch}
                  onChangeText={setFeaturedSearch}
                  placeholder={`Search ${featuredType}...`}
                  placeholderTextColor="#94a3b8"
                  style={styles.searchInput}
                />
              </View>
              <TouchableOpacity
                onPress={() => setFeaturedFilter(featuredFilter === 'all' ? 'featured' : 'all')}
                style={[
                  styles.filterPillBtn,
                  featuredFilter === 'featured' && { backgroundColor: '#fef3c7', borderColor: '#f59e0b' },
                ]}
              >
                <Star size={13} color={featuredFilter === 'featured' ? '#b45309' : '#64748b'} />
                <Text style={[styles.filterPillTxt, featuredFilter === 'featured' && { color: '#b45309' }]}>
                  {featuredFilter === 'featured' ? 'Featured' : 'All'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Enhanced Featured Spotlight Cards */}
            {filteredFeaturedItems.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.featCard,
                  item.isFeatured && styles.featCardHighlighted,
                ]}
              >
                <View style={styles.featLeft}>
                  <View style={styles.featAvatar}>
                    {item.image ? (
                      <Image source={{ uri: item.image }} style={styles.catThumbImg} />
                    ) : featuredType === 'doctors' ? (
                      <Stethoscope size={18} color="#064e3b" />
                    ) : (
                      <Building2 size={18} color="#064e3b" />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {featuredType === 'doctors' ? `Dr. ${item.name}` : item.name}
                    </Text>
                    <Text style={styles.sub} numberOfLines={1}>
                      {featuredType === 'doctors'
                        ? item.specialization || item.qualifications
                        : item.city || item.line1 || 'Partner Facility'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleToggleFeaturedItem(item)}
                    style={[
                      styles.featToggleBtn,
                      item.isFeatured ? styles.featToggleOn : styles.featToggleOff,
                    ]}
                  >
                    <Sparkles
                      size={13}
                      color={item.isFeatured ? '#b45309' : '#475569'}
                    />
                    <Text
                      style={[
                        styles.featToggleTxt,
                        item.isFeatured ? { color: '#92400e' } : { color: '#475569' },
                      ]}
                    >
                      {item.isFeatured ? 'Featured' : '+ Feature'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {item.isFeatured && (
                  <View style={styles.orderControlsBar}>
                    <Text style={styles.orderLbl}>Display Position:</Text>
                    <View style={styles.stepperGroup}>
                      <TouchableOpacity
                        disabled={item.order <= 1}
                        onPress={() => handleAdjustOrder(item.id, -1)}
                        style={[styles.stepBtn, item.order <= 1 && { opacity: 0.35 }]}
                      >
                        <ArrowUp size={13} color="#064e3b" />
                      </TouchableOpacity>
                      <View style={styles.rankBadge}>
                        <Text style={styles.rankBadgeTxt}>#{item.order || 1}</Text>
                      </View>
                      <TouchableOpacity
                        disabled={item.order >= liveFeaturedSequence.length}
                        onPress={() => handleAdjustOrder(item.id, 1)}
                        style={[
                          styles.stepBtn,
                          item.order >= liveFeaturedSequence.length && { opacity: 0.35 },
                        ]}
                      >
                        <ArrowDown size={13} color="#064e3b" />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            ))}
          </>
        ) : (
          <>
            {/* 5. COUPONS & PROMO CODES */}
            <View style={styles.secHeadRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.secTitle}>Promotional Coupons</Text>
                <Text style={styles.secSub}>Discount codes redeemable at patient checkout</Text>
              </View>
              <TouchableOpacity onPress={() => openCouponModal(null)} style={styles.addActionBtn}>
                <Plus size={15} color="#ffffff" />
                <Text style={styles.addActionTxt}>Create Coupon</Text>
              </TouchableOpacity>
            </View>

            {/* Filter & Search Bar */}
            <View style={styles.card}>
              <View style={styles.searchBox}>
                <Search size={14} color="#64748b" />
                <TextInput
                  value={couponSearch}
                  onChangeText={setCouponSearch}
                  placeholder="Search coupon code or description..."
                  placeholderTextColor="#94a3b8"
                  style={styles.searchInput}
                />
              </View>
              <View style={styles.rowGap}>
                {[
                  { key: 'all', label: `All (${coupons.length})` },
                  { key: 'active', label: 'Active' },
                  { key: 'inactive', label: 'Inactive / Expired' },
                ].map((f) => (
                  <TouchableOpacity
                    key={f.key}
                    onPress={() => setCouponFilter(f.key)}
                    style={[
                      styles.fChip,
                      couponFilter === f.key && { backgroundColor: '#064e3b' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.fChipTxt,
                        couponFilter === f.key && { color: '#ffffff' },
                      ]}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {filteredCoupons.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ticket size={28} color="#94a3b8" />
                <Text style={styles.emptyTitle}>No Coupons Found</Text>
                <Text style={styles.emptySub}>
                  Tap "Create Coupon" above to launch a discount promo code.
                </Text>
              </View>
            ) : (
              filteredCoupons.map((cp) => {
                const now = new Date();
                const isExpired = cp.validTo && new Date(cp.validTo) < now;
                const isUpcoming = cp.validFrom && new Date(cp.validFrom) > now;
                const badgeText = !cp.isActive
                  ? 'DEACTIVE'
                  : isExpired
                  ? 'EXPIRED'
                  : isUpcoming
                  ? 'SCHEDULED'
                  : 'ACTIVE';
                const isToggling = togglingCouponId === cp.id;

                return (
                  <View key={cp.id} style={styles.couponTicketCard}>
                    <View style={styles.rowBetween}>
                      <View style={styles.codePill}>
                        <Ticket size={14} color="#064e3b" />
                        <Text style={styles.codePillTxt}>{cp.code}</Text>
                      </View>
                      <StatusBadge status={badgeText} />
                    </View>

                    <View style={styles.discountBanner}>
                      <View>
                        <Text style={styles.discBannerLbl}>DISCOUNT OFFER</Text>
                        <Text style={styles.discBannerVal}>
                          {cp.discountType === 'PERCENT'
                            ? `${cp.discountValue}% OFF`
                            : `₹${Math.round(Number(cp.discountValue || 0) / 100)} FLAT OFF`}
                        </Text>
                      </View>
                      {cp.maxDiscountPaise ? (
                        <View style={styles.capBadge}>
                          <Text style={styles.capBadgeTxt}>
                            Up to ₹{Math.round(Number(cp.maxDiscountPaise) / 100)}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {cp.description ? (
                      <Text style={styles.couponDesc}>{cp.description}</Text>
                    ) : null}

                    <View style={styles.couponMetaGrid}>
                      <Text style={styles.couponMetaTxt}>
                        Min Order: ₹{Math.round(Number(cp.minOrderPaise || 0) / 100)}
                      </Text>
                      <Text style={styles.couponMetaTxt}>
                        Per User: {cp.usageLimitPerUser ?? 1}x
                        {cp.usageLimitTotal ? ` • Max ${cp.usageLimitTotal}` : ' • Unlimited'}
                      </Text>
                    </View>

                    {cp.validFrom && cp.validTo ? (
                      <View style={styles.validDateRow}>
                        <Calendar size={12} color="#64748b" />
                        <Text style={styles.couponMetaTxt}>
                          {String(cp.validFrom).slice(0, 10)} → {String(cp.validTo).slice(0, 10)}
                        </Text>
                      </View>
                    ) : null}

                    <View style={styles.rowGap}>
                      <TouchableOpacity
                        onPress={() => openCouponModal(cp)}
                        style={styles.pillBtn}
                      >
                        <Edit3 size={13} color="#064e3b" />
                        <Text style={styles.pillTxt}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={isToggling}
                        onPress={() => handleToggleCoupon(cp)}
                        style={styles.pillBtn}
                      >
                        {isToggling ? (
                          <ActivityIndicator size="small" color="#064e3b" />
                        ) : (
                          <>
                            <Power size={13} color="#064e3b" />
                            <Text style={styles.pillTxt}>
                              {cp.isActive ? 'Deactive' : 'Activate'}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      {/* ================= MODAL 1: ADD / EDIT BANNER ================= */}
      <Modal
        visible={bannerModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setBannerModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                {editingBanner ? 'Edit Promotion Banner' : 'Add Promotional Banner'}
              </Text>
              <TouchableOpacity onPress={() => setBannerModalOpen(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLbl}>Banner Promotional Image *</Text>
              {bannerForm.imageUrl ? (
                <Image
                  source={{ uri: bannerForm.imageUrl }}
                  style={styles.modalBannerPreview}
                  resizeMode="cover"
                />
              ) : null}
              <TouchableOpacity
                onPress={() =>
                  pickAndUploadImage(
                    'banner',
                    'promotions',
                    bannerForm.heading || 'banner',
                    (url) => setBannerForm((f) => ({ ...f, imageUrl: url }))
                  )
                }
                style={styles.pickImgBtn}
              >
                {uploadingField === 'banner' ? (
                  <ActivityIndicator size="small" color="#064e3b" />
                ) : (
                  <>
                    <ImageIcon size={15} color="#064e3b" />
                    <Text style={styles.pickImgTxt}>
                      {bannerForm.imageUrl ? 'Change Banner Image from Gallery' : 'Select Banner Image from Gallery'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
              <TextInput
                value={bannerForm.imageUrl}
                onChangeText={(v) => setBannerForm((f) => ({ ...f, imageUrl: v }))}
                placeholder="Or paste Banner Image URL (https://...)"
                autoCapitalize="none"
                style={styles.input}
              />

              <Text style={styles.fieldLbl}>Main Heading (Headline) *</Text>
              <TextInput
                value={bannerForm.heading}
                onChangeText={(v) => setBannerForm((f) => ({ ...f, heading: v }))}
                placeholder="e.g. Quality Medicines Delivered in 45 Mins."
                style={styles.input}
              />

              <Text style={styles.fieldLbl}>Paragraph / Description</Text>
              <TextInput
                value={bannerForm.paragraph}
                onChangeText={(v) => setBannerForm((f) => ({ ...f, paragraph: v }))}
                placeholder="e.g. Sourced strictly from licensed pharmacies near you."
                multiline
                style={[styles.input, { height: 64 }]}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Coupon Code (Optional)</Text>
                  <TextInput
                    value={bannerForm.couponCode}
                    onChangeText={(v) =>
                      setBannerForm((f) => ({ ...f, couponCode: v.toUpperCase() }))
                    }
                    placeholder="e.g. OSHUD20"
                    autoCapitalize="characters"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 0.6 }}>
                  <Text style={styles.fieldLbl}>Sort Order</Text>
                  <TextInput
                    value={bannerForm.sortOrder}
                    onChangeText={(v) => setBannerForm((f) => ({ ...f, sortOrder: v }))}
                    keyboardType="numeric"
                    placeholder="0"
                    style={styles.input}
                  />
                </View>
              </View>

              {/* Button 1 Config */}
              <View style={styles.btnConfigCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.btnConfigTitle}>Primary Action Button (Button 1)</Text>
                  <Switch
                    value={bannerForm.hasButton1}
                    onValueChange={(v) => setBannerForm((f) => ({ ...f, hasButton1: v }))}
                    trackColor={{ true: '#064e3b', false: '#cbd5e1' }}
                  />
                </View>
                {bannerForm.hasButton1 && (
                  <>
                    <Text style={styles.fieldLbl}>Button Text</Text>
                    <TextInput
                      value={bannerForm.buttonText}
                      onChangeText={(v) => setBannerForm((f) => ({ ...f, buttonText: v }))}
                      placeholder="Order Now"
                      style={styles.input}
                    />
                    <Text style={styles.fieldLbl}>Redirect Destination</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickerRow}>
                      {LINK_PRESETS.map((lp) => {
                        const active = bannerForm.buttonLink === lp.value;
                        return (
                          <TouchableOpacity
                            key={lp.value}
                            onPress={() => setBannerForm((f) => ({ ...f, buttonLink: lp.value }))}
                            style={[styles.pickerChip, active && styles.pickerChipActive]}
                          >
                            <Text style={[styles.pickerTxt, active && { color: '#ffffff' }]}>
                              {lp.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </>
                )}
              </View>

              {/* Button 2 Config */}
              <View style={styles.btnConfigCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.btnConfigTitle}>Secondary Button (Button 2)</Text>
                  <Switch
                    value={bannerForm.hasButton2}
                    onValueChange={(v) => setBannerForm((f) => ({ ...f, hasButton2: v }))}
                    trackColor={{ true: '#064e3b', false: '#cbd5e1' }}
                  />
                </View>
                {bannerForm.hasButton2 && (
                  <>
                    <Text style={styles.fieldLbl}>Button 2 Text</Text>
                    <TextInput
                      value={bannerForm.secondaryButtonText}
                      onChangeText={(v) =>
                        setBannerForm((f) => ({ ...f, secondaryButtonText: v }))
                      }
                      placeholder="Upload Prescription"
                      style={styles.input}
                    />
                    <Text style={styles.fieldLbl}>Button 2 Redirect Destination</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickerRow}>
                      {LINK_PRESETS.map((lp) => {
                        const active = bannerForm.secondaryButtonLink === lp.value;
                        return (
                          <TouchableOpacity
                            key={lp.value}
                            onPress={() =>
                              setBannerForm((f) => ({ ...f, secondaryButtonLink: lp.value }))
                            }
                            style={[styles.pickerChip, active && styles.pickerChipActive]}
                          >
                            <Text style={[styles.pickerTxt, active && { color: '#ffffff' }]}>
                              {lp.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </>
                )}
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.fieldLbl}>Active on Patient Home</Text>
                <Switch
                  value={bannerForm.isActive}
                  onValueChange={(v) => setBannerForm((f) => ({ ...f, isActive: v }))}
                  trackColor={{ true: '#064e3b', false: '#cbd5e1' }}
                />
              </View>
            </ScrollView>

            <TouchableOpacity
              disabled={saving || Boolean(uploadingField)}
              onPress={handleSaveBanner}
              style={styles.primaryBtn}
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryTxt}>
                  {editingBanner ? 'Update Promotional Banner' : 'Publish Promotional Banner'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 2: ADD / EDIT CATEGORY ================= */}
      <Modal
        visible={catModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCatModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                {editingCat ? 'Edit Category' : 'Add Homepage Category'}
              </Text>
              <TouchableOpacity onPress={() => setCatModalOpen(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLbl}>Category Display Name *</Text>
              <TextInput
                value={catForm.name}
                onChangeText={(v) =>
                  setCatForm((f) => ({
                    ...f,
                    name: v,
                    ...(!editingCat
                      ? { slug: v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') }
                      : {}),
                  }))
                }
                placeholder="e.g. Diabetes Care"
                style={styles.input}
              />

              <Text style={styles.fieldLbl}>Slug ID</Text>
              <TextInput
                value={catForm.slug}
                editable={!editingCat}
                onChangeText={(v) => setCatForm((f) => ({ ...f, slug: v }))}
                placeholder="diabetes-care"
                autoCapitalize="none"
                style={[styles.input, editingCat && { opacity: 0.6 }]}
              />

              <Text style={styles.fieldLbl}>Category Image / Icon</Text>
              {catForm.imageUrl ? (
                <Image
                  source={{ uri: catForm.imageUrl }}
                  style={styles.squareImgPreview}
                  resizeMode="cover"
                />
              ) : null}
              <TouchableOpacity
                onPress={() =>
                  pickAndUploadImage(
                    'category',
                    'general',
                    catForm.name || 'category',
                    (url) => setCatForm((f) => ({ ...f, imageUrl: url }))
                  )
                }
                style={styles.pickImgBtn}
              >
                {uploadingField === 'category' ? (
                  <ActivityIndicator size="small" color="#064e3b" />
                ) : (
                  <>
                    <ImageIcon size={15} color="#064e3b" />
                    <Text style={styles.pickImgTxt}>
                      {catForm.imageUrl ? 'Change Category Image' : 'Select Category Image from Gallery'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
              <TextInput
                value={catForm.imageUrl}
                onChangeText={(v) => setCatForm((f) => ({ ...f, imageUrl: v }))}
                placeholder="Or paste Image URL (https://...)"
                autoCapitalize="none"
                style={styles.input}
              />

              <View style={styles.switchRow}>
                <Text style={styles.fieldLbl}>Active on Patient Home</Text>
                <Switch
                  value={catForm.isActive}
                  onValueChange={(v) => setCatForm((f) => ({ ...f, isActive: v }))}
                  trackColor={{ true: '#064e3b', false: '#cbd5e1' }}
                />
              </View>
            </ScrollView>

            <TouchableOpacity
              disabled={saving || Boolean(uploadingField)}
              onPress={handleSaveCategory}
              style={styles.primaryBtn}
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryTxt}>Save Category</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 3: CATEGORY DROPDOWN PICKER ================= */}
      <Modal
        visible={catDropdownOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCatDropdownOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Select Category Filter</Text>
              <TouchableOpacity onPress={() => setCatDropdownOpen(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {categories.map((c) => {
                const key = c.id || c.slug;
                const active = effectiveCatId === key;
                const count = (
                  (c.id && catItemsMap[c.id]) ||
                  (c.slug && catItemsMap[c.slug]) ||
                  []
                ).length;
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => {
                      setSelectedCatId(key);
                      setCatDropdownOpen(false);
                    }}
                    style={[styles.dropRow, active && styles.dropRowActive]}
                  >
                    <View style={styles.smallThumbWrap}>
                      {c.imageUrl || c.image ? (
                        <Image source={{ uri: c.imageUrl || c.image }} style={styles.catThumbImg} />
                      ) : (
                        <Layers size={14} color="#064e3b" />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{c.name}</Text>
                      <Text style={styles.sub}>{count} item(s)</Text>
                    </View>
                    {active && <Check size={16} color="#064e3b" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 4: ADD / EDIT CATEGORY ITEM ================= */}
      <Modal
        visible={itemModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setItemModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                {editingItem ? 'Edit Category Item' : 'Add Product to Category'}
              </Text>
              <TouchableOpacity onPress={() => setItemModalOpen(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLbl}>Target Category *</Text>
              {(() => {
                const targetId = itemForm.categoryId || effectiveCatId;
                const selectedCat =
                  categories.find((c) => c.id === targetId || c.slug === targetId) ||
                  categories[0];
                return (
                  <View style={{ marginBottom: 8 }}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setTargetCatDropOpen((o) => !o)}
                      style={styles.modalDropdownTrigger}
                    >
                      <View style={styles.smallThumbWrap}>
                        {selectedCat?.imageUrl || selectedCat?.image ? (
                          <Image
                            source={{ uri: selectedCat.imageUrl || selectedCat.image }}
                            style={styles.catThumbImg}
                          />
                        ) : (
                          <Layers size={14} color="#064e3b" />
                        )}
                      </View>
                      <Text style={styles.modalDropdownTxt} numberOfLines={1}>
                        {selectedCat?.name || 'Select Category'}
                      </Text>
                      <ChevronDown size={17} color="#064e3b" />
                    </TouchableOpacity>

                    {targetCatDropOpen && (
                      <View style={styles.inlineDropdownList}>
                        {categories.map((c) => {
                          const key = c.id || c.slug;
                          const active = targetId === key;
                          return (
                            <TouchableOpacity
                              key={key}
                              onPress={() => {
                                setItemForm((f) => ({ ...f, categoryId: key }));
                                setTargetCatDropOpen(false);
                              }}
                              style={[
                                styles.inlineDropItem,
                                active && styles.inlineDropItemActive,
                              ]}
                            >
                              <View style={styles.miniThumbWrap}>
                                {c.imageUrl || c.image ? (
                                  <Image
                                    source={{ uri: c.imageUrl || c.image }}
                                    style={styles.catThumbImg}
                                  />
                                ) : (
                                  <Layers size={12} color="#064e3b" />
                                )}
                              </View>
                              <Text
                                style={[
                                  styles.inlineDropItemTxt,
                                  active && { color: '#064e3b', fontWeight: '800' },
                                ]}
                              >
                                {c.name}
                              </Text>
                              {active && <Check size={15} color="#064e3b" />}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })()}

              <Text style={styles.fieldLbl}>Product Medicine Image *</Text>
              {itemForm.image ? (
                <Image
                  source={{ uri: itemForm.image }}
                  style={styles.squareImgPreview}
                  resizeMode="contain"
                />
              ) : null}
              <TouchableOpacity
                onPress={() =>
                  pickAndUploadImage(
                    'item',
                    'products',
                    itemForm.name || 'product',
                    (url) => setItemForm((f) => ({ ...f, image: url }))
                  )
                }
                style={styles.pickImgBtn}
              >
                {uploadingField === 'item' ? (
                  <ActivityIndicator size="small" color="#064e3b" />
                ) : (
                  <>
                    <ImageIcon size={15} color="#064e3b" />
                    <Text style={styles.pickImgTxt}>
                      Select Medicine Image from Gallery
                    </Text>
                  </>
                )}
              </TouchableOpacity>
              <TextInput
                value={itemForm.image}
                onChangeText={(v) => setItemForm((f) => ({ ...f, image: v }))}
                placeholder="Or paste Image URL (https://...)"
                autoCapitalize="none"
                style={styles.input}
              />

              <Text style={styles.fieldLbl}>Medicine / Product Name *</Text>
              <TextInput
                value={itemForm.name}
                onChangeText={(v) => setItemForm((f) => ({ ...f, name: v }))}
                placeholder="e.g. Dolo 650mg Tablet"
                style={styles.input}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Generic Composition</Text>
                  <TextInput
                    value={itemForm.genericName}
                    onChangeText={(v) => setItemForm((f) => ({ ...f, genericName: v }))}
                    placeholder="Paracetamol 650mg"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Brand / Manufacturer</Text>
                  <TextInput
                    value={itemForm.brand}
                    onChangeText={(v) => setItemForm((f) => ({ ...f, brand: v }))}
                    placeholder="Micro Labs Ltd"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>MRP (₹) *</Text>
                  <TextInput
                    value={itemForm.mrp}
                    onChangeText={(v) => setItemForm((f) => ({ ...f, mrp: v }))}
                    keyboardType="numeric"
                    placeholder="120"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Selling Price (₹) *</Text>
                  <TextInput
                    value={itemForm.sellingPrice}
                    onChangeText={(v) => setItemForm((f) => ({ ...f, sellingPrice: v }))}
                    keyboardType="numeric"
                    placeholder="99"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.fieldLbl}>Prescription (Rx) Required</Text>
                <Switch
                  value={itemForm.isRxRequired}
                  onValueChange={(v) => setItemForm((f) => ({ ...f, isRxRequired: v }))}
                  trackColor={{ true: '#7e22ce', false: '#cbd5e1' }}
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.fieldLbl}>Available In Stock</Text>
                <Switch
                  value={itemForm.inStock}
                  onValueChange={(v) => setItemForm((f) => ({ ...f, inStock: v }))}
                  trackColor={{ true: '#064e3b', false: '#cbd5e1' }}
                />
              </View>
            </ScrollView>

            <TouchableOpacity
              disabled={saving || Boolean(uploadingField)}
              onPress={handleSaveItem}
              style={styles.primaryBtn}
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryTxt}>Save Item Details</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL 5: CREATE / EDIT COUPON ================= */}
      <Modal
        visible={couponModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCouponModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                {editingCoupon ? `Edit Coupon: ${editingCoupon.code}` : 'Create Promotional Coupon'}
              </Text>
              <TouchableOpacity onPress={() => setCouponModalOpen(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLbl}>Coupon Code *</Text>
              <TextInput
                value={couponForm.code}
                editable={!editingCoupon}
                onChangeText={(v) =>
                  setCouponForm((f) => ({
                    ...f,
                    code: v.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                  }))
                }
                placeholder="e.g. OSHUD20"
                autoCapitalize="characters"
                style={[styles.input, editingCoupon && { opacity: 0.6 }]}
              />

              <Text style={styles.fieldLbl}>Description / Purpose</Text>
              <TextInput
                value={couponForm.description}
                onChangeText={(v) => setCouponForm((f) => ({ ...f, description: v }))}
                placeholder="e.g. 20% off on first medicine order"
                style={styles.input}
              />

              {!editingCoupon && (
                <>
                  <Text style={styles.fieldLbl}>Discount Type *</Text>
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      onPress={() => setCouponForm((f) => ({ ...f, discountType: 'PERCENT' }))}
                      style={[
                        styles.typeTab,
                        couponForm.discountType === 'PERCENT' && styles.typeTabActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.typeTabTxt,
                          couponForm.discountType === 'PERCENT' && { color: '#ffffff' },
                        ]}
                      >
                        % Percentage
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setCouponForm((f) => ({ ...f, discountType: 'FLAT' }))}
                      style={[
                        styles.typeTab,
                        couponForm.discountType === 'FLAT' && styles.typeTabActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.typeTabTxt,
                          couponForm.discountType === 'FLAT' && { color: '#ffffff' },
                        ]}
                      >
                        ₹ Flat Amount
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={[styles.fieldLbl, { marginTop: 8 }]}>
                    {couponForm.discountType === 'PERCENT'
                      ? 'Discount Percentage (%) *'
                      : 'Flat Discount Amount (₹) *'}
                  </Text>
                  <TextInput
                    value={couponForm.discountValue}
                    onChangeText={(v) => setCouponForm((f) => ({ ...f, discountValue: v }))}
                    keyboardType="numeric"
                    placeholder={couponForm.discountType === 'PERCENT' ? '20' : '50'}
                    style={styles.input}
                  />
                </>
              )}

              <View style={styles.twoCol}>
                {couponForm.discountType === 'PERCENT' && (
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Max Discount Cap (₹)</Text>
                    <TextInput
                      value={couponForm.maxDiscountRupees}
                      onChangeText={(v) =>
                        setCouponForm((f) => ({ ...f, maxDiscountRupees: v }))
                      }
                      keyboardType="numeric"
                      placeholder="50"
                      style={styles.input}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Min Order Amount (₹)</Text>
                  <TextInput
                    value={couponForm.minOrderRupees}
                    onChangeText={(v) =>
                      setCouponForm((f) => ({ ...f, minOrderRupees: v }))
                    }
                    keyboardType="numeric"
                    placeholder="100"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Valid From (YYYY-MM-DD) *</Text>
                  <TextInput
                    value={couponForm.validFrom}
                    editable={!editingCoupon}
                    onChangeText={(v) => setCouponForm((f) => ({ ...f, validFrom: v }))}
                    placeholder="2026-12-10"
                    style={[styles.input, editingCoupon && { opacity: 0.6 }]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Valid To (YYYY-MM-DD) *</Text>
                  <TextInput
                    value={couponForm.validTo}
                    onChangeText={(v) => setCouponForm((f) => ({ ...f, validTo: v }))}
                    placeholder="2027-01-10"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Limit Per Patient</Text>
                  <TextInput
                    value={couponForm.usageLimitPerUser}
                    onChangeText={(v) =>
                      setCouponForm((f) => ({ ...f, usageLimitPerUser: v }))
                    }
                    keyboardType="numeric"
                    placeholder="1"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Total Redemptions Limit</Text>
                  <TextInput
                    value={couponForm.usageLimitTotal}
                    onChangeText={(v) =>
                      setCouponForm((f) => ({ ...f, usageLimitTotal: v }))
                    }
                    keyboardType="numeric"
                    placeholder="Unlimited if empty"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.fieldLbl}>Active for patient redemption</Text>
                <Switch
                  value={couponForm.isActive}
                  onValueChange={(v) => setCouponForm((f) => ({ ...f, isActive: v }))}
                  trackColor={{ true: '#064e3b', false: '#cbd5e1' }}
                />
              </View>
            </ScrollView>

            <TouchableOpacity disabled={saving} onPress={handleSaveCoupon} style={styles.primaryBtn}>
              {saving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryTxt}>
                  {editingCoupon ? 'Update Coupon' : 'Create Coupon'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  subBarWrap: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingVertical: 8,
  },
  subBar: { paddingHorizontal: 14, gap: 6 },
  subBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  subBtnActive: { backgroundColor: '#064e3b' },
  subTxt: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  content: { padding: 14, paddingBottom: 40, gap: 10 },
  loadingWrap: { paddingVertical: 50, alignItems: 'center' },
  secHeadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  secTitle: { fontSize: 14.5, fontWeight: '900', color: '#0f172a' },
  secSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  addActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#064e3b',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
  },
  addActionTxt: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 11.5, color: '#64748b', textAlign: 'center' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  bannerPreview: { width: '100%', height: 125, borderRadius: 12, backgroundColor: '#f1f5f9' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  metaChipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  metaChipAmber: { backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  metaChipAmberTxt: { fontSize: 10, fontWeight: '900', color: '#92400e' },
  metaChipGreen: { backgroundColor: '#ecfdf5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  metaChipGreenTxt: { fontSize: 10, fontWeight: '800', color: '#047857' },
  metaChipSlate: { backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  metaChipSlateTxt: { fontSize: 10, fontWeight: '700', color: '#475569' },
  itemTitle: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    minWidth: 74,
  },
  pillTxt: { fontSize: 11, fontWeight: '800', color: '#064e3b' },
  dangerIconBtn: {
    backgroundColor: '#ffe4e6',
    padding: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catLeftRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  catThumbWrap: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#d1fae5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  smallThumbWrap: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  catThumbImg: { width: '100%', height: '100%' },
  catFilterCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  dropdownTrigger: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  dropdownTitle: { fontSize: 13.5, fontWeight: '800', color: '#064e3b' },
  addFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#064e3b',
    borderRadius: 11,
    paddingVertical: 10,
    marginTop: 2,
  },
  itemGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  itemGridCard: {
    width: '48.4%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 4,
  },
  itemImgBox: {
    width: '100%',
    height: 92,
    borderRadius: 11,
    backgroundColor: '#f8fafc',
    overflow: 'hidden',
    padding: 6,
  },
  itemGridImg: { width: '100%', height: '100%' },
  itemGridName: { fontSize: 12.5, fontWeight: '800', color: '#0f172a', marginTop: 2 },
  itemGridGeneric: { fontSize: 10.5, color: '#64748b' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  sellingTxt: { fontSize: 13, fontWeight: '900', color: '#064e3b' },
  mrpStrike: { fontSize: 11, color: '#94a3b8', textDecorationLine: 'line-through' },
  itemCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  rxBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  rxBadgeTxt: { fontSize: 9.5, fontWeight: '800' },
  iconActions: { flexDirection: 'row', gap: 5 },
  miniIconBtn: { backgroundColor: '#f1f5f9', padding: 5, borderRadius: 7 },
  miniDangerBtn: { backgroundColor: '#ffe4e6', padding: 5, borderRadius: 7 },
  featuredTabRow: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  featuredTypeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  featuredTypeBtnActive: { backgroundColor: '#ffffff' },
  featuredTypeTxt: { fontSize: 10.5, fontWeight: '800', color: '#64748b' },
  carouselRibbon: {
    backgroundColor: '#ecfdf5',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    gap: 8,
  },
  ribbonTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ribbonTitle: { fontSize: 10.5, fontWeight: '900', color: '#064e3b' },
  saveSeqBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#064e3b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  saveSeqTxt: { fontSize: 11, fontWeight: '800', color: '#ffffff' },
  ribbonEmpty: { fontSize: 11.5, color: '#475569' },
  seqScroll: { gap: 6, alignItems: 'center' },
  seqRowWrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  seqChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#ffffff',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  seqNumCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#064e3b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seqNumTxt: { fontSize: 10, fontWeight: '900', color: '#ffffff' },
  seqName: { fontSize: 11, fontWeight: '800', color: '#0f172a' },
  seqRank: { fontSize: 9.5, fontWeight: '700', color: '#047857' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 11,
    paddingHorizontal: 10,
    height: 38,
    gap: 7,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchInput: { flex: 1, fontSize: 12.5, color: '#0f172a' },
  filterPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterPillTxt: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  featCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  featCardHighlighted: {
    borderColor: '#fbbf24',
    backgroundColor: '#fffbeb',
  },
  featLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featAvatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  featToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  featToggleOn: { backgroundColor: '#fef3c7', borderColor: '#f59e0b' },
  featToggleOff: { backgroundColor: '#f8fafc', borderColor: '#cbd5e1' },
  featToggleTxt: { fontSize: 11, fontWeight: '800' },
  orderControlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#fde68a',
  },
  orderLbl: { fontSize: 11, fontWeight: '800', color: '#92400e' },
  stepperGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadge: {
    backgroundColor: '#064e3b',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  rankBadgeTxt: { fontSize: 11.5, fontWeight: '900', color: '#ffffff' },
  fChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
  },
  fChipTxt: { fontSize: 11, fontWeight: '800', color: '#475569' },
  couponTicketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    gap: 9,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  codePillTxt: { fontSize: 13.5, fontWeight: '900', color: '#064e3b', letterSpacing: 0.6 },
  discountBanner: {
    backgroundColor: '#f0fdf4',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#dcfce7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  discBannerLbl: { fontSize: 9.5, fontWeight: '800', color: '#047857' },
  discBannerVal: { fontSize: 18, fontWeight: '900', color: '#064e3b' },
  capBadge: { backgroundColor: '#ffffff', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  capBadgeTxt: { fontSize: 10.5, fontWeight: '800', color: '#047857' },
  couponDesc: { fontSize: 12, color: '#334155', fontWeight: '600' },
  couponMetaGrid: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 },
  validDateRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  couponMetaTxt: { fontSize: 11, color: '#64748b', fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  fieldLbl: { fontSize: 11, fontWeight: '800', color: '#334155', marginBottom: 4, marginTop: 2 },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    marginBottom: 8,
    color: '#0f172a',
  },
  modalBannerPreview: {
    width: '100%',
    height: 110,
    borderRadius: 11,
    backgroundColor: '#f1f5f9',
    marginBottom: 8,
  },
  squareImgPreview: {
    width: 90,
    height: 90,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignSelf: 'center',
    marginBottom: 8,
  },
  pickImgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#064e3b',
    backgroundColor: '#ecfdf5',
    borderRadius: 11,
    paddingVertical: 10,
    marginBottom: 8,
  },
  pickImgTxt: { fontSize: 12, fontWeight: '800', color: '#064e3b' },
  twoCol: { flexDirection: 'row', gap: 8 },
  pickerRow: { gap: 6, marginBottom: 8 },
  pickerChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
  },
  pickerChipActive: { backgroundColor: '#064e3b' },
  pickerTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  btnConfigCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
    gap: 4,
  },
  btnConfigTitle: { fontSize: 12, fontWeight: '800', color: '#064e3b' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 4,
  },
  dropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 7,
  },
  dropRowActive: { borderColor: '#064e3b', backgroundColor: '#ecfdf5' },
  typeTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  typeTabActive: { backgroundColor: '#064e3b' },
  typeTabTxt: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  primaryBtn: {
    backgroundColor: '#064e3b',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryTxt: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
  modalDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  modalDropdownTxt: { flex: 1, fontSize: 13, fontWeight: '800', color: '#064e3b' },
  inlineDropdownList: {
    marginTop: 4,
    backgroundColor: '#ffffff',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    overflow: 'hidden',
  },
  inlineDropItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  inlineDropItemActive: { backgroundColor: '#ecfdf5' },
  inlineDropItemTxt: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#334155' },
  miniThumbWrap: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
