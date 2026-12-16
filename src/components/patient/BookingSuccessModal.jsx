import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Pressable,
} from 'react-native';
import { CheckCircle2, Calendar, Building2, Stethoscope, User, Clock } from 'lucide-react-native';
import colors from '../../theme/colors';

/**
 * Appointment Booking Confirmation Popup matching WebApp BookAppointmentPage confirmation details.
 */
export default function BookingSuccessModal({
  visible,
  booking,
  onClose,
  onViewAppointments,
}) {
  if (!visible || !booking) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
            {/* Top Emerald Celebration Header */}
            <View style={styles.heroBanner}>
              <View style={styles.checkCircle}>
                <CheckCircle2 size={32} color="#FFFFFF" />
              </View>
              <Text style={styles.heroTitle}>Appointment Confirmed!</Text>
              <Text style={styles.heroSub}>
                Your appointment is booked and your live serial token has been generated.
              </Text>
            </View>

            {/* Dark Forest Token Pass Strip */}
            <View style={styles.tokenStrip}>
              <View>
                <Text style={styles.tokenEyebrow}>LIVE SERIAL TOKEN</Text>
                <Text style={styles.tokenNumber}>{booking.tokenNumber}</Text>
              </View>
              <View style={styles.waitBadge}>
                <Text style={styles.waitLabel}>EST. QUEUE WAIT</Text>
                <Text style={styles.waitVal}>{booking.estimatedWait || 'Next in line'}</Text>
              </View>
            </View>

            {/* Details Grid */}
            <View style={styles.body}>
              <View style={styles.detailRow}>
                <View style={styles.detailCol}>
                  <View style={styles.labelRow}>
                    <Stethoscope size={11} color={colors.forestPrimary} />
                    <Text style={styles.fieldLabel}>DOCTOR</Text>
                  </View>
                  <Text style={styles.fieldTitle} numberOfLines={2}>
                    {booking.doctorName}
                  </Text>
                  {!!booking.doctorSpecialization && (
                    <Text style={styles.fieldAccent} numberOfLines={2}>
                      {booking.doctorSpecialization}
                    </Text>
                  )}
                </View>

                <View style={styles.detailCol}>
                  <View style={styles.labelRow}>
                    <Building2 size={11} color={colors.forestPrimary} />
                    <Text style={styles.fieldLabel}>CLINIC / CHAMBER</Text>
                  </View>
                  <Text style={styles.fieldTitle} numberOfLines={2}>
                    {booking.clinicName}
                  </Text>
                  {!!booking.clinicAddress && (
                    <Text style={styles.fieldMuted} numberOfLines={2}>
                      {booking.clinicAddress}
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.detailRow}>
                <View style={styles.detailCol}>
                  <View style={styles.labelRow}>
                    <Calendar size={11} color={colors.forestPrimary} />
                    <Text style={styles.fieldLabel}>DATE &amp; SLOT</Text>
                  </View>
                  <Text style={styles.fieldTitle}>{booking.date}</Text>
                  {!!booking.slotTime && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      <Clock size={11} color="#047857" />
                      <Text style={styles.fieldAccent}>{booking.slotTime}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.detailCol}>
                  <View style={styles.labelRow}>
                    <User size={11} color={colors.forestPrimary} />
                    <Text style={styles.fieldLabel}>PATIENT</Text>
                  </View>
                  <Text style={styles.fieldTitle} numberOfLines={1}>
                    {booking.patientName}
                  </Text>
                  {!!booking.patientPhone && (
                    <Text style={styles.fieldMuted}>{booking.patientPhone}</Text>
                  )}
                </View>
              </View>

              {/* Fee & Reference Footer */}
              <View style={styles.feeStrip}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.feeText}>
                    Consultation Fee: {booking.fee || 'At Clinic'}
                  </Text>
                  <Text style={styles.feeSub}>
                    Pay directly at the clinic counter during check-in.
                  </Text>
                </View>
                {!!booking.id && (
                  <View style={styles.refPill}>
                    <Text style={styles.refTxt}>
                      Ref: {String(booking.id).slice(-8).toUpperCase()}
                    </Text>
                  </View>
                )}
              </View>

              {/* Action Buttons */}
              <View style={styles.actionsRow}>
                {typeof onViewAppointments === 'function' && (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={onViewAppointments}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnTxt}>View My Appointments</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={onClose}
                  style={styles.secondaryBtn}
                >
                  <Text style={styles.secondaryBtnTxt}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 35, 25, 0.56)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    maxHeight: '88%',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    elevation: 12,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
  },
  heroBanner: {
    backgroundColor: '#10B981',
    paddingVertical: 18,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 6,
  },
  checkCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  heroSub: {
    fontSize: 12,
    color: '#ECFDF5',
    textAlign: 'center',
    lineHeight: 17,
  },
  tokenStrip: {
    backgroundColor: '#064E3B',
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tokenEyebrow: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#6EE7B7',
    letterSpacing: 0.7,
  },
  tokenNumber: {
    fontSize: 30,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 1,
  },
  waitBadge: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'flex-end',
  },
  waitLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D1FAE5',
  },
  waitVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#6EE7B7',
    marginTop: 2,
  },
  body: {
    padding: 16,
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    gap: 10,
  },
  detailCol: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  fieldLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.4,
  },
  fieldTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  fieldAccent: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
    marginTop: 2,
  },
  fieldMuted: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 15,
  },
  feeStrip: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  feeText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
  },
  feeSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
  refPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  refTxt: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  secondaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  secondaryBtnTxt: {
    color: colors.forestDark,
    fontSize: 12.5,
    fontWeight: '800',
  },
});
