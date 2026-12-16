import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Alert,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Search,
  X,
  Stethoscope,
  Star,
  MapPin,
  Clock,
  Calendar,
  Building2,
  CheckCircle2,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import { doctorService } from '../../src/services/api/doctorService';
import { appointmentService } from '../../src/services/api/appointmentService';
import useLanguageStore from '../../src/store/useLanguageStore';
import useAuthStore from '../../src/store/useAuthStore';

const SPECIALTIES = [
  'All',
  'General Physician',
  'Cardiologist',
  'Dermatologist',
  'Pediatrician',
  'Neurologist',
  'Orthopedic',
  'Gynecologist',
];

export default function AllDoctorsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, isBengali } = useLanguageStore();
  const { isAuthenticated } = useAuthStore();

  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');

  // Booking Modal
  const [bookingDoctor, setBookingDoctor] = useState(null);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [patientName, setPatientName] = useState('Ayon Paul');
  const [patientPhone, setPatientPhone] = useState('+91 98000 00000');

  const fetchDoctors = useCallback(async () => {
    try {
      const list = await doctorService.getDoctors({
        specialization: selectedSpecialty === 'All' ? '' : selectedSpecialty,
        search: search.trim(),
      });
      setDoctors(list || []);
    } catch (e) {
      console.warn('Error fetching doctors:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedSpecialty, search]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDoctors();
  };

  const handleConfirmBooking = async () => {
    if (!bookingDoctor) return;
    setBookingSubmitting(true);
    try {
      const res = await appointmentService.bookAppointment({
        doctorId: bookingDoctor.id,
        doctorName: bookingDoctor.name,
        doctorSpecialty: bookingDoctor.specialization,
        doctorAvatar: bookingDoctor.avatar,
        clinicName: bookingDoctor.clinicName,
        clinicAddress: bookingDoctor.clinicAddress,
        fee: bookingDoctor.fee,
        patientName,
        patientPhone,
      });

      const token = res?.serialToken || res?.tokenNumber || 'T-24';
      Alert.alert(
        'Appointment Token Confirmed!',
        `Your live serial token #${token} for ${bookingDoctor.name} has been generated. You can track wait time in your Appointments tab.`,
        [
          {
            text: 'View My Tokens',
            onPress: () => {
              setBookingDoctor(null);
              router.push('/(patient)/appointments');
            },
          },
          { text: 'Done', onPress: () => setBookingDoctor(null), style: 'cancel' },
        ]
      );
    } catch (err) {
      Alert.alert('Booking Notice', err.message || 'Chamber token generated.');
      setBookingDoctor(null);
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />

      {/* Top Header with Back Navigation */}
      <View
        style={[
          styles.headerBar,
          { paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 28 : 12) + 6 },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ArrowLeft size={20} color={colors.forestDark} />
        </TouchableOpacity>

        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>
            {t('all_doctors_title', 'Find Doctors & Specialists')}
          </Text>
          <Text style={styles.headerSubtitle}>
            {t('all_doctors_sub', 'Browse certified physicians and book chamber queue tokens')}
          </Text>
        </View>
      </View>

      {/* Search Input Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchBox}>
          <Search size={16} color={colors.forestPrimary} />
          <TextInput
            style={styles.searchInput}
            placeholder={t(
              'search_doctors_placeholder',
              'Search doctor by name, specialty, or clinic...'
            )}
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={15} color="#64748B" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Specialty Filter Scrollbar */}
      <View style={styles.specialtyContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.specialtyScroll}
        >
          {SPECIALTIES.map((spec) => {
            const isActive = selectedSpecialty === spec;
            return (
              <TouchableOpacity
                key={spec}
                activeOpacity={0.8}
                onPress={() => setSelectedSpecialty(spec)}
                style={[
                  styles.specialtyChip,
                  isActive && styles.specialtyChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.specialtyChipText,
                    isActive && styles.specialtyChipTextActive,
                  ]}
                >
                  {spec === 'All' ? t('filter_all', 'All') : spec}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Doctors List */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom + 40, 60) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.loadingText}>Loading doctors from directory...</Text>
          </View>
        ) : doctors.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Stethoscope size={36} color={colors.forestPrimary} />
            </View>
            <Text style={styles.emptyTitle}>
              {t('no_doctors_found', 'No doctors found')}
            </Text>
            <Text style={styles.emptySubtitle}>
              Try searching with another keyword or selecting a different specialty filter.
            </Text>
          </View>
        ) : (
          doctors.map((doc) => (
            <View key={doc.id} style={styles.doctorCard}>
              <View style={styles.doctorTopRow}>
                <Image
                  source={{
                    uri:
                      doc.avatar ||
                      'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=400',
                  }}
                  style={styles.doctorAvatar}
                />

                <View style={styles.doctorInfoCol}>
                  <Text style={styles.doctorName} numberOfLines={1}>
                    {doc.name}
                  </Text>
                  <Text style={styles.doctorSpecialty} numberOfLines={1}>
                    {doc.specialization}
                  </Text>
                  <Text style={styles.doctorExp} numberOfLines={1}>
                    {doc.experience || '10+ Years Exp'}
                  </Text>

                  <View style={styles.ratingRow}>
                    <Star size={12} color="#D97706" fill="#D97706" />
                    <Text style={styles.ratingText}>{doc.rating || '4.8'}</Text>
                    <Text style={styles.reviewsText}>
                      ({doc.reviewsCount || '150+'})
                    </Text>
                  </View>
                </View>

                {doc.hasClinic && Number(doc.fee) > 0 ? (
                  <View style={styles.feeBadge}>
                    <Text style={styles.feeLabel}>Fee</Text>
                    <Text style={styles.feeValue}>₹{doc.fee}</Text>
                  </View>
                ) : null}
              </View>

              {/* Chamber Address & Next Slot */}
              {doc.hasClinic && (
                <View style={styles.chamberBox}>
                  <View style={styles.chamberRow}>
                    <Building2 size={13} color={colors.forestPrimary} />
                    <Text style={styles.chamberName} numberOfLines={1}>
                      {doc.clinicName}
                    </Text>
                  </View>
                  {!!doc.clinicAddress && (
                    <View style={styles.chamberRow}>
                      <MapPin size={13} color={colors.textSecondary} />
                      <Text style={styles.chamberAddress} numberOfLines={1}>
                        {doc.clinicAddress}
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {/* Card Footer Action */}
              <View style={styles.cardFooter}>
                <View style={styles.slotRow}>
                  {doc.isAvailableToday ? (
                    <>
                      <Clock size={12} color={colors.forestPrimary} />
                      <Text style={styles.slotText}>Available Today</Text>
                    </>
                  ) : null}
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    if (!isAuthenticated) {
                      Alert.alert(
                        'Sign In Required',
                        'Please sign in to book a doctor appointment.',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Sign In', onPress: () => router.push('/(auth)/login') },
                        ]
                      );
                      return;
                    }
                    router.push({
                      pathname: '/doctors/[id]',
                      params: { id: doc.id },
                    });
                  }}
                  style={styles.bookButton}
                >
                  <Text style={styles.bookButtonText}>
                    {isAuthenticated
                      ? t('book_token', 'Book Chamber Token')
                      : t('sign_in_to_book', 'Sign In to Book')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Booking Confirmation Modal */}
      {bookingDoctor && (
        <Modal
          visible={Boolean(bookingDoctor)}
          transparent
          animationType="slide"
          onRequestClose={() => setBookingDoctor(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Book Doctor Chamber Token</Text>
                  <Text style={styles.modalSubtitle}>
                    Real-time queue ticket for walk-in chamber consultation
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setBookingDoctor(null)}
                  style={styles.modalCloseBtn}
                >
                  <X size={18} color="#64748B" />
                </TouchableOpacity>
              </View>

              {/* Doctor Details Preview */}
              <View style={styles.modalDoctorPreview}>
                <Image
                  source={{ uri: bookingDoctor.avatar }}
                  style={styles.modalDocAvatar}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalDocName}>{bookingDoctor.name}</Text>
                  <Text style={styles.modalDocSpec}>
                    {bookingDoctor.specialization}
                  </Text>
                  <Text style={styles.modalDocChamber} numberOfLines={1}>
                    {bookingDoctor.clinicName}
                  </Text>
                </View>
                <View style={styles.modalDocFee}>
                  <Text style={styles.modalFeeVal}>â‚¹{bookingDoctor.fee}</Text>
                  <Text style={styles.modalFeeSub}>Consultation</Text>
                </View>
              </View>

              {/* Patient Inputs */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Patient Full Name</Text>
                <TextInput
                  style={styles.textInput}
                  value={patientName}
                  onChangeText={setPatientName}
                  placeholder="Enter patient full name"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Contact Phone Number</Text>
                <TextInput
                  style={styles.textInput}
                  value={patientPhone}
                  onChangeText={setPatientPhone}
                  placeholder="Enter active mobile number"
                  keyboardType="phone-pad"
                />
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleConfirmBooking}
                disabled={bookingSubmitting}
                style={[
                  styles.confirmBookBtn,
                  bookingSubmitting && { opacity: 0.7 },
                ]}
              >
                {bookingSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.confirmBookText}>Confirm Chamber Token</Text>
                    <CheckCircle2 size={16} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAFCFA',
  },
  headerBar: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2EE',
    gap: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleGroup: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  searchSection: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2EE',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: colors.textMain,
    padding: 0,
  },
  specialtyContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2EE',
  },
  specialtyScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  specialtyChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  specialtyChipActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  specialtyChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  specialtyChipTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 10,
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 11.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 16,
  },
  doctorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  doctorTopRow: {
    flexDirection: 'row',
    gap: 12,
  },
  doctorAvatar: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: '#E7F4EB',
  },
  doctorInfoCol: {
    flex: 1,
  },
  doctorName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
  },
  doctorSpecialty: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
    marginTop: 1,
  },
  doctorExp: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
  },
  reviewsText: {
    fontSize: 10,
    color: colors.textMuted,
  },
  feeBadge: {
    alignItems: 'flex-end',
  },
  feeLabel: {
    fontSize: 9,
    color: colors.textMuted,
  },
  feeValue: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  chamberBox: {
    backgroundColor: '#F8FCF9',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#EDF5EF',
    gap: 4,
  },
  chamberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chamberName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
    flex: 1,
  },
  chamberAddress: {
    fontSize: 10.5,
    color: colors.textSecondary,
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F5F2',
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  slotText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  bookButton: {
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  bookButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4F0',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
  },
  modalSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDoctorPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FCF9',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D4EFE1',
    marginVertical: 14,
  },
  modalDocAvatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
  },
  modalDocName: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDark,
  },
  modalDocSpec: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  modalDocChamber: {
    fontSize: 10.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
  modalDocFee: {
    alignItems: 'flex-end',
  },
  modalFeeVal: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  modalFeeSub: {
    fontSize: 9,
    color: colors.textMuted,
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDeep,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12,
    fontWeight: '600',
    color: colors.forestDark,
  },
  confirmBookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 10,
  },
  confirmBookText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});

