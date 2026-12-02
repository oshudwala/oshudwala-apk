import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ArrowLeft, CheckCircle2, QrCode, AlertCircle, RefreshCw } from 'lucide-react-native';
import colors from '../../src/theme/colors';
import useRiderStore from '../../src/store/useRiderStore';
import { riderService } from '../../src/services/api/riderService';

export default function QrScannerScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const { activeDelivery, updateDeliveryStatus } = useRiderStore();

  const [scanned, setScanned] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleBarcodeScanned = async ({ type, data }) => {
    if (scanned || verifying || verifiedSuccess) return;
    setScanned(true);
    setVerifying(true);
    setErrorMessage(null);

    try {
      const res = await riderService.verifyPickupQr(data, activeDelivery?.id || 'RD-9021');
      if (res.verified) {
        setVerifiedSuccess(true);
        if (activeDelivery) {
          updateDeliveryStatus(activeDelivery.id, 'IN_TRANSIT');
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Verification failed. Please scan an authentic package QR code.');
    } finally {
      setVerifying(false);
    }
  };

  const handleSimulateScan = () => {
    // Quick test trigger for dev emulators without physical cameras
    handleBarcodeScanned({
      type: 'qr',
      data: activeDelivery?.pickupQrToken || 'OSH-QR-7821-DURGAPUR',
    });
  };

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.forestPrimary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <QrCode size={56} color={colors.forestPrimary} />
        <Text style={styles.permissionTitle}>Camera Access Required</Text>
        <Text style={styles.permissionSub}>
          Oshud Wala requires camera permission to scan dispatch QR codes at the pickup pharmacy.
        </Text>
        <TouchableOpacity onPress={requestPermission} style={styles.grantBtn}>
          <Text style={styles.grantBtnText}>Grant Camera Permission</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()} style={styles.cancelBtn}>
          <Text style={styles.cancelBtnText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Scan Pharmacy QR</Text>
          <Text style={styles.headerSub}>
            {activeDelivery?.pickupPharmacy || 'Pharmacy Dispatch Counter'}
          </Text>
        </View>
        <View style={{ width: 22 }} />
      </View>

      {/* Camera Viewfinder */}
      <View style={styles.cameraWrapper}>
        <CameraView
          style={StyleSheet.absoluteFillObject}
          facing="back"
          barcodeScannerSettings={{
            barcodeTypes: ['qr'],
          }}
          onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
        />

        {/* Viewfinder Target Reticle */}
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
      </View>

      {/* Bottom Instructions or Result State */}
      <View style={styles.bottomSheet}>
        {verifiedSuccess ? (
          <View style={styles.successBox}>
            <CheckCircle2 size={38} color="#16875B" />
            <Text style={styles.successTitle}>Pickup Verified!</Text>
            <Text style={styles.successSub}>
              Order #{activeDelivery?.orderNumber || 'OSH-2026-7821'} collected. You may now proceed to customer dropoff.
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.replace('/(rider)/navigation')}
              style={styles.proceedBtn}
            >
              <Text style={styles.proceedBtnText}>Start Navigation</Text>
            </TouchableOpacity>
          </View>
        ) : errorMessage ? (
          <View style={styles.errorBox}>
            <AlertCircle size={32} color="#EF4444" />
            <Text style={styles.errorTitle}>Scan Error</Text>
            <Text style={styles.errorSub}>{errorMessage}</Text>
            <TouchableOpacity
              onPress={() => {
                setScanned(false);
                setErrorMessage(null);
              }}
              style={styles.retryBtn}
            >
              <RefreshCw size={14} color="#FFFFFF" />
              <Text style={styles.retryBtnText}>Scan Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.instructionsBox}>
            <Text style={styles.instructTitle}>Point camera at pharmacy bag QR</Text>
            <Text style={styles.instructSub}>
              Align the barcode inside the square frame to verify collection with the pharmacy server.
            </Text>

            {/* Dev Simulator Trigger Button */}
            <TouchableOpacity onPress={handleSimulateScan} style={styles.devSimulateBtn}>
              <Text style={styles.devSimulateText}>Simulate Authentic QR Scan</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.forestDeep,
    marginTop: 16,
    marginBottom: 6,
  },
  permissionSub: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
  },
  grantBtn: {
    backgroundColor: colors.forestPrimary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 16,
    marginBottom: 12,
  },
  grantBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  cancelBtn: {
    padding: 10,
  },
  cancelBtnText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 54,
    paddingBottom: 14,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  backBtn: {
    padding: 4,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  headerSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  cameraWrapper: {
    flex: 1,
    position: 'relative',
  },
  reticleOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  reticleBox: {
    width: 250,
    height: 250,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderColor: '#22C55E',
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
  },
  verifyingOverlay: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
  },
  verifyingText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
  },
  bottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
  },
  instructionsBox: {
    alignItems: 'center',
  },
  instructTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDark,
  },
  instructSub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  devSimulateBtn: {
    backgroundColor: colors.mintSoft,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
  devSimulateText: {
    color: colors.forestPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  successBox: {
    alignItems: 'center',
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#16875B',
    marginTop: 8,
  },
  successSub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 16,
  },
  proceedBtn: {
    backgroundColor: colors.forestPrimary,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
  },
  proceedBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  errorBox: {
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#EF4444',
    marginTop: 8,
  },
  errorSub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EF4444',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
