import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  Linking,
  Alert,
  useWindowDimensions,
} from 'react-native';
import {
  Search,
  X,
  Stethoscope,
  Building2,
  Store,
  ArrowRight,
  ShoppingBag,
  FileText,
  PhoneCall,
  MessageCircle,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import APP_CONFIG from '../../constants/config';
import useCartStore from '../../store/useCartStore';
import useLanguageStore from '../../store/useLanguageStore';
import { doctorService } from '../../services/api/doctorService';
import { pharmacyService } from '../../services/api/pharmacyService';

export const TopSearchBar = ({
  showStickyQuickActions = false,
  onOpenPrescription,
}) => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t, isBengali } = useLanguageStore();
  const cartItems = useCartStore((s) => s.items) || [];
  const itemCount = cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0);

  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [liveDoctors, setLiveDoctors] = useState([]);
  const [liveClinics, setLiveClinics] = useState([]);
  const [livePharmacies, setLivePharmacies] = useState([]);

  const isCompact = width < 360;

  useEffect(() => {
    let mounted = true;
    Promise.all([
      doctorService.getDoctors().catch(() => []),
      pharmacyService.getPharmacies().catch(() => []),
    ]).then(([docs, pharms]) => {
      if (!mounted) return;
      const docList = Array.isArray(docs) ? docs : [];
      const pharmList = Array.isArray(pharms) ? pharms : [];
      setLiveDoctors(docList);
      setLiveClinics(
        pharmList.filter((p) => p.hasClinicService || p.doctorsCount > 0)
      );
      setLivePharmacies(
        pharmList.filter((p) => p.hasMedicineService !== false)
      );
    });
    return () => {
      mounted = false;
    };
  }, []);

  const { matchingDoctors, matchingClinics, matchingPharmacies } = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) {
      return { matchingDoctors: [], matchingClinics: [], matchingPharmacies: [] };
    }

    const docs = liveDoctors
      .filter((d) =>
        [d.name, d.fullName, d.specialization, d.clinicName]
          .filter(Boolean)
          .some((val) => val.toLowerCase().includes(clean))
      )
      .slice(0, 4);

    const clins = liveClinics
      .filter((c) =>
        [c.name, c.area, c.address, c.city, c.pincode]
          .filter(Boolean)
          .some((val) => val.toLowerCase().includes(clean))
      )
      .slice(0, 3);

    const pharms = livePharmacies
      .filter((p) =>
        [p.name, p.area, p.address, p.city, p.pincode]
          .filter(Boolean)
          .some((val) => val.toLowerCase().includes(clean))
      )
      .slice(0, 3);

    return {
      matchingDoctors: docs,
      matchingClinics: clins,
      matchingPharmacies: pharms,
    };
  }, [query, liveDoctors, liveClinics, livePharmacies]);

  const hasSuggestions =
    isFocused &&
    query.trim().length > 0 &&
    (matchingDoctors.length > 0 ||
      matchingClinics.length > 0 ||
      matchingPharmacies.length > 0);

  const handleOpenPrescription = () => {
    if (typeof onOpenPrescription === 'function') {
      onOpenPrescription();
      return;
    }
    try {
      router.push('/upload-prescription');
    } catch {
      router.push('/prescriptions');
    }
  };

  const handleOrderViaCall = async () => {
    const rawPhone = APP_CONFIG.SUPPORT_PHONE || '+91 98000 00000';
    const cleanPhone = rawPhone.replace(/[^0-9+]/g, '');
    try {
      await Linking.openURL(`tel:${cleanPhone}`);
    } catch {
      Alert.alert('Oshud Wala 24/7 Helpline', `Call helpline at ${cleanPhone}`);
    }
  };

  const handleOrderOnWhatsApp = async () => {
    const rawNumber = APP_CONFIG.WHATSAPP_NUMBER || '+919800000000';
    const cleanNumber = rawNumber.replace(/[^0-9]/g, '');
    const msg = encodeURIComponent(
      APP_CONFIG.WHATSAPP_MESSAGE ||
        'Hello Oshud Wala! I would like to order medicines.'
    );
    const appUrl = `whatsapp://send?phone=${cleanNumber}&text=${msg}`;
    const webUrl = `https://wa.me/${cleanNumber}?text=${msg}`;
    try {
      const supported = await Linking.canOpenURL(appUrl);
      if (supported) {
        await Linking.openURL(appUrl);
        return;
      }
    } catch {}
    try {
      await Linking.openURL(webUrl);
    } catch {
      Alert.alert('WhatsApp Order', `Message us on WhatsApp at +${cleanNumber}`);
    }
  };

  const handleSubmit = () => {
    const clean = query.trim();
    if (!clean) return;
    setIsFocused(false);
    router.push({
      pathname: '/doctors',
      params: { search: clean },
    });
  };

  const bn = typeof isBengali === 'function' ? isBengali() : Boolean(isBengali);

  return (
    <View style={styles.wrapper}>
      {/* Row 1: Search Bar + Cart Button */}
      <View style={styles.topRow}>
        <View style={[styles.searchBox, isFocused && styles.searchBoxFocused]}>
          <Search size={17} color={colors.forestPrimary} style={styles.searchIcon} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setTimeout(() => setIsFocused(false), 180)}
            onSubmitEditing={handleSubmit}
            returnKeyType="search"
            placeholder={
              bn
                ? 'ডাক্তার, ক্লিনিক বা ফার্মেসি খুঁজুন...'
                : 'Search doctors, clinics, pharmacies...'
            }
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => setQuery('')}
              style={styles.clearBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={15} color="#64748B" />
            </TouchableOpacity>
          )}
        </View>

        {/* Cart Button right beside Search Bar matching Web */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push('/cart')}
          style={[styles.cartBtn, isCompact && styles.cartBtnCompact]}
        >
          <View style={styles.cartIconWrap}>
            <ShoppingBag size={18} color="#6EE7B7" />
            {itemCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeTxt}>
                  {itemCount > 99 ? '99+' : itemCount}
                </Text>
              </View>
            )}
          </View>
          {!isCompact && (
            <Text style={styles.cartLabel}>{t('cart', 'Cart')}</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Autocomplete Dropdown */}
      {hasSuggestions && (
        <View style={styles.dropdown}>
          {matchingDoctors.length > 0 && (
            <View style={styles.dropGroup}>
              <View style={styles.dropHead}>
                <Stethoscope size={13} color="#2563EB" />
                <Text style={styles.dropHeadTxt}>
                  {t('search_doctors', 'Doctors')}
                </Text>
              </View>
              {matchingDoctors.map((d) => (
                <TouchableOpacity
                  key={d.id}
                  style={styles.dropItem}
                  onPress={() => {
                    setIsFocused(false);
                    router.push({
                      pathname: '/doctors/[id]',
                      params: { id: d.id },
                    });
                  }}
                >
                  {d.avatar ? (
                    <Image source={{ uri: d.avatar }} style={styles.avatarRound} />
                  ) : (
                    <View style={styles.avatarFallback}>
                      <Stethoscope size={14} color={colors.forestPrimary} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dropTitle} numberOfLines={1}>
                      {d.name}
                    </Text>
                    <Text style={styles.dropSub} numberOfLines={1}>
                      {[d.specialization, d.clinicName].filter(Boolean).join(' • ')}
                    </Text>
                  </View>
                  <View style={[styles.typePill, { backgroundColor: '#EFF6FF' }]}>
                    <Text style={[styles.typePillTxt, { color: '#1D4ED8' }]}>
                      Book Slot
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {matchingClinics.length > 0 && (
            <View style={styles.dropGroup}>
              <View style={styles.dropHead}>
                <Building2 size={13} color="#7C3AED" />
                <Text style={styles.dropHeadTxt}>
                  {t('search_clinics', 'Clinics')}
                </Text>
              </View>
              {matchingClinics.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={styles.dropItem}
                  onPress={() => {
                    setIsFocused(false);
                    router.push({
                      pathname: '/pharmacies/[id]',
                      params: { id: c.id },
                    });
                  }}
                >
                  <View style={[styles.avatarFallback, { borderRadius: 10, backgroundColor: '#F5F3FF' }]}>
                    <Building2 size={15} color="#6D28D9" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dropTitle} numberOfLines={1}>
                      {c.name}
                    </Text>
                    <Text style={styles.dropSub} numberOfLines={1}>
                      {[c.area || c.city || c.address, c.chamberCount]
                        .filter(Boolean)
                        .join(' • ')}
                    </Text>
                  </View>
                  <View style={[styles.typePill, { backgroundColor: '#F5F3FF' }]}>
                    <Text style={[styles.typePillTxt, { color: '#6D28D9' }]}>
                      Clinic
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {matchingPharmacies.length > 0 && (
            <View style={styles.dropGroup}>
              <View style={styles.dropHead}>
                <Store size={13} color={colors.forestPrimary} />
                <Text style={styles.dropHeadTxt}>
                  {bn ? 'ফার্মেসি' : 'Pharmacies'}
                </Text>
              </View>
              {matchingPharmacies.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={styles.dropItem}
                  onPress={() => {
                    setIsFocused(false);
                    router.push({
                      pathname: '/pharmacies/[id]',
                      params: { id: p.id },
                    });
                  }}
                >
                  <View style={[styles.avatarFallback, { borderRadius: 10 }]}>
                    <Store size={15} color={colors.forestPrimary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dropTitle} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={styles.dropSub} numberOfLines={1}>
                      {[p.area || p.city, p.address].filter(Boolean).join(' • ')}
                    </Text>
                  </View>
                  <View style={[styles.typePill, { backgroundColor: '#ECFDF5' }]}>
                    <Text style={[styles.typePillTxt, { color: '#047857' }]}>
                      Pharmacy
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <TouchableOpacity onPress={handleSubmit} style={styles.viewAllRow}>
            <Text style={styles.viewAllTxt}>
              {t('search_view_all', 'View all results')} for "{query}"
            </Text>
            <ArrowRight size={13} color={colors.forestDark} />
          </TouchableOpacity>
        </View>
      )}

      {/* Row 2: Sticky Quick Actions Strip (visible on scroll matching Web Row 2) */}
      {showStickyQuickActions && (
        <View style={styles.stickyQuickRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleOpenPrescription}
            style={styles.quickRxBtn}
          >
            <FileText size={14} color="#6EE7B7" />
            <Text style={styles.quickBtnWhiteTxt} numberOfLines={1}>
              {bn ? 'প্রেসক্রিপশন দিন' : 'Upload Rx'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleOrderViaCall}
            style={styles.quickCallBtn}
          >
            <PhoneCall size={14} color={colors.forestPrimary} />
            <Text style={styles.quickBtnDarkTxt} numberOfLines={1}>
              {bn ? 'কল করুন' : 'Call'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleOrderOnWhatsApp}
            style={styles.quickWaBtn}
          >
            <MessageCircle size={14} color="#FFFFFF" />
            <Text style={styles.quickBtnWhiteTxt} numberOfLines={1}>
              {bn ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E6EFE8',
    zIndex: 40,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#D8E8DD',
    paddingHorizontal: 12,
    height: 48,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  searchBoxFocused: {
    borderColor: colors.forestPrimary,
    shadowOpacity: 0.1,
  },
  searchIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: colors.forestDeep,
    height: '100%',
  },
  clearBtn: {
    padding: 4,
  },
  cartBtn: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: '#06432F',
    borderWidth: 1,
    borderColor: '#075C40',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 2,
  },
  cartBtnCompact: {
    paddingHorizontal: 12,
  },
  cartIconWrap: {
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: -6,
    right: -8,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: '#F43F5E',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  cartBadgeTxt: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  cartLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  dropdown: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D8E8DD',
    overflow: 'hidden',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 6,
  },
  dropGroup: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 6,
  },
  dropHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  dropHeadTxt: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dropItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  avatarRound: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E7F4EB',
  },
  avatarFallback: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.forestDeep,
  },
  dropSub: {
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  typePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  typePillTxt: {
    fontSize: 10,
    fontWeight: '800',
  },
  viewAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    backgroundColor: '#F8FCF9',
  },
  viewAllTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
  },
  stickyQuickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EDF5EF',
  },
  quickRxBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#075C40',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  quickCallBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#C7E4CF',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  quickWaBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#25D366',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  quickBtnWhiteTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  quickBtnDarkTxt: {
    color: '#06432F',
    fontSize: 11,
    fontWeight: '800',
  },
});

export default TopSearchBar;
