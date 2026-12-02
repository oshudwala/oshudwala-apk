import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  Calendar,
  Clock,
  MapPin,
  Search,
  Star,
  Users,
  AlertCircle,
  CheckCircle2,
  X,
  Activity,
  Ticket,
  Building2,
  ArrowRight,
  Stethoscope,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import Header from '../../src/components/common/Header';
import { appointmentService } from '../../src/services/api/appointmentService';
import { doctorService } from '../../src/services/api/doctorService';
import { pharmacyService } from '../../src/services/api/pharmacyService';
import useAuthStore from '../../src/store/useAuthStore';

const SPECIALIZATIONS = [
  'All',
  'General Physician',
  'Cardiologist',
  'Dermatologist',
  'Pediatrician',
  'Gynecologist',
  'Orthopedic',
];

export default function AppointmentsScreen() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('find'); // 'find' | 'clinics' | 'my-appointments'
  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [clinicSearchQuery, setClinicSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Booking Modal State
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [docList, pharmList, aptList] = await Promise.all([
        doctorService.getDoctors(),
        pharmacyService.getPharmacies(),
        appointmentService.getAppointments(),
      ]);
      setDoctors(docList || []);
      setClinics(pharmList || []);
      setAppointments(aptList || []);
    } catch (e) {
      console.warn('Error loading appointments data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredDoctors = doctors.filter((doc) => {
    const matchesSpecialty =
      selectedSpecialty === 'All' || doc.specialization.toLowerCase().includes(selectedSpecialty.toLowerCase());
    const matchesSearch =
      !searchQuery ||
      doc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.specialization.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (doc.clinicName && doc.clinicName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSpecialty && matchesSearch;
  });

  const filteredClinics = clinics.filter((c) => {
    if (!clinicSearchQuery) return true;
    const q = clinicSearchQuery.toLowerCase();
    return c.name.toLowerCase().includes(q) || (c.address && c.address.toLowerCase().includes(q));
  });

  const handleBookPress = (doc) => {
    setSelectedDoctor(doc);
    setSelectedSlot(doc.nextAvailableSlot || 'Today, 05:30 PM');
    setBookingModalVisible(true);
  };

  const handleConfirmBooking = async () => {
    if (!selectedDoctor) return;
    setBookingLoading(true);
    try {
      const newApt = await appointmentService.bookAppointment({
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.name,
        doctorSpecialty: selectedDoctor.specialization,
        doctorAvatar: selectedDoctor.avatar,
        clinicName: selectedDoctor.clinicName,
        clinicAddress: selectedDoctor.clinicAddress,
        date: 'Today, 26 Nov 2026',
        timeSlot: selectedSlot || '05:30 PM - 06:00 PM',
        patientName: user?.fullName || user?.name || 'Registered Patient',
        patientPhone: user?.phone || '',
        fee: selectedDoctor.fee,
      });

      if (newApt?.id) {
        setAppointments([newApt, ...appointments.filter((a) => a.id !== newApt.id)]);
        setBookingModalVisible(false);
        setActiveTab('my-appointments');
        Alert.alert(
          'Token Booked Successfully! 🎉',
          `Your Chamber Token is #${newApt.tokenNumber || '24'}. You can track the live queue position on this screen.`
        );
      }
    } catch (err) {
      Alert.alert('Booking Notice', err.message || 'Could not complete appointment booking.');
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <Header />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Header Title */}
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Doctor Appointments</Text>
          <Text style={styles.subtitle}>
            Book verified specialists & track live chamber queues in real-time
          </Text>
        </View>

        {/* Tab Switcher (Matching Web App) */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('find')}
            style={[styles.tabBtn, activeTab === 'find' && styles.tabBtnActive]}
          >
            <Stethoscope size={13} color={activeTab === 'find' ? '#FFFFFF' : colors.textSecondary} />
            <Text style={[styles.tabBtnText, activeTab === 'find' && styles.tabBtnTextActive]}>
              Find Doctors
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('clinics')}
            style={[styles.tabBtn, activeTab === 'clinics' && styles.tabBtnActive]}
          >
            <Building2 size={13} color={activeTab === 'clinics' ? '#FFFFFF' : colors.textSecondary} />
            <Text style={[styles.tabBtnText, activeTab === 'clinics' && styles.tabBtnTextActive]}>
              Explore Clinics
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('my-appointments')}
            style={[styles.tabBtn, activeTab === 'my-appointments' && styles.tabBtnActive]}
          >
            <Ticket size={13} color={activeTab === 'my-appointments' ? '#FFFFFF' : colors.textSecondary} />
            <Text style={[styles.tabBtnText, activeTab === 'my-appointments' && styles.tabBtnTextActive]}>
              Tokens ({appointments.length})
            </Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.loadingText}>Loading doctors & appointments...</Text>
          </View>
        ) : (
          <>
            {/* ============================================================== */}
            {/* TAB 1: FIND DOCTORS                                            */}
            {/* ============================================================== */}
            {activeTab === 'find' && (
              <View>
                {/* Search Bar */}
                <View style={styles.searchBar}>
                  <Search size={16} color="#94A3B8" style={{ marginRight: 8 }} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search doctor name, specialty, or clinic..."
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

                {/* Horizontal Specialization Filter Pills */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.specialtyScroll}
                >
                  {SPECIALIZATIONS.map((spec) => {
                    const isSelected = selectedSpecialty === spec;
                    return (
                      <TouchableOpacity
                        key={spec}
                        onPress={() => setSelectedSpecialty(spec)}
                        activeOpacity={0.7}
                        style={[styles.specialtyPill, isSelected && styles.specialtyPillActive]}
                      >
                        <Text style={[styles.specialtyText, isSelected && styles.specialtyTextActive]}>
                          {spec}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* Doctor Cards List */}
                <View style={styles.doctorList}>
                  {filteredDoctors.length === 0 ? (
                    <View style={styles.emptyState}>
                      <AlertCircle size={32} color="#94A3B8" />
                      <Text style={styles.emptyTitle}>No doctors found</Text>
                      <Text style={styles.emptySub}>Try searching with another name or specialty</Text>
                    </View>
                  ) : (
                    filteredDoctors.map((doc) => (
                      <View key={doc.id} style={styles.doctorCard}>
                        <View style={styles.doctorTopRow}>
                          <Image source={{ uri: doc.avatar }} style={styles.doctorAvatar} />
                          <View style={styles.doctorDetails}>
                            <Text style={styles.doctorName}>{doc.name}</Text>
                            <Text style={styles.doctorSpecialty}>{doc.specialization}</Text>
                            <View style={styles.metaRow}>
                              <View style={styles.ratingBadge}>
                                <Star size={11} color="#D97706" fill="#D97706" />
                                <Text style={styles.ratingText}>{doc.rating || '4.8'}</Text>
                              </View>
                              <Text style={styles.metaDot}>•</Text>
                              <Text style={styles.experienceText}>{doc.experience || '10+ Yrs Exp'}</Text>
                            </View>
                          </View>
                          <View style={styles.feeBadge}>
                            <Text style={styles.feeLabel}>Fee</Text>
                            <Text style={styles.feeVal}>₹{doc.fee || 500}</Text>
                          </View>
                        </View>

                        {/* Chamber Details */}
                        <View style={styles.chamberRow}>
                          <MapPin size={13} color={colors.forestPrimary} />
                          <Text style={styles.chamberText} numberOfLines={1}>
                            {doc.clinicName} • {doc.clinicAddress}
                          </Text>
                        </View>

                        <View style={styles.chamberRow}>
                          <Clock size={13} color="#D97706" />
                          <Text style={styles.slotText}>
                            Next Available: <Text style={styles.slotBold}>{doc.nextAvailableSlot || 'Today, 5:30 PM'}</Text>
                          </Text>
                        </View>

                        {/* Action CTA */}
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => handleBookPress(doc)}
                          style={styles.bookCtaBtn}
                        >
                          <Ticket size={15} color="#FFFFFF" />
                          <Text style={styles.bookCtaText}>Book Chamber Token</Text>
                        </TouchableOpacity>
                      </View>
                    ))
                  )}
                </View>
              </View>
            )}

            {/* ============================================================== */}
            {/* TAB 2: EXPLORE CLINICS                                         */}
            {/* ============================================================== */}
            {activeTab === 'clinics' && (
              <View>
                {/* Search Clinics */}
                <View style={styles.searchBar}>
                  <Search size={16} color="#94A3B8" style={{ marginRight: 8 }} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search clinics, pharmacy chambers, or areas..."
                    placeholderTextColor="#94A3B8"
                    value={clinicSearchQuery}
                    onChangeText={setClinicSearchQuery}
                  />
                  {clinicSearchQuery ? (
                    <TouchableOpacity onPress={() => setClinicSearchQuery('')}>
                      <X size={16} color="#94A3B8" />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* Clinics List */}
                <View style={styles.doctorList}>
                  {filteredClinics.map((clinic) => (
                    <View key={clinic.id} style={styles.clinicCard}>
                      <Image source={{ uri: clinic.image }} style={styles.clinicImage} />
                      <View style={styles.clinicContent}>
                        <View style={styles.clinicHeaderRow}>
                          <Text style={styles.clinicName}>{clinic.name}</Text>
                          <View style={styles.ratingBadge}>
                            <Star size={11} color="#D97706" fill="#D97706" />
                            <Text style={styles.ratingText}>{clinic.rating || '4.8'}</Text>
                          </View>
                        </View>

                        <View style={styles.chamberRow}>
                          <MapPin size={13} color={colors.forestPrimary} />
                          <Text style={styles.chamberText} numberOfLines={1}>
                            {clinic.address}
                          </Text>
                        </View>

                        <View style={styles.clinicFooterRow}>
                          <View style={styles.visitingDocsBadge}>
                            <Users size={12} color={colors.forestPrimary} />
                            <Text style={styles.visitingDocsText}>
                              {clinic.doctorsCount || 4} Visiting Specialist Chambers
                            </Text>
                          </View>

                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                              setSelectedSpecialty('All');
                              setSearchQuery(clinic.name.split(' ')[0]);
                              setActiveTab('find');
                            }}
                            style={styles.viewChambersBtn}
                          >
                            <Text style={styles.viewChambersText}>View Doctors</Text>
                            <ArrowRight size={12} color={colors.forestPrimary} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* ============================================================== */}
            {/* TAB 3: MY APPOINTMENTS & LIVE QUEUE TRACKER                   */}
            {/* ============================================================== */}
            {activeTab === 'my-appointments' && (
              <View>
                {/* Active Live Chamber Queue Card */}
                {appointments.length > 0 && (
                  <View style={styles.queueCard}>
                    <View style={styles.queueHeader}>
                      <View style={styles.pulseIndicator}>
                        <Activity size={14} color="#16875B" />
                        <Text style={styles.queueLiveText}>LIVE CHAMBER QUEUE</Text>
                      </View>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusPillText}>
                          {appointments[0].status || 'CONFIRMED'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.queueDoctorRow}>
                      <Image
                        source={{ uri: appointments[0].doctorAvatar }}
                        style={styles.queueDoctorAvatar}
                      />
                      <View style={styles.queueDoctorInfo}>
                        <Text style={styles.queueDocName}>{appointments[0].doctorName}</Text>
                        <Text style={styles.queueDocSpecialty}>
                          {appointments[0].doctorSpecialty || appointments[0].specialization}
                        </Text>
                        <Text style={styles.queueClinicText} numberOfLines={1}>
                          {appointments[0].clinicName}
                        </Text>
                      </View>
                    </View>

                    {/* Serial Numbers Display */}
                    <View style={styles.queueNumbersBox}>
                      <View style={styles.queueCol}>
                        <Text style={styles.queueColLabel}>YOUR SERIAL TOKEN</Text>
                        <Text style={styles.queueMyToken}>
                          #{appointments[0].tokenNumber || appointments[0].serialNumber || 24}
                        </Text>
                      </View>
                      <View style={styles.queueDivider} />
                      <View style={styles.queueCol}>
                        <Text style={styles.queueColLabel}>NOW SERVING</Text>
                        <Text style={styles.queueServingToken}>
                          #{appointments[0].currentServingToken || 16}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.waitNoticeBox}>
                      <Clock size={13} color="#D97706" />
                      <Text style={styles.waitNoticeText}>
                        Estimated Wait Time: ~15-20 mins. Please be seated in the chamber waiting area.
                      </Text>
                    </View>
                  </View>
                )}

                {/* All Appointments List */}
                <View style={styles.appointmentsListWrap}>
                  <Text style={styles.subSectionTitle}>All Booked Appointments ({appointments.length})</Text>

                  {appointments.length === 0 ? (
                    <View style={styles.emptyState}>
                      <Calendar size={36} color="#94A3B8" />
                      <Text style={styles.emptyTitle}>No appointments booked yet</Text>
                      <Text style={styles.emptySub}>
                        Choose a specialist doctor from the directory to reserve your chamber token
                      </Text>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => setActiveTab('find')}
                        style={styles.findDocsBtn}
                      >
                        <Text style={styles.findDocsBtnText}>Find Specialist Doctors</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    appointments.map((apt) => (
                      <View key={apt.id} style={styles.aptItemCard}>
                        <View style={styles.aptItemHeader}>
                          <View>
                            <Text style={styles.aptDocName}>{apt.doctorName}</Text>
                            <Text style={styles.aptDocSpec}>{apt.doctorSpecialty || 'Specialist'}</Text>
                          </View>
                          <View style={styles.tokenBadgeSmall}>
                            <Text style={styles.tokenBadgeSmallText}>Token #{apt.tokenNumber || 24}</Text>
                          </View>
                        </View>

                        <View style={styles.aptMetaLine}>
                          <Calendar size={12} color={colors.forestPrimary} />
                          <Text style={styles.aptMetaText}>{apt.date || 'Today'} • {apt.timeSlot || 'Chamber Evening'}</Text>
                        </View>

                        <View style={styles.aptMetaLine}>
                          <MapPin size={12} color="#D97706" />
                          <Text style={styles.aptMetaText} numberOfLines={1}>{apt.clinicName}</Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </View>
            )}
          </>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Booking Confirmation Modal */}
      <Modal
        visible={bookingModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setBookingModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Book Chamber Token</Text>
              <TouchableOpacity onPress={() => setBookingModalVisible(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {selectedDoctor && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Doctor Preview */}
                <View style={styles.modalDocRow}>
                  <Image source={{ uri: selectedDoctor.avatar }} style={styles.modalDocAvatar} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalDocName}>{selectedDoctor.name}</Text>
                    <Text style={styles.modalDocSpec}>{selectedDoctor.specialization}</Text>
                    <Text style={styles.modalDocClinic}>{selectedDoctor.clinicName}</Text>
                  </View>
                </View>

                {/* Consultation Fee */}
                <View style={styles.modalInfoLine}>
                  <Text style={styles.modalInfoLabel}>Consultation Fee</Text>
                  <Text style={styles.modalFeeText}>₹{selectedDoctor.fee || 500}</Text>
                </View>

                {/* Date & Slot */}
                <View style={styles.modalInfoLine}>
                  <Text style={styles.modalInfoLabel}>Chamber Date</Text>
                  <Text style={styles.modalInfoVal}>Today, 26 Nov 2026</Text>
                </View>

                <View style={styles.modalInfoLine}>
                  <Text style={styles.modalInfoLabel}>Time Slot</Text>
                  <Text style={styles.modalInfoVal}>{selectedSlot || selectedDoctor.nextAvailableSlot}</Text>
                </View>

                {/* Patient Information */}
                <View style={styles.patientInfoBox}>
                  <Text style={styles.patientBoxTitle}>Patient Details</Text>
                  <Text style={styles.patientBoxName}>{user?.fullName || user?.name || 'Registered Patient'}</Text>
                  <Text style={styles.patientBoxPhone}>{user?.phone || '+91 Mobile'}</Text>
                </View>

                {/* Confirm Button */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleConfirmBooking}
                  disabled={bookingLoading}
                  style={styles.confirmBookingBtn}
                >
                  {bookingLoading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <CheckCircle2 size={16} color="#FFFFFF" />
                      <Text style={styles.confirmBookingBtnText}>Confirm Chamber Token</Text>
                    </>
                  )}
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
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
  titleContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: '#EBF6EE',
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D4EAD9',
    marginBottom: 12,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 12,
  },
  tabBtnActive: {
    backgroundColor: colors.forestPrimary,
    shadowColor: '#075C40',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  tabBtnTextActive: {
    color: '#FFFFFF',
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 10,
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
  specialtyScroll: {
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  specialtyPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2EFE5',
  },
  specialtyPillActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  specialtyText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  specialtyTextActive: {
    color: '#FFFFFF',
  },
  doctorList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  doctorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  doctorTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  doctorAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  doctorDetails: {
    flex: 1,
  },
  doctorName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDark,
  },
  doctorSpecialty: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.forestPrimary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#D97706',
  },
  metaDot: {
    color: '#94A3B8',
  },
  experienceText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  feeBadge: {
    alignItems: 'flex-end',
  },
  feeLabel: {
    fontSize: 10,
    color: colors.textSecondary,
  },
  feeVal: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  chamberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },
  chamberText: {
    fontSize: 11.5,
    color: colors.textSecondary,
    flex: 1,
  },
  slotText: {
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  slotBold: {
    fontWeight: '800',
    color: '#B45309',
  },
  bookCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 12,
  },
  bookCtaText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  clinicCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E6ECE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  clinicImage: {
    width: '100%',
    height: 110,
  },
  clinicContent: {
    padding: 14,
  },
  clinicHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  clinicName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
    flex: 1,
  },
  clinicFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F2',
  },
  visitingDocsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  visitingDocsText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  viewChambersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  viewChambersText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  queueCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#D4EAD9',
    shadowColor: '#075C40',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
    marginBottom: 16,
  },
  queueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  pulseIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  queueLiveText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#16875B',
    letterSpacing: 0.5,
  },
  statusPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
  },
  queueDoctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  queueDoctorAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 10,
  },
  queueDoctorInfo: {
    flex: 1,
  },
  queueDocName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
  },
  queueDocSpecialty: {
    fontSize: 11.5,
    color: colors.forestPrimary,
    fontWeight: '600',
  },
  queueClinicText: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  queueNumbersBox: {
    flexDirection: 'row',
    backgroundColor: '#F3F9F5',
    borderRadius: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2EFE6',
    marginBottom: 12,
  },
  queueCol: {
    flex: 1,
    alignItems: 'center',
  },
  queueColLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.3,
  },
  queueMyToken: {
    fontSize: 26,
    fontWeight: '900',
    color: colors.forestPrimary,
    marginTop: 2,
  },
  queueServingToken: {
    fontSize: 26,
    fontWeight: '900',
    color: '#D97706',
    marginTop: 2,
  },
  queueDivider: {
    width: 1,
    backgroundColor: '#D4EAD9',
  },
  waitNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFBEB',
    padding: 10,
    borderRadius: 10,
  },
  waitNoticeText: {
    flex: 1,
    fontSize: 11,
    color: '#B45309',
    fontWeight: '600',
    lineHeight: 15,
  },
  appointmentsListWrap: {
    paddingHorizontal: 16,
  },
  subSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 10,
  },
  aptItemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 10,
  },
  aptItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  aptDocName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
  },
  aptDocSpec: {
    fontSize: 11.5,
    color: colors.forestPrimary,
    fontWeight: '600',
  },
  tokenBadgeSmall: {
    backgroundColor: '#EBF6EE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tokenBadgeSmallText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  aptMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  aptMetaText: {
    fontSize: 11.5,
    color: colors.textSecondary,
    flex: 1,
  },
  emptyState: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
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
    marginBottom: 14,
  },
  findDocsBtn: {
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  findDocsBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F2',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  modalDocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAF8',
    padding: 12,
    borderRadius: 14,
    marginBottom: 14,
  },
  modalDocAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  modalDocName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  modalDocSpec: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.forestPrimary,
  },
  modalDocClinic: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  modalInfoLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F2',
  },
  modalInfoLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  modalFeeText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  modalInfoVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textMain,
  },
  patientInfoBox: {
    backgroundColor: '#F0F8F2',
    padding: 12,
    borderRadius: 12,
    marginVertical: 14,
  },
  patientBoxTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.forestPrimary,
    letterSpacing: 0.3,
    marginBottom: 4,
  },
  patientBoxName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
  },
  patientBoxPhone: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
  confirmBookingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 6,
    marginBottom: 10,
  },
  confirmBookingBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
