import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Linking,
  Animated,
  Easing,
  Dimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  ArrowLeft,
  CheckCircle2,
  QrCode,
  AlertCircle,
  RefreshCw,
  Flashlight,
  PackageCheck,
  Settings,
  ShieldCheck,
  Store,
  KeyRound,
} from 'lucide-react-native';
import colors from '../src/theme/colors';
import useRiderStore from '../src/store/useRiderStore';
import { riderService } from '../src/services/api/riderService';

const BARCODE_SETTINGS = { barcodeTypes: ['qr'] };
const SCREEN_WIDTH = Dimensions.get('window').width;
const VIEWFINDER_SIZE = Math.min(SCREEN_WIDTH - 56, 296);

/**
 * Strictly validates that scanned QR text is an authentic OshudWala Pharmacy Pickup QR
 * (never arbitrary URLs, UPI codes, random barcodes, or non-pickup text).
 */
const parseAndValidatePickupQr = (rawValue, targetDelivery) => {
  const raw = String(rawValue || '').trim();
  if (!raw || raw.length < 10) {
    return {
      ok: false,
      error: 'Invalid QR code. Point camera directly at the Pharmacy Pickup QR.',
    };
  }

  if (/^(https?:\/\/|upi:\/\/|wifi:|mailto:|tel:|begin:)/i.test(raw)) {
    return {
      ok: false,
      error: 'Wrong QR type detected. Only OshudWala Pharmacy Pickup QR codes are accepted.',
    };
  }

  let token = raw;
  let parsedOrderId = '';
  let parsedOrderNumber = '';

  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const parsed = JSON.parse(raw);
      token = String(parsed?.qrToken || parsed?.token || '').trim();
      parsedOrderId = String(parsed?.orderId || '').trim();
      parsedOrderNumber = String(parsed?.orderNumber || '').trim();
    } catch {
      return {
        ok: false,
        error: 'Corrupted QR payload. Scan the live QR shown on the Pharmacy screen.',
      };
    }
  }

  const isValidPickupFormat = /^QR-[A-Za-z0-9-]{10,}$/i.test(token);
  if (!isValidPickupFormat) {
    return {
      ok: false,
      error:
        'Unrecognized QR code. Ensure you scan the Pharmacy Pickup QR token (starts with QR-).',
    };
  }

  if (targetDelivery && (parsedOrderId || parsedOrderNumber)) {
    const matchesId =
      parsedOrderId &&
      (parsedOrderId === targetDelivery.orderId || parsedOrderId === targetDelivery.id);
    const matchesNumber =
      parsedOrderNumber && parsedOrderNumber === targetDelivery.orderNumber;

    if (!matchesId && !matchesNumber) {
      return {
        ok: false,
        error: `Wrong Order QR! This QR is for ${
          parsedOrderNumber || parsedOrderId
        }, not ${targetDelivery.orderNumber || 'the selected order'}.`,
      };
    }
  }

  return {
    ok: true,
    token,
    parsedOrderId,
    parsedOrderNumber,
  };
};

