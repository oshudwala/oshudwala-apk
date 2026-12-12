import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ArrowLeft, CheckCircle2, QrCode, AlertCircle, RefreshCw } from 'lucide-react-native';
import colors from '../../src/theme/colors';
import useRiderStore from '../../src/store/useRiderStore';
import { riderService } from '../../src/services/api/riderService';

export default function QrScannerScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const { activeDelivery, loadDeliveries } = useRiderStore();

  const [scanned, setScanned] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [manualToken, setManualToken] = useState('');

  const submitQrToken = async (qrToken) => {
    const clean = String(qrToken || '').trim();
    if (!clean || clean.length < 4) {
      setErrorMessage('Please enter or scan a valid pickup QR token.');
      return;
    }
    setScanned(true);
    setVerifying(true);
    setErrorMessage(null);

    try {
      await riderService.scanPickupQr(clean);
      await loadDeliveries();
      setVerifiedSuccess(true);
    } catch (err) {
      setErrorMessage(
        err?.message || 'Verification failed. Please scan an authentic pharmacy pickup QR code.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleBarcodeScanned = ({ data }) => {
    if (scanned || verifying || verifiedSuccess) return;
    submitQrToken(data);
  };

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.forestPrimary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Scan Pharmacy Pickup QR</Text>
          <Text style={styles.headerSub}>
            {activeDelivery?.pickupPharmacy || 'Pharmacy Dispatch Counter'}
          </Text>
        </View>
        <View style={{ width: 22 }} />
      </View>

      {/* Camera Viewfinder or Permission Card */}
      <View style={styles.cameraWrapper}>
        {permission.granted ? (
          <>
            <CameraView
              style={StyleSheet.absoluteFillObject}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
            />
            <View style={styles.reticleOverlay}>
              <View style={styles.reticleBox}>
                <View style={[styles.corner, styles.topLeft]} />
                <View style={[styles.corner, styles.topRight]} />
                <View style={[styles.corner, styles.bottomLeft]} />
                <View style={[styles.corner, styles.bottomRight]} />
                {verifying && (
                  <View style={styles.verifyingOverlay}>
                    <ActivityIndicator size="large" color="#FFFFFF" />
                    <Text style={styles.verifyingText}>Verifying with dispatch...</Text>
                  </View>
                )}
              </View>
            </View>
          </>
        ) : (
          <View style={styles.permCard}>
            <QrCode size={48} color="#34D399" />
            <Text style={styles.permTitle}>Camera Permission Needed</Text>
            <Text style={styles.permSub}>
              Grant camera access to scan pharmacy QR codes, or enter the pickup token below.
            </Text>
            <TouchableOpacity onPress={requestPermission} style={styles.grantBtn}>
              <Text style={styles.grantBtnText}>Allow Camera Access</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Bottom Sheet */}
      <View style={styles.bottomSheet}>
        {verifiedSuccess ? (
          <View style={styles.successBox}>
            <CheckCircle2 size={38} color="#16875B" />
            <Text style={styles.successTitle}>Pickup Verified!</Text>
            <Text style={styles.successSub}>
              {activeDelivery?.orderNumber
                ? `Order #${activeDelivery.orderNumber} marked Out for Delivery.`
                : 'Handover confirmed. Proceed to customer dropoff.'}
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.replace('/(rider)/assigned-orders')}
              style={styles.proceedBtn}
            >
              <Text style={styles.proceedBtnText}>Go to Active Deliveries</Text>
            </TouchableOpacity>
          </View>
        ) : errorMessage ? (
          <View style={styles.errorBox}>
            <AlertCircle size={32} color="#EF4444" />
            <Text style={styles.errorTitle}>Verification Failed</Text>
            <Text style={styles.errorSub}>{errorMessage}</Text>
            <TouchableOpacity
              onPress={() => {
                setScanned(false);
                setErrorMessage(null);
              }}
              style={styles.retryBtn}
            >
              <RefreshCw size={14} color="#FFFFFF" />
              <Text style={styles.retryBtnText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.instructionsBox}>
            <Text style={styles.instructTitle}>Scan QR or Enter Pickup Token</Text>
            <Text style={styles.instructSub}>
              Point camera at pharmacy bag QR or type the dispatch code shown at the counter.
            </Text>
            <View style={styles.manualRow}>
              <TextInput
                style={styles.manualInput}
                placeholder="Enter QR token code..."
                value={manualToken}
                onChangeText={setManualToken}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => submitQrToken(manualToken)}
                disabled={verifying}
                style={styles.manualBtn}
              >
                <Text style={styles.manualBtnText}>Verify</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 48,
    paddingBottom: 14,
    paddingHorizontal: 16,
    backgroundColor: colors.forestDark,
  },
  backBtn: { padding: 4 },
  headerCenter: { alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 11.5, color: '#A7F3D0', marginTop: 1 },
  cameraWrapper: { flex: 1, position: 'relative', justifyContent: 'center' },
  reticleOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  reticleBox: { width: 230, height: 230, position: 'relative', justifyContent: 'center', alignItems: 'center' },
  corner: { position: 'absolute', width: 28, height: 28, borderColor: '#34D399' },
  topLeft: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 12 },
  topRight: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 12 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 12 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 12 },
  verifyingOverlay: {
    backgroundColor: 'rgba(0,0,0,0.65)',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    gap: 8,
  },
  verifyingText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  permCard: { alignItems: 'center', padding: 24, gap: 10 },
  permTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  permSub: { fontSize: 12, color: '#CBD5E1', textAlign: 'center' },
  grantBtn: {
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 6,
  },
  grantBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  bottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
  },
  successBox: { alignItems: 'center', gap: 8 },
  successTitle: { fontSize: 18, fontWeight: '800', color: colors.forestDeep },
  successSub: { fontSize: 12.5, color: colors.textSecondary, textAlign: 'center' },
  proceedBtn: {
    width: '100%',
    backgroundColor: colors.forestPrimary,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  proceedBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  errorBox: { alignItems: 'center', gap: 8 },
  errorTitle: { fontSize: 16, fontWeight: '800', color: '#B91C1C' },
  errorSub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 4,
  },
  retryBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  instructionsBox: { gap: 8 },
  instructTitle: { fontSize: 15, fontWeight: '800', color: colors.forestDeep },
  instructSub: { fontSize: 12, color: colors.textSecondary },
  manualRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  manualInput: {
    flex: 1,
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  manualBtn: {
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 16,
    borderRadius: 12,
    justifyContent: 'center',
  },
  manualBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
