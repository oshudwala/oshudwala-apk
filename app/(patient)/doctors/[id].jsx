import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Star,
  Clock,
  MapPin,
  Calendar,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import { doctorService } from '../../../src/services/api/doctorService';
import { appointmentService } from '../../../src/services/api/appointmentService';

export default function DoctorProfileScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [doctor, setDoctor] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookedToken, setBookedToken] = useState(null);

  useEffect(() => {
    doctorService.getDoctorById(id).then((doc) => {
      setDoctor(doc);
      if (doc) setSelectedSlot(doc.nextAvailableSlot);
    });
  }, [id]);

  if (!doctor) return null;

  const handleBook = async () => {
    try {
      const apt = await appointmentService.bookAppointment({
        doctorId: doctor.id,
        doctorName: doctor.name,
        doctorSpecialty: doctor.specialization,
        doctorAvatar: doctor.avatar,
        clinicName: doctor.clinicName,
        clinicAddress: doctor.clinicAddress,
        date: 'Today, 17 Nov 2026',
        timeSlot: selectedSlot,
        fee: doctor.fee,
      });
      setBookedToken(apt.tokenNumber);
      setBookingSuccess(true);
    } catch (e) {
      Alert.alert('Booking Error', 'Could not confirm appointment.');
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" />
      <Header />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 90 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        {/* Doctor Main Card */}
        <View style={styles.doctorCard}>
          <Image source={{ uri: doctor.avatar }} style={styles.doctorAvatar} />
          <Text style={styles.doctorName}>{doctor.name}</Text>
          <Text style={styles.doctorSpecialty}>{doctor.specialization}</Text>
          <Text style={styles.doctorDegree}>{doctor.degree}</Text>

          <View style={styles.metaRow}>
            <View style={styles.ratingBadge}>
              <Star size={13} color="#F59E0B" fill="#F59E0B" />
              <Text style={styles.ratingText}>
                {doctor.rating} ({doctor.reviewCount}+ reviews)
              </Text>
            </View>
            <View style={styles.expBadge}>
              <Text style={styles.expText}>{doctor.experienceYears} Years Exp.</Text>
            </View>
          </View>
        </View>

        {/* Chamber & Clinic Info */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeading}>Chamber & OPD Location</Text>
          <View style={styles.clinicRow}>
            <MapPin size={18} color={colors.forestPrimary} style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.clinicName}>{doctor.clinicName}</Text>
              <Text style={styles.clinicAddress}>{doctor.clinicAddress}</Text>
            </View>
          </View>
        </View>

        {/* Consultation Schedule */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeading}>Visiting Schedule</Text>
          <View style={styles.scheduleRow}>
            <Clock size={16} color={colors.forestPrimary} />
            <Text style={styles.scheduleText}>{doctor.availableTime}</Text>
          </View>
          <View style={styles.daysRow}>
            {doctor.availableDays.map((day, idx) => (
              <View key={idx} style={styles.dayChip}>
                <Text style={styles.dayText}>{day}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Doctor Bio */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeading}>About Specialist</Text>
          <Text style={styles.aboutText}>{doctor.about}</Text>
        </View>
      </ScrollView>

      {/* Bottom Booking Action */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View>
          <Text style={styles.feeLabel}>Consultation Fee</Text>
          <Text style={styles.feeVal}>₹{doctor.fee}</Text>
        </View>

        {bookingSuccess ? (
          <TouchableOpacity
            onPress={() => router.push('/(patient)/appointments')}
            style={styles.bookedBtn}
          >
            <CheckCircle2 size={16} color="#FFFFFF" />
            <Text style={styles.bookedBtnText}>Token: {bookedToken} (Track)</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={handleBook} style={styles.bookActionBtn}>
            <Calendar size={16} color="#FFFFFF" />
            <Text style={styles.bookActionText}>Book Chamber Token</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 90,
    backgroundColor: colors.surfaceBg,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  doctorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  doctorAvatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    marginBottom: 12,
  },
  doctorName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forestDark,
    textAlign: 'center',
  },
  doctorSpecialty: {
    fontSize: 13,
    color: colors.forestPrimary,
    fontWeight: '700',
    marginTop: 2,
  },
  doctorDegree: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF9C3',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A16207',
  },
  expBadge: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  expText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  cardHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 8,
  },
  clinicRow: {
    flexDirection: 'row',
    gap: 10,
  },
  clinicName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
  },
  clinicAddress: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 15,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  scheduleText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMain,
  },
  daysRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayChip: {
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
  dayText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  aboutText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E6EFE8',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 8,
  },
  feeLabel: {
    fontSize: 10,
    color: colors.textSecondary,
  },
  feeVal: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.forestDeep,
  },
  bookActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
  },
  bookActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  bookedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#16875B',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 16,
  },
  bookedBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