export default function RiderPickupQrScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const [permission, requestPermission] = useCameraPermissions();
  const { activeDelivery, deliveries, loadDeliveries } = useRiderStore();

  const isFocusedRef = useRef(true);
  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      return () => {
        isFocusedRef.current = false;
      };
    }, [])
  );

  const targetDelivery = useMemo(() => {
    const paramDelId = params?.deliveryId ? String(params.deliveryId) : '';
    const paramOrderId = params?.orderId ? String(params.orderId) : '';
    const paramOrderNum = params?.orderNumber ? String(params.orderNumber) : '';
    if (paramDelId || paramOrderId || paramOrderNum) {
      const matched = deliveries.find(
        (d) =>
          (paramDelId && (d.deliveryId === paramDelId || d.id === paramDelId)) ||
          (paramOrderId && d.orderId === paramOrderId) ||
          (paramOrderNum && d.orderNumber === paramOrderNum)
      );
      if (matched) return matched;
    }
    return activeDelivery || null;
  }, [params, deliveries, activeDelivery]);

  const [scanned, setScanned] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifiedData, setVerifiedData] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraKey, setCameraKey] = useState(1);
  const [manualToken, setManualToken] = useState('');
  const [torchOn, setTorchOn] = useState(false);

  const scanLockRef = useRef(false);
  const scannedRef = useRef(false);
  const hasAutoRequestedRef = useRef(false);

  // Smooth animated scan beam inside the camera viewfinder
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scanLineAnim]);

  const scanLineTranslateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, VIEWFINDER_SIZE - 24],
  });

  // Auto-request OS camera permission on mount
  useEffect(() => {
    if (
      permission &&
      !permission.granted &&
      permission.canAskAgain &&
      !hasAutoRequestedRef.current
    ) {
      hasAutoRequestedRef.current = true;
      requestPermission().catch(() => {});
    }
  }, [permission, requestPermission]);

  const submitQrToken = useCallback(
    async (rawValue) => {
      if (scanLockRef.current || verifying || verifiedData) return;

      const check = parseAndValidatePickupQr(rawValue, targetDelivery);
      if (!check.ok) {
        scannedRef.current = true;
        setScanned(true);
        setErrorMessage(check.error);
        return;
      }

      scanLockRef.current = true;
      scannedRef.current = true;
      setScanned(true);
      setVerifying(true);
      setErrorMessage(null);

      try {
        const result = await riderService.scanPickupQr(check.token);
        const ordersList = Array.isArray(result?.orders) ? result.orders : [];

        if (targetDelivery && ordersList.length > 0) {
          const matched = ordersList.some(
            (o) =>
              o.id === targetDelivery.orderId ||
              o.orderNumber === targetDelivery.orderNumber
          );
          if (!matched) {
            setErrorMessage(
              `Pickup token verified a different parcel (${
                ordersList[0]?.orderNumber || 'other batch'
              }), not ${targetDelivery.orderNumber}.`
            );
            return;
          }
        }

        await loadDeliveries();
        setVerifiedData(result || { verified: true, orders: ordersList });
      } catch (err) {
        setErrorMessage(
          err?.response?.data?.message ||
            err?.message ||
            'Verification denied: Invalid, expired, or unauthorized Pharmacy Pickup QR.'
        );
      } finally {
        setVerifying(false);
        scanLockRef.current = false;
      }
    },
    [targetDelivery, verifying, verifiedData, loadDeliveries]
  );

  // Stable callback keeps CameraX bound continuously without restarting
  const handleBarcodeScanned = useCallback(
    (event) => {
      if (
        !event?.data ||
        !isFocusedRef.current ||
        scanLockRef.current ||
        scannedRef.current
      ) {
        return;
      }
      submitQrToken(event.data);
    },
    [submitQrToken]
  );

  const handleResetScan = () => {
    scanLockRef.current = false;
    scannedRef.current = false;
    setScanned(false);
    setErrorMessage(null);
  };

  const handleRestartCamera = () => {
    setCameraError('');
    setCameraReady(false);
    setCameraKey((k) => k + 1);
  };

  const handleDone = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(rider)/assigned-orders');
    }
  };

  const showLiveCamera = Boolean(permission?.granted && !verifiedData && !cameraError);

  return (
    <View style={styles.screen}>
      {/* Top Dark Courier Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 42) }]}>
        <TouchableOpacity onPress={handleDone} style={styles.headerBtn} activeOpacity={0.8}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.headerBadgeRow}>
            <ShieldCheck size={14} color="#6EE7B7" />
            <Text style={styles.headerTitle}>Pickup Verification</Text>
          </View>
          <Text style={styles.headerSub} numberOfLines={1}>
            Scan sealed bag QR from Pharmacy desk
          </Text>
        </View>
        <View style={styles.headerRightGroup}>
          <TouchableOpacity
            onPress={handleRestartCamera}
            style={styles.headerBtn}
            activeOpacity={0.8}
          >
            <RefreshCw size={16} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTorchOn((v) => !v)}
            style={[styles.headerBtn, torchOn && styles.headerBtnActive]}
            activeOpacity={0.8}
          >
            <Flashlight size={17} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content Area — Dark Slate-Forest Delivery Theme (Never white void) */}
      <ScrollView
        contentContainerStyle={styles.scrollStage}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        {/* Order Context Strip */}
        {targetDelivery && (
          <View style={styles.orderStrip}>
            <View style={styles.orderStripIcon}>
              <Store size={16} color="#6EE7B7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderStripTitle} numberOfLines={1}>
                {targetDelivery.pickupPharmacy}
              </Text>
              <Text style={styles.orderStripSub} numberOfLines={1}>
                {targetDelivery.orderNumber} • ₹
                {Number(targetDelivery.orderAmount || 0).toFixed(2)} (
                {targetDelivery.paymentMethod || 'COD'})
              </Text>
            </View>
            <View style={styles.liveChip}>
              <View
                style={[
                  styles.liveDot,
                  { backgroundColor: cameraReady ? '#34D399' : '#FBBF24' },
                ]}
              />
              <Text style={styles.liveChipTxt}>
                {verifiedData ? 'VERIFIED' : cameraReady ? 'CAM LIVE' : 'INIT'}
              </Text>
            </View>
          </View>
        )}

        {/* Dedicated Framed Camera Box — Fixed Square Aspect guarantees pointer stays locked ON camera */}
        <View style={styles.viewfinderSection}>
          <View style={styles.viewfinderFrame}>
            {!permission ? (
              <View style={styles.insideStateCard}>
                <ActivityIndicator size="large" color="#6EE7B7" />
                <Text style={styles.insideStateTitle}>Requesting Camera...</Text>
              </View>
            ) : showLiveCamera ? (
              <View style={styles.cameraBox}>
                <CameraView
                  key={cameraKey}
                  style={styles.cameraView}
                  facing="back"
                  enableTorch={torchOn}
                  barcodeScannerSettings={BARCODE_SETTINGS}
                  onCameraReady={() => setCameraReady(true)}
                  onMountError={(e) =>
                    setCameraError(
                      e?.message || 'Camera preview failed to start on this device.'
                    )
                  }
                  onBarcodeScanned={handleBarcodeScanned}
                />

                {/* Pointer / Corner Reticle + Animated Scan Beam locked INSIDE the camera frame */}
                <View style={styles.reticleOverlay} pointerEvents="none">
                  <View style={[styles.corner, styles.topLeft]} />
                  <View style={[styles.corner, styles.topRight]} />
                  <View style={[styles.corner, styles.bottomLeft]} />
                  <View style={[styles.corner, styles.bottomRight]} />

                  {!scanned && !verifying && (
                    <Animated.View
                      style={[
                        styles.scanBeam,
                        { transform: [{ translateY: scanLineTranslateY }] },
                      ]}
                    />
                  )}

                  {verifying ? (
                    <View style={styles.centerStatusBadge}>
                      <ActivityIndicator size="large" color="#FFFFFF" />
                      <Text style={styles.centerStatusTxt}>Authenticating...</Text>
                    </View>
                  ) : !cameraReady ? (
                    <View style={styles.centerStatusBadge}>
                      <ActivityIndicator size="small" color="#6EE7B7" />
                      <Text style={styles.centerStatusTxt}>Starting camera...</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : verifiedData ? (
              <View style={styles.insideStateCard}>
                <View style={styles.verifiedBadgeCircle}>
                  <PackageCheck size={42} color="#6EE7B7" />
                </View>
                <Text style={styles.insideStateTitle}>Parcel Verified</Text>
                <Text style={styles.insideStateSub}>
                  {targetDelivery?.orderNumber ||
                    verifiedData?.orders?.[0]?.orderNumber ||
                    ''}{' '}
                  is now Out for Delivery
                </Text>
              </View>
            ) : (
              <View style={styles.insideStateCard}>
                <QrCode size={44} color="#6EE7B7" />
                <Text style={styles.insideStateTitle}>
                  {cameraError ? 'Camera Error' : 'Camera Access Required'}
                </Text>
                <Text style={styles.insideStateSub}>
                  {cameraError ||
                    'Allow camera permission to scan the Pharmacy Pickup QR code.'}
                </Text>

                {cameraError ? (
                  <TouchableOpacity onPress={handleRestartCamera} style={styles.grantBtn}>
                    <RefreshCw size={14} color="#FFFFFF" />
                    <Text style={styles.grantBtnText}>Retry Camera</Text>
                  </TouchableOpacity>
                ) : !permission.granted && permission.canAskAgain ? (
                  <TouchableOpacity onPress={requestPermission} style={styles.grantBtn}>
                    <Text style={styles.grantBtnText}>Allow Camera Access</Text>
                  </TouchableOpacity>
                ) : !permission.granted ? (
                  <TouchableOpacity
                    onPress={() => Linking.openSettings()}
                    style={styles.grantBtn}
                  >
                    <Settings size={14} color="#FFFFFF" />
                    <Text style={styles.grantBtnText}>Open App Settings</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}
          </View>

          <Text style={styles.viewfinderCaption}>
            {verifiedData
              ? 'Verification complete — ready for dispatch'
              : scanned
              ? 'QR captured — verify result below'
              : 'Align the Pharmacy QR inside the glowing corners'}
          </Text>
        </View>
      </ScrollView>

      {/* Clean White Floating Bottom Sheet */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <View
          style={[
            styles.bottomSheet,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
        >
          {verifiedData ? (
            <View style={styles.successBox}>
              <CheckCircle2 size={32} color="#047857" />
              <Text style={styles.successTitle}>Pickup Authenticated!</Text>
              <Text style={styles.successSub}>
                Handover verified with Pharmacy dispatch. Proceed to customer dropoff.
              </Text>

              {Array.isArray(verifiedData?.orders?.[0]?.items) &&
                verifiedData.orders[0].items.length > 0 && (
                  <ScrollView style={styles.verifiedItemsBox}>
                    {verifiedData.orders[0].items.map((it, i) => (
                      <Text key={it.id || i} style={styles.verifiedItemLine}>
                        • {it.name || it.nameSnapshot} × {it.quantity || 1}
                      </Text>
                    ))}
                  </ScrollView>
                )}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleDone}
                style={styles.proceedBtn}
              >
                <Text style={styles.proceedBtnText}>Proceed to Delivery</Text>
              </TouchableOpacity>
            </View>
          ) : errorMessage ? (
            <View style={styles.errorBox}>
              <AlertCircle size={28} color="#DC2626" />
              <Text style={styles.errorTitle}>Invalid Pickup QR</Text>
              <Text style={styles.errorSub}>{errorMessage}</Text>
              <TouchableOpacity onPress={handleResetScan} style={styles.retryBtn}>
                <RefreshCw size={14} color="#FFFFFF" />
                <Text style={styles.retryBtnText}>Scan Correct QR Again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.instructionsBox}>
              <View style={styles.manualTitleRow}>
                <KeyRound size={15} color={colors.forestPrimary} />
                <Text style={styles.instructTitle}>Manual Pickup Token Entry</Text>
              </View>
              <Text style={styles.instructSub}>
                If the pharmacy counter provides a printed token code, enter it below (QR-...).
              </Text>
              <View style={styles.manualRow}>
                <TextInput
                  style={styles.manualInput}
                  placeholder="Enter pickup token (QR-...)..."
                  placeholderTextColor={colors.textMuted}
                  value={manualToken}
                  onChangeText={setManualToken}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  onPress={() => submitQrToken(manualToken)}
                  disabled={verifying || !manualToken.trim()}
                  style={[
                    styles.manualBtn,
                    (!manualToken.trim() || verifying) && { opacity: 0.55 },
                  ]}
                >
                  <Text style={styles.manualBtnText}>Verify</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#061A14' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    paddingHorizontal: 14,
    backgroundColor: '#092F25',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(110, 231, 183, 0.14)',
    gap: 8,
  },
  headerRightGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnActive: { backgroundColor: '#059669' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  headerTitle: { fontSize: 15.5, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 11, color: '#A7F3D0', marginTop: 2 },
  scrollStage: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  orderStrip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.2)',
    borderRadius: 16,
    padding: 12,
  },
  orderStripIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(110, 231, 183, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderStripTitle: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  orderStripSub: { fontSize: 11.5, color: '#A7F3D0', marginTop: 1 },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveChipTxt: { fontSize: 9.5, fontWeight: '800', color: '#ECFDF5', letterSpacing: 0.4 },
  viewfinderSection: {
    alignItems: 'center',
    gap: 12,
  },
  viewfinderFrame: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(110, 231, 183, 0.45)',
    backgroundColor: '#0A271E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraBox: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    position: 'relative',
    backgroundColor: 'transparent',
  },
  cameraView: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
  },
  reticleOverlay: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    bottom: 14,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: { position: 'absolute', width: 32, height: 32, borderColor: '#34D399' },
  topLeft: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 },
  topRight: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 },
  scanBeam: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: '#34D399',
    shadowColor: '#34D399',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  centerStatusBadge: {
    backgroundColor: 'rgba(9, 47, 37, 0.85)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    gap: 6,
  },
  centerStatusTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  viewfinderCaption: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A7F3D0',
    textAlign: 'center',
  },
  insideStateCard: {
    alignItems: 'center',
    padding: 20,
    gap: 8,
  },
  verifiedBadgeCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(110, 231, 183, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  insideStateTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  insideStateSub: { fontSize: 12, color: '#D1FAE5', textAlign: 'center', lineHeight: 17 },
  grantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 6,
  },
  grantBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  bottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 14,
  },
  successBox: { alignItems: 'center', gap: 7 },
  successTitle: { fontSize: 17.5, fontWeight: '800', color: colors.forestDeep },
  successSub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  verifiedItemsBox: {
    width: '100%',
    maxHeight: 88,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 10,
  },
  verifiedItemLine: { fontSize: 12, color: colors.textMain, fontWeight: '600', marginBottom: 3 },
  proceedBtn: {
    width: '100%',
    backgroundColor: colors.forestPrimary,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  proceedBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  errorBox: { alignItems: 'center', gap: 7 },
  errorTitle: { fontSize: 16, fontWeight: '800', color: '#B91C1C' },
  errorSub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center', lineHeight: 17 },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 4,
  },
  retryBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  instructionsBox: { gap: 6 },
  manualTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  instructTitle: { fontSize: 14, fontWeight: '800', color: colors.forestDeep },
  instructSub: { fontSize: 11.5, color: colors.textSecondary, lineHeight: 16 },
  manualRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  manualInput: {
    flex: 1,
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.textMain,
  },
  manualBtn: {
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 16,
    borderRadius: 12,
    justifyContent: 'center',
  },
  manualBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
