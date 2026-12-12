import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  TextInput,
  Modal,
  Linking,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  FileText,
  CheckCircle2,
  XCircle,
  Plus,
  Minus,
  Trash2,
  Search,
  ZoomIn,
  ZoomOut,
  RotateCw,
  X,
  User,
  Phone,
  PhoneCall,
  MapPin,
  RefreshCw,
  Tag,
  Truck,
  Store,
  AlertCircle,
  ExternalLink,
  Pill,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import pharmacyWorkspaceApi, {
  PACKAGING_FEE,
  calculatePlatformFee,
  calculateDeliveryFee,
} from '../../src/services/api/pharmacyWorkspace.api';
import colors from '../../src/theme/colors';

const isUuid = (val) =>
  typeof val === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val);

const REJECTED_RETENTION_MS = 24 * 60 * 60 * 1000;

const getPlatformTierLabel = (amount) => {
  if (amount <= 0) return '₹0';
  if (amount < 1000) return 'Order < ₹1000 (₹9)';
  if (amount < 2000) return 'Order < ₹2000 (₹12)';
  if (amount < 3000) return 'Order < ₹3000 (₹15)';
  if (amount < 4000) return 'Order < ₹4000 (₹20)';
  if (amount < 5000) return 'Order < ₹5000 (₹25)';
  return 'Order ₹5000+ (₹30)';
};

export default function PharmacyPrescriptionsScreen() {
  const params = useLocalSearchParams();
  const [prescriptions, setPrescriptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [queueTab, setQueueTab] = useState('pending'); // 'pending' | 'rejected'
  const [selectedRxId, setSelectedRxId] = useState(
    params?.rxId ? String(params.rxId) : null
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Viewer controls
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Approval builder modal
  const [approveModalVisible, setApproveModalVisible] = useState(false);
  const [approvedItems, setApprovedItems] = useState([]);
  const [discountPercent, setDiscountPercent] = useState('0');
  const [medSearch, setMedSearch] = useState('');
  const [pharmacistNotes, setPharmacistNotes] = useState(
    'Verified against Schedule H regulations.'
  );
  const [submittingApproval, setSubmittingApproval] = useState(false);

  // Reject modal
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectReason, setRejectReason] = useState(
    'Illegible handwriting or missing prescriber registration details'
  );
  const [submittingReject, setSubmittingReject] = useState(false);

  // Walk-in counter billing modal
  const [walkInVisible, setWalkInVisible] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInDeliveryType, setWalkInDeliveryType] = useState('DELIVERY');
  const [walkInAddress, setWalkInAddress] = useState('');
  const [walkInArea, setWalkInArea] = useState('');
  const [walkInLandmark, setWalkInLandmark] = useState('');
  const [walkInCity, setWalkInCity] = useState('');
  const [walkInState, setWalkInState] = useState('West Bengal');
  const [walkInPincode, setWalkInPincode] = useState('');
  const [walkInDiscountType, setWalkInDiscountType] = useState('PERCENT');
  const [walkInDiscountVal, setWalkInDiscountVal] = useState('');
  const [walkInNotes, setWalkInNotes] = useState('');
  const [walkInItems, setWalkInItems] = useState([
    { id: 'w-init', name: '', qty: 1, price: '' },
  ]);
  const [submittingWalkIn, setSubmittingWalkIn] = useState(false);

  useEffect(() => {
    if (params?.rxId) {
      setQueueTab('pending');
      setSelectedRxId(String(params.rxId));
    }
  }, [params?.rxId]);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError('');
    try {
      const pharm = await pharmacyWorkspaceApi.getMyPharmacy().catch(() => null);
      const [rxList, prodRes] = await Promise.all([
        pharmacyWorkspaceApi.getPrescriptions(pharm?.id),
        pharmacyWorkspaceApi.getProducts({ limit: 150 }).catch(() => ({ items: [] })),
      ]);
      const list = Array.isArray(rxList) ? rxList : [];
      setPrescriptions(list);
      setProducts(prodRes?.items || []);
    } catch (err) {
      setLoadError(
        err?.data?.message || err?.message || 'Failed to load prescriptions from backend.'
      );
      setPrescriptions([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const pendingPrescriptions = useMemo(
    () =>
      prescriptions.filter((p) =>
        ['SUBMITTED', 'PENDING_VERIFICATION', 'PENDING', 'UNDER_REVIEW'].includes(
          String(p.status || '').toUpperCase()
        )
      ),
    [prescriptions]
  );

  const rejectedPrescriptions = useMemo(() => {
    const now = Date.now();
    return prescriptions.filter((p) => {
      if (String(p.status || '').toUpperCase() !== 'REJECTED') return false;
      const ts = new Date(p.rejectedAt || p.updatedAt || p.createdAt || now).getTime();
      return !Number.isFinite(ts) || now - ts <= REJECTED_RETENTION_MS;
    });
  }, [prescriptions]);

  const activeList = queueTab === 'pending' ? pendingPrescriptions : rejectedPrescriptions;

  const currentRx = useMemo(
    () => activeList.find((p) => p.id === selectedRxId) || activeList[0] || null,
    [activeList, selectedRxId]
  );

  useEffect(() => {
    setActiveFileIdx(0);
    setZoomed(false);
    setRotation(0);
    setImgError(false);
  }, [currentRx?.id]);

  const filteredProducts = useMemo(() => {
    const q = medSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 30);
    return products
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.genericName.toLowerCase().includes(q) ||
          m.categoryName.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [products, medSearch]);

  const handleSelectRx = (rx) => {
    setSelectedRxId(rx.id);
    setActiveFileIdx(0);
    setZoomed(false);
    setRotation(0);
    setImgError(false);
  };

  const handleCallPatient = async () => {
    if (!currentRx?.patientPhone) {
      Alert.alert('Unavailable', 'No phone number registered for this patient.');
      return;
    }
    const clean = currentRx.patientPhone.replace(/\s+/g, '');
    try {
      await Linking.openURL(`tel:${clean}`);
    } catch {
      Alert.alert('Call Patient', `Dial ${clean}`);
    }
  };

  const openApproveModal = () => {
    if (!currentRx) return;
    if (currentRx.items?.length) {
      setApprovedItems(
        currentRx.items.map((it, idx) => ({
          id: it.id || `rx-${idx}`,
          name: it.name,
          price: 0,
          qty: it.qty || 1,
        }))
      );
    } else {
      setApprovedItems([]);
    }
    setDiscountPercent('0');
    setMedSearch('');
    setApproveModalVisible(true);
  };

  const addOrIncProduct = (prod) => {
    setApprovedItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === prod.id || i.id === prod.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          id: prod.id,
          productId: prod.id,
          name: prod.name,
          price: Number(prod.mrp || 0),
          qty: 1,
        },
      ];
    });
  };

  const addCustomLine = () => {
    setApprovedItems((prev) => [
      ...prev,
      { id: `custom-${Date.now()}`, name: '', price: 0, qty: 1 },
    ]);
  };

  const approvalSubtotal = approvedItems.reduce(
    (s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1),
    0
  );
  const discPct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const approvalDiscount = Math.round(((approvalSubtotal * discPct) / 100) * 100) / 100;
  const afterDisc = Math.max(0, approvalSubtotal - approvalDiscount);
  const approvalPack = approvedItems.length > 0 ? PACKAGING_FEE : 0;
  const approvalPlat = calculatePlatformFee(afterDisc);
  const approvalDeliv = calculateDeliveryFee(afterDisc, false);
  const approvalTotal = afterDisc + approvalPack + approvalPlat + approvalDeliv;

  const handleConfirmApproval = async () => {
    if (!currentRx) return;
    if (approvedItems.length === 0) {
      Alert.alert('No Items', 'Add at least one medicine item before approving.');
      return;
    }
    const invalid = approvedItems.some((it) => !it.name.trim() || Number(it.price) <= 0);
    if (invalid || approvalSubtotal <= 0) {
      Alert.alert('Invalid Items', 'Each medicine must have a name and unit price > ₹0.');
      return;
    }

    setSubmittingApproval(true);
    try {
      const cleanPhone = (currentRx.patientPhone || '').replace(/[^0-9]/g, '');
      await pharmacyWorkspaceApi.createWalkInOrder({
        customerName: currentRx.patientName || 'Patient',
        customerPhone: cleanPhone.length >= 7 ? cleanPhone : '9000000000',
        deliveryType: 'DELIVERY',
        prescriptionId: isUuid(currentRx.id) ? currentRx.id : undefined,
        address: currentRx.address || 'Delivery Address on File',
        area: currentRx.area || undefined,
        city: currentRx.city || undefined,
        pincode: currentRx.pincode || undefined,
        items: approvedItems.map((it) => ({
          name: it.name.trim(),
          quantity: Number(it.qty) || 1,
          price: Number(it.price) || 0,
          productId: isUuid(it.productId) ? it.productId : undefined,
        })),
        subtotal: approvalSubtotal,
        discount: approvalDiscount,
        discountType: 'PERCENT',
        discountValue: discPct,
        packagingFee: approvalPack,
        platformFee: approvalPlat,
        deliveryFee: approvalDeliv,
        total: approvalTotal,
        notes: pharmacistNotes.trim() || undefined,
      });

      if (isUuid(currentRx.id)) {
        await pharmacyWorkspaceApi.reviewPrescription(currentRx.id, 'VERIFIED');
      }

      setApproveModalVisible(false);
      setApprovedItems([]);
      await loadData(true);
      Alert.alert(
        'Prescription Approved',
        `Order generated (₹${approvalTotal.toFixed(2)}) and prescription verified.`
      );
    } catch (err) {
      Alert.alert(
        'Approval Failed',
        err?.data?.message || err?.message || 'Unable to approve prescription.'
      );
    } finally {
      setSubmittingApproval(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!currentRx) return;
    if (rejectReason.trim().length < 3) {
      Alert.alert('Reason Required', 'Please enter at least 3 characters for rejection reason.');
      return;
    }
    setSubmittingReject(true);
    try {
      await pharmacyWorkspaceApi.reviewPrescription(
        currentRx.id,
        'REJECTED',
        rejectReason.trim()
      );
      setRejectModalVisible(false);
      await loadData(true);
      Alert.alert('Rejected', 'Prescription rejected (retained 24h).');
    } catch (err) {
      Alert.alert(
        'Rejection Failed',
        err?.data?.message || err?.message || 'Unable to reject prescription.'
      );
    } finally {
      setSubmittingReject(false);
    }
  };

  // Walk-in counter billing calculations (Webapp parity)
  const walkInSubtotal = walkInItems.reduce(
    (s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1),
    0
  );
  const wDiscNum = Math.max(0, Number(walkInDiscountVal) || 0);
  const walkInDiscount =
    walkInDiscountType === 'PERCENT'
      ? Math.round(((walkInSubtotal * Math.min(100, wDiscNum)) / 100) * 100) / 100
      : Math.min(walkInSubtotal, wDiscNum);
  const wAfterDisc = Math.max(0, walkInSubtotal - walkInDiscount);
  const walkInPack = walkInSubtotal > 0 ? PACKAGING_FEE : 0;
  const walkInPlat = calculatePlatformFee(wAfterDisc);
  const walkInDeliv =
    walkInSubtotal > 0
      ? calculateDeliveryFee(wAfterDisc, walkInDeliveryType === 'PICKUP')
      : 0;
  const walkInTotal = wAfterDisc + walkInPack + walkInPlat + walkInDeliv;

  const openWalkInModal = () => {
    setWalkInName('');
    setWalkInPhone('');
    setWalkInDeliveryType('DELIVERY');
    setWalkInAddress('');
    setWalkInArea('');
    setWalkInLandmark('');
    setWalkInCity('');
    setWalkInState('West Bengal');
    setWalkInPincode('');
    setWalkInDiscountType('PERCENT');
    setWalkInDiscountVal('');
    setWalkInNotes('');
    setWalkInItems([{ id: `w-${Date.now()}`, name: '', qty: 1, price: '' }]);
    setWalkInVisible(true);
  };

  const addWalkInLine = () => {
    setWalkInItems((prev) => [
      ...prev,
      { id: `w-${Date.now()}-${prev.length}`, name: '', qty: 1, price: '' },
    ]);
  };

  const handleCreateWalkIn = async () => {
    const cleanPhone = walkInPhone.replace(/[^0-9]/g, '');
    if (!walkInName.trim() || cleanPhone.length < 10) {
      Alert.alert('Customer Details Required', 'Enter full name and 10-digit mobile number.');
      return;
    }
    if (walkInDeliveryType === 'DELIVERY' && !walkInAddress.trim()) {
      Alert.alert('Address Required', 'Enter house/street address for home delivery.');
      return;
    }
    const validLines = walkInItems.filter(
      (it) => it.name.trim() && Number(it.price) > 0 && Number(it.qty) > 0
    );
    if (validLines.length === 0) {
      Alert.alert('Items Required', 'Add at least one medicine with name and MRP > ₹0.');
      return;
    }

    setSubmittingWalkIn(true);
    try {
      const created = await pharmacyWorkspaceApi.createWalkInOrder({
        customerName: walkInName.trim(),
        customerPhone: cleanPhone,
        deliveryType: walkInDeliveryType,
        address:
          walkInDeliveryType === 'PICKUP'
            ? 'In-Store Counter Pickup'
            : walkInAddress.trim(),
        area: walkInArea.trim() || undefined,
        landmark: walkInLandmark.trim() || undefined,
        city: walkInCity.trim() || undefined,
        state: walkInState.trim() || undefined,
        pincode: walkInPincode.trim() || undefined,
        items: validLines.map((it) => ({
          name: it.name.trim(),
          quantity: Number(it.qty) || 1,
          price: Number(it.price) || 0,
        })),
        subtotal: walkInSubtotal,
        discount: walkInDiscount,
        discountType: walkInDiscountType,
        discountValue: wDiscNum,
        packagingFee: walkInPack,
        platformFee: walkInPlat,
        deliveryFee: walkInDeliv,
        total: walkInTotal,
        notes: walkInNotes.trim() || undefined,
      });
      setWalkInVisible(false);
      await loadData(true);
      Alert.alert(
        'Walk-In Order Created',
        `Order #${created?.orderNumber || 'created'} saved (₹${walkInTotal.toFixed(2)}).`
      );
    } catch (err) {
      Alert.alert(
        'Order Failed',
        err?.data?.message || err?.message || 'Unable to register walk-in order.'
      );
    } finally {
      setSubmittingWalkIn(false);
    }
  };

  const isPending = ['SUBMITTED', 'PENDING_VERIFICATION', 'PENDING', 'UNDER_REVIEW'].includes(
    String(currentRx?.status || '').toUpperCase()
  );
  const rxFiles = currentRx?.files || [];
  const activeFile = rxFiles[activeFileIdx] || rxFiles[0] || null;
  const rxImageUrl = activeFile?.url || currentRx?.imageUrl || null;
  const isPdfFile =
    Boolean(activeFile?.isPdf) ||
    String(activeFile?.mimeType || '').toLowerCase() === 'application/pdf' ||
    String(rxImageUrl || '').toLowerCase().split('?')[0].endsWith('.pdf');

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Prescription Review"
        subtitle={`${pendingPrescriptions.length} pending pharmacist verification`}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            colors={[colors.forestPrimary]}
          />
        }
      >
        {/* Dark Forest Rx Control Banner */}
        <View style={styles.heroCard}>
          <View style={styles.heroGlowCircle} />
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroOverline}>PHARMACIST AUDIT DESK</Text>
              <Text style={styles.heroTitle}>
                {pendingPrescriptions.length} Pending Rx Review
              </Text>
              <Text style={styles.heroSub}>
                Verify handwritten scripts & build itemized customer orders
              </Text>
            </View>
            <View style={styles.heroBtnsCol}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.walkInBtn}
                onPress={openWalkInModal}
              >
                <Plus size={14} color={colors.forestDark} />
                <Text style={styles.walkInBtnText}>Walk-In</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => loadData(true)} style={styles.refreshMiniBtn}>
                <RefreshCw size={14} color="#A7F3D0" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Pending vs Rejected 24h Segmented Tabs */}
          <View style={styles.queueTabBar}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                setQueueTab('pending');
                setSelectedRxId(null);
              }}
              style={[styles.queueTabBtn, queueTab === 'pending' && styles.queueTabBtnActive]}
            >
              <Text
                style={[
                  styles.queueTabTxt,
                  queueTab === 'pending' && styles.queueTabTxtActive,
                ]}
              >
                Pending Review ({pendingPrescriptions.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                setQueueTab('rejected');
                setSelectedRxId(null);
              }}
              style={[styles.queueTabBtn, queueTab === 'rejected' && styles.queueTabBtnActive]}
            >
              <Text
                style={[
                  styles.queueTabTxt,
                  queueTab === 'rejected' && styles.queueTabTxtActive,
                ]}
              >
                Rejected 24h ({rejectedPrescriptions.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.loadingText}>Fetching uploaded prescriptions...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.emptyCard}>
            <AlertCircle size={32} color="#E11D48" />
            <Text style={styles.emptyTitle}>Could Not Load Prescriptions</Text>
            <Text style={styles.emptySub}>{loadError}</Text>
            <TouchableOpacity onPress={() => loadData(true)} style={styles.retryBtn}>
              <RefreshCw size={14} color="#FFFFFF" />
              <Text style={styles.retryBtnTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : activeList.length === 0 ? (
          <View style={styles.emptyCard}>
            <FileText size={32} color={colors.forestPrimary} />
            <Text style={styles.emptyTitle}>
              {queueTab === 'pending' ? 'No Pending Prescriptions' : 'No Rejected Prescriptions'}
            </Text>
            <Text style={styles.emptySub}>
              {queueTab === 'pending'
                ? 'Patient-uploaded prescriptions assigned to your pharmacy will appear here.'
                : 'Rejected prescriptions are kept here for 24 hours for pharmacist audit.'}
            </Text>
          </View>
        ) : (
          <>
            {/* Minimal, Clean Prescription Queue Selector */}
            <View style={styles.selectorWrap}>
              <View style={styles.selectorHead}>
                <Text style={styles.selectorLabel}>
                  Select Prescription ({activeList.length})
                </Text>
                <Text style={styles.selectorHint}>
                  {queueTab === 'pending' ? 'Tap to inspect' : 'Last 24h audit'}
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.rxStrip}
              >
                {activeList.map((rx) => {
                  const active = currentRx?.id === rx.id;
                  const shortRef = String(rx.prescriptionNumber || rx.id || '').slice(-10);
                  const rxDateLabel = new Date(rx.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  });
                  return (
                    <TouchableOpacity
                      key={rx.id}
                      activeOpacity={0.85}
                      onPress={() => handleSelectRx(rx)}
                      style={[styles.rxPill, active && styles.rxPillActive]}
                    >
                      <View
                        style={[
                          styles.rxStatusDot,
                          {
                            backgroundColor:
                              rx.status === 'REJECTED' ? '#FB7185' : '#FBBF24',
                          },
                        ]}
                      />
                      <View style={styles.rxPillTextCol}>
                        <Text
                          style={[styles.rxPillName, active && styles.rxPillNameActive]}
                          numberOfLines={1}
                        >
                          {rx.patientName}
                        </Text>
                        <Text
                          style={[styles.rxPillMeta, active && styles.rxPillMetaActive]}
                          numberOfLines={1}
                        >
                          #{shortRef} · {rxDateLabel}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Selected Rx Detail Inspector */}
            {currentRx && (
              <View style={styles.detailCard}>
                <View style={styles.detailHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rxRefCode}>#{currentRx.prescriptionNumber}</Text>
                    <Text style={styles.detailTitle}>{currentRx.patientName}</Text>
                    <View style={styles.metaLine}>
                      <Phone size={12} color={colors.textSecondary} />
                      <Text style={styles.metaTxt}>
                        {currentRx.patientPhone || 'No phone on file'}
                      </Text>
                    </View>
                    <View style={styles.metaLine}>
                      <User size={12} color={colors.textSecondary} />
                      <Text style={styles.metaTxt}>{currentRx.doctorName}</Text>
                    </View>
                  </View>

                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <StatusBadge status={currentRx.status} />
                    {!!currentRx.patientPhone && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={handleCallPatient}
                        style={styles.callPatientBtn}
                      >
                        <PhoneCall size={12} color={colors.forestPrimary} />
                        <Text style={styles.callPatientTxt}>Call Patient</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {(currentRx.address || currentRx.patientNote) ? (
                  <View style={styles.noteBox}>
                    <MapPin size={13} color={colors.forestPrimary} style={{ marginTop: 2 }} />
                    <View style={{ flex: 1, gap: 2 }}>
                      {!!currentRx.address && (
                        <>
                          <Text style={styles.noteLabel}>Delivery Address</Text>
                          <Text style={styles.noteVal}>{currentRx.address}</Text>
                        </>
                      )}
                      {!!currentRx.patientNote && (
                        <>
                          <Text style={styles.noteLabel}>Patient Note</Text>
                          <Text style={styles.noteVal}>{currentRx.patientNote}</Text>
                        </>
                      )}
                    </View>
                  </View>
                ) : null}

                {currentRx.items?.length > 0 && (
                  <View style={styles.writtenMedsCard}>
                    <View style={styles.writtenMedsHead}>
                      <Pill size={13} color={colors.forestPrimary} />
                      <Text style={styles.writtenMedsTitle}>
                        Listed Medicines ({currentRx.items.length})
                      </Text>
                    </View>
                    {currentRx.items.map((it, idx) => (
                      <View key={it.id || idx} style={styles.writtenMedRow}>
                        <Text style={styles.writtenMedName}>{it.name}</Text>
                        <Text style={styles.writtenMedQty}>
                          ×{it.qty}{it.dosage ? ` • ${it.dosage}` : ''}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Multi-File Switcher */}
                {rxFiles.length > 1 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.filePagesRow}
                  >
                    {rxFiles.map((f, idx) => (
                      <TouchableOpacity
                        key={f.id || idx}
                        onPress={() => {
                          setActiveFileIdx(idx);
                          setRotation(0);
                          setImgError(false);
                        }}
                        style={[
                          styles.filePageChip,
                          activeFileIdx === idx && styles.filePageChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filePageTxt,
                            activeFileIdx === idx && { color: '#FFFFFF' },
                          ]}
                        >
                          Page {idx + 1}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}

                {/* Prescription Document Viewer (Images + PDF + Error Fallback) */}
                {rxImageUrl ? (
                  isPdfFile ? (
                    <View style={styles.pdfPreviewCard}>
                      <FileText size={32} color="#E11D48" />
                      <Text style={styles.pdfTitle}>
                        {activeFile?.name || 'Prescription PDF Document'}
                      </Text>
                      <Text style={styles.pdfSub}>
                        PDF prescription uploaded by patient ({activeFileIdx + 1}/{Math.max(1, rxFiles.length)})
                      </Text>
                      <TouchableOpacity
                        onPress={() => Linking.openURL(rxImageUrl).catch(() => {})}
                        style={styles.openExternalBtn}
                      >
                        <ExternalLink size={14} color="#FFFFFF" />
                        <Text style={styles.openExternalTxt}>Open PDF Prescription</Text>
                      </TouchableOpacity>
                    </View>
                  ) : imgError ? (
                    <View style={styles.noImgBox}>
                      <FileText size={26} color={colors.forestPrimary} />
                      <Text style={styles.noImgText}>
                        Unable to render preview inline
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                        <TouchableOpacity
                          onPress={() => setImgError(false)}
                          style={styles.retryPreviewBtn}
                        >
                          <Text style={styles.retryPreviewTxt}>Retry</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => Linking.openURL(rxImageUrl).catch(() => {})}
                          style={styles.openExternalBtn}
                        >
                          <ExternalLink size={13} color="#FFFFFF" />
                          <Text style={styles.openExternalTxt}>Open File</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.imgBox}>
                      <Image
                        source={{ uri: rxImageUrl }}
                        style={[
                          styles.rxImg,
                          zoomed && { height: 420 },
                          rotation ? { transform: [{ rotate: `${rotation}deg` }] } : null,
                        ]}
                        resizeMode="contain"
                        onLoadStart={() => setImgLoading(true)}
                        onLoadEnd={() => setImgLoading(false)}
                        onError={() => {
                          setImgLoading(false);
                          setImgError(true);
                        }}
                      />
                      {imgLoading && (
                        <View style={styles.imgLoaderOverlay}>
                          <ActivityIndicator size="small" color="#6EE7B7" />
                        </View>
                      )}
                      <View style={styles.viewerControlsRow}>
                        <TouchableOpacity
                          style={styles.viewerCtrlBtn}
                          onPress={() => Linking.openURL(rxImageUrl).catch(() => {})}
                        >
                          <ExternalLink size={14} color="#FFFFFF" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.viewerCtrlBtn}
                          onPress={() => setZoomed((z) => !z)}
                        >
                          {zoomed ? (
                            <ZoomOut size={15} color="#FFFFFF" />
                          ) : (
                            <ZoomIn size={15} color="#FFFFFF" />
                          )}
                          <Text style={styles.viewerCtrlTxt}>{zoomed ? 'Fit' : 'Zoom'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.viewerCtrlBtn}
                          onPress={() => setRotation((r) => (r + 90) % 360)}
                        >
                          <RotateCw size={15} color="#FFFFFF" />
                          <Text style={styles.viewerCtrlTxt}>Rotate</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )
                ) : (
                  <View style={styles.noImgBox}>
                    <FileText size={24} color="#94A3B8" />
                    <Text style={styles.noImgText}>No image preview attached</Text>
                  </View>
                )}

                {currentRx.rejectionReason ? (
                  <View style={styles.rejectNoteBox}>
                    <Text style={styles.rejectNoteText}>
                      Rejected Reason: {currentRx.rejectionReason}
                    </Text>
                  </View>
                ) : null}

                {isPending && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.rejectBtn}
                      onPress={() => setRejectModalVisible(true)}
                    >
                      <XCircle size={16} color="#BE123C" />
                      <Text style={styles.rejectBtnText}>Reject Rx</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.approveBtn}
                      onPress={openApproveModal}
                    >
                      <CheckCircle2 size={16} color="#FFFFFF" />
                      <Text style={styles.approveBtnText}>Approve & Bill</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Approve & Create Order Modal */}
      <Modal
        visible={approveModalVisible}
        animationType="slide"
        onRequestClose={() => setApproveModalVisible(false)}
      >
        <View style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Approve Rx & Build Bill</Text>
              <Text style={styles.modalSub}>{currentRx?.patientName}</Text>
            </View>
            <TouchableOpacity onPress={() => setApproveModalVisible(false)}>
              <X size={22} color={colors.textMain} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            <View style={styles.searchBar}>
              <Search size={16} color={colors.forestPrimary} />
              <TextInput
                value={medSearch}
                onChangeText={setMedSearch}
                placeholder="Search backend medicine catalog..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.prodStrip}
            >
              {filteredProducts.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => addOrIncProduct(p)}
                  style={styles.prodChip}
                >
                  <Plus size={12} color={colors.forestPrimary} />
                  <Text style={styles.prodChipText} numberOfLines={1}>
                    {p.name} (₹{p.mrp})
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.secRow}>
              <Text style={styles.secTitle}>Selected Medicines ({approvedItems.length})</Text>
              <TouchableOpacity onPress={addCustomLine} style={styles.customBtn}>
                <Plus size={13} color={colors.forestPrimary} />
                <Text style={styles.customBtnTxt}>Custom Line</Text>
              </TouchableOpacity>
            </View>

            {approvedItems.map((it) => (
              <View key={it.id} style={styles.lineCard}>
                <View style={styles.lineTop}>
                  <TextInput
                    value={it.name}
                    onChangeText={(txt) =>
                      setApprovedItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, name: txt } : x))
                      )
                    }
                    placeholder="Medicine name *"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.lineInput, { flex: 1 }]}
                  />
                  <TouchableOpacity
                    onPress={() =>
                      setApprovedItems((prev) => prev.filter((x) => x.id !== it.id))
                    }
                  >
                    <Trash2 size={16} color="#E11D48" />
                  </TouchableOpacity>
                </View>
                <View style={styles.lineBottom}>
                  <View style={styles.priceInputWrap}>
                    <Text style={styles.rsPrefix}>₹</Text>
                    <TextInput
                      value={String(it.price || '')}
                      onChangeText={(txt) =>
                        setApprovedItems((prev) =>
                          prev.map((x) =>
                            x.id === it.id ? { ...x, price: Number(txt) || 0 } : x
                          )
                        )
                      }
                      keyboardType="numeric"
                      placeholder="MRP"
                      style={styles.priceInput}
                    />
                  </View>
                  <View style={styles.qtyBox}>
                    <TouchableOpacity
                      onPress={() =>
                        setApprovedItems((prev) =>
                          prev.map((x) =>
                            x.id === it.id ? { ...x, qty: Math.max(1, x.qty - 1) } : x
                          )
                        )
                      }
                    >
                      <Minus size={14} color={colors.forestDark} />
                    </TouchableOpacity>
                    <Text style={styles.qtyNum}>{it.qty}</Text>
                    <TouchableOpacity
                      onPress={() =>
                        setApprovedItems((prev) =>
                          prev.map((x) => (x.id === it.id ? { ...x, qty: x.qty + 1 } : x))
                        )
                      }
                    >
                      <Plus size={14} color={colors.forestDark} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}

            <View style={styles.billBox}>
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Discount (%)</Text>
                <TextInput
                  value={discountPercent}
                  onChangeText={setDiscountPercent}
                  keyboardType="numeric"
                  style={styles.discInput}
                />
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Pharmacist Notes</Text>
              </View>
              <TextInput
                value={pharmacistNotes}
                onChangeText={setPharmacistNotes}
                placeholder="Verification / dosage note"
                style={styles.fieldInput}
              />
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Subtotal</Text>
                <Text style={styles.billVal}>₹{approvalSubtotal.toFixed(2)}</Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Discount</Text>
                <Text style={[styles.billVal, { color: '#15803D' }]}>
                  -₹{approvalDiscount.toFixed(2)}
                </Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Packaging Charges</Text>
                <Text style={styles.billVal}>₹{approvalPack.toFixed(2)}</Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Platform Fee</Text>
                <Text style={styles.billVal}>₹{approvalPlat.toFixed(2)}</Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Delivery Charges</Text>
                <Text style={styles.billVal}>
                  {approvalDeliv > 0 ? `₹${approvalDeliv.toFixed(2)}` : 'FREE'}
                </Text>
              </View>
              <View style={styles.billDivider} />
              <View style={styles.billRow}>
                <Text style={styles.billTotalLbl}>Grand Total</Text>
                <Text style={styles.billTotalVal}>₹{approvalTotal.toFixed(2)}</Text>
              </View>
            </View>

            <TouchableOpacity
              disabled={submittingApproval}
              onPress={handleConfirmApproval}
              style={styles.submitBtn}
            >
              {submittingApproval ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnTxt}>Confirm Approval & Create Order</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* Reject Modal */}
      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.dialogCard}>
            <Text style={styles.dialogTitle}>Reject Prescription</Text>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              placeholder="Reason shown to patient..."
              style={styles.reasonInput}
            />
            <View style={styles.dialogBtns}>
              <TouchableOpacity
                onPress={() => setRejectModalVisible(false)}
                style={styles.dialogCancel}
              >
                <Text style={styles.dialogCancelTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={submittingReject}
                onPress={handleConfirmReject}
                style={styles.dialogConfirm}
              >
                <Text style={styles.dialogConfirmTxt}>
                  {submittingReject ? 'Rejecting...' : 'Reject Rx'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Walk-In Registration & Medicine Order Modal (Redesigned, Clean, No Quick-Add Catalog) */}
      <Modal
        visible={walkInVisible}
        animationType="slide"
        onRequestClose={() => setWalkInVisible(false)}
      >
        <View style={styles.modalScreen}>
          <View style={styles.walkHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.walkOverline}>COUNTER BILLING DESK</Text>
              <Text style={styles.walkTitle}>Walk-in Registration & Order</Text>
              <Text style={styles.walkSub}>
                Automated delivery fee, tiered platform & statutory billing rules
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setWalkInVisible(false)}
              style={styles.walkCloseBtn}
            >
              <X size={19} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Card 1: Fulfillment Method */}
            <View style={styles.walkSectionCard}>
              <Text style={styles.walkSecHeading}>Fulfillment / Delivery Method</Text>
              <View style={styles.fulfillGrid}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setWalkInDeliveryType('DELIVERY')}
                  style={[
                    styles.fulfillCard,
                    walkInDeliveryType === 'DELIVERY' && styles.fulfillCardActive,
                  ]}
                >
                  <View style={styles.fulfillTop}>
                    <Truck
                      size={16}
                      color={
                        walkInDeliveryType === 'DELIVERY'
                          ? colors.forestPrimary
                          : colors.textSecondary
                      }
                    />
                    <View
                      style={[
                        styles.feePill,
                        walkInDeliv === 0 && styles.feePillFree,
                      ]}
                    >
                      <Text
                        style={[
                          styles.feePillTxt,
                          walkInDeliv === 0 && styles.feePillFreeTxt,
                        ]}
                      >
                        {walkInDeliv === 0
                          ? wAfterDisc > 499
                            ? 'FREE > ₹499'
                            : '₹0 Fee'
                          : '₹30 Fee'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.fulfillTitle}>Home Delivery</Text>
                  <Text style={styles.fulfillSub}>Rider Handover</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setWalkInDeliveryType('PICKUP')}
                  style={[
                    styles.fulfillCard,
                    walkInDeliveryType === 'PICKUP' && styles.fulfillCardActive,
                  ]}
                >
                  <View style={styles.fulfillTop}>
                    <Store
                      size={16}
                      color={
                        walkInDeliveryType === 'PICKUP'
                          ? colors.forestPrimary
                          : colors.textSecondary
                      }
                    />
                    <View style={[styles.feePill, styles.feePillFree]}>
                      <Text style={[styles.feePillTxt, styles.feePillFreeTxt]}>
                        ₹0 Fee
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.fulfillTitle}>Counter Pickup</Text>
                  <Text style={styles.fulfillSub}>Patient Collects</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Card 2: Patient Info */}
            <View style={styles.walkSectionCard}>
              <Text style={styles.walkSecHeading}>Walk-in Patient Information</Text>
              <View style={styles.inputGroup}>
                <Text style={styles.walkLabel}>Walk-in Patient Name *</Text>
                <TextInput
                  value={walkInName}
                  onChangeText={setWalkInName}
                  placeholder="e.g. Subhash Mukherjee"
                  placeholderTextColor={colors.textMuted}
                  style={styles.walkInput}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.walkLabel}>Patient Mobile Number *</Text>
                <TextInput
                  value={walkInPhone}
                  onChangeText={(t) => setWalkInPhone(t.replace(/[^0-9]/g, '').slice(0, 10))}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="phone-pad"
                  maxLength={10}
                  style={styles.walkInput}
                />
              </View>
            </View>

            {/* Card 3: Customer Delivery Address (Only for Home Delivery) */}
            {walkInDeliveryType === 'DELIVERY' && (
              <View style={styles.addrSectionCard}>
                <View style={styles.addrSectionHead}>
                  <Text style={styles.addrSectionTitle}>CUSTOMER DELIVERY ADDRESS</Text>
                  <Text style={styles.addrSectionNote}>Shared with Rider</Text>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.walkLabel}>House / Flat No., Building & Street *</Text>
                  <TextInput
                    value={walkInAddress}
                    onChangeText={setWalkInAddress}
                    placeholder="e.g. Flat 3B, 14 Rabindra Sarani"
                    placeholderTextColor={colors.textMuted}
                    style={styles.walkInputWhite}
                  />
                </View>

                <View style={styles.row2}>
                  <View style={[styles.inputGroup, { flex: 1 }]}>
                    <Text style={styles.walkLabel}>Locality / Area</Text>
                    <TextInput
                      value={walkInArea}
                      onChangeText={setWalkInArea}
                      placeholder="e.g. City Centre"
                      placeholderTextColor={colors.textMuted}
                      style={styles.walkInputWhite}
                    />
                  </View>
                  <View style={[styles.inputGroup, { flex: 1 }]}>
                    <Text style={styles.walkLabel}>Landmark (Opt.)</Text>
                    <TextInput
                      value={walkInLandmark}
                      onChangeText={setWalkInLandmark}
                      placeholder="Near Hospital"
                      placeholderTextColor={colors.textMuted}
                      style={styles.walkInputWhite}
                    />
                  </View>
                </View>

                <View style={styles.row3}>
                  <View style={[styles.inputGroup, { flex: 1.1 }]}>
                    <Text style={styles.walkLabel}>City</Text>
                    <TextInput
                      value={walkInCity}
                      onChangeText={setWalkInCity}
                      placeholder="Durgapur"
                      placeholderTextColor={colors.textMuted}
                      style={styles.walkInputWhite}
                    />
                  </View>
                  <View style={[styles.inputGroup, { flex: 1.1 }]}>
                    <Text style={styles.walkLabel}>State</Text>
                    <TextInput
                      value={walkInState}
                      onChangeText={setWalkInState}
                      placeholder="West Bengal"
                      placeholderTextColor={colors.textMuted}
                      style={styles.walkInputWhite}
                    />
                  </View>
                  <View style={[styles.inputGroup, { flex: 0.9 }]}>
                    <Text style={styles.walkLabel}>Pincode</Text>
                    <TextInput
                      value={walkInPincode}
                      onChangeText={(t) =>
                        setWalkInPincode(t.replace(/[^0-9]/g, '').slice(0, 6))
                      }
                      placeholder="713216"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="number-pad"
                      maxLength={6}
                      style={styles.walkInputWhite}
                    />
                  </View>
                </View>
              </View>
            )}

            {/* Card 4: Medicine Items & MRP */}
            <View style={styles.walkSectionCard}>
              <View style={styles.secRow}>
                <Text style={styles.walkSecHeading}>
                  Medicine Items & MRP ({walkInItems.length})
                </Text>
                <TouchableOpacity onPress={addWalkInLine} style={styles.customBtn}>
                  <Plus size={13} color={colors.forestPrimary} />
                  <Text style={styles.customBtnTxt}>Add Item</Text>
                </TouchableOpacity>
              </View>

              {walkInItems.map((it, idx) => (
                <View key={it.id} style={styles.walkMedRow}>
                  <View style={styles.walkMedTop}>
                    <View style={styles.walkMedNum}>
                      <Text style={styles.walkMedNumTxt}>{idx + 1}</Text>
                    </View>
                    <TextInput
                      value={it.name}
                      onChangeText={(txt) =>
                        setWalkInItems((prev) =>
                          prev.map((x) => (x.id === it.id ? { ...x, name: txt } : x))
                        )
                      }
                      placeholder="Drug / Medicine Name *"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.lineInput, { flex: 1, backgroundColor: '#FFFFFF' }]}
                    />
                    {walkInItems.length > 1 && (
                      <TouchableOpacity
                        onPress={() =>
                          setWalkInItems((prev) => prev.filter((x) => x.id !== it.id))
                        }
                        style={styles.trashWrap}
                      >
                        <Trash2 size={15} color="#E11D48" />
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.walkMedBottom}>
                    <View style={styles.qtyBox}>
                      <TouchableOpacity
                        onPress={() =>
                          setWalkInItems((prev) =>
                            prev.map((x) =>
                              x.id === it.id
                                ? { ...x, qty: Math.max(1, (Number(x.qty) || 1) - 1) }
                                : x
                            )
                          )
                        }
                      >
                        <Minus size={14} color={colors.forestDark} />
                      </TouchableOpacity>
                      <Text style={styles.qtyNum}>{it.qty}</Text>
                      <TouchableOpacity
                        onPress={() =>
                          setWalkInItems((prev) =>
                            prev.map((x) =>
                              x.id === it.id ? { ...x, qty: (Number(x.qty) || 1) + 1 } : x
                            )
                          )
                        }
                      >
                        <Plus size={14} color={colors.forestDark} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.priceInputWrap}>
                      <Text style={styles.rsPrefix}>₹</Text>
                      <TextInput
                        value={String(it.price)}
                        onChangeText={(txt) =>
                          setWalkInItems((prev) =>
                            prev.map((x) => (x.id === it.id ? { ...x, price: txt } : x))
                          )
                        }
                        keyboardType="numeric"
                        placeholder="MRP"
                        placeholderTextColor={colors.textMuted}
                        style={styles.priceInput}
                      />
                    </View>

                    <Text style={styles.lineSubtotal}>
                      ₹{((Number(it.price) || 0) * (Number(it.qty) || 1)).toFixed(2)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Card 5: Manual Pharmacy Discount */}
            <View style={styles.walkSectionCard}>
              <View style={styles.secRow}>
                <View style={styles.discHeading}>
                  <Tag size={14} color={colors.forestPrimary} />
                  <Text style={styles.walkSecHeading}>Manual Pharmacy Discount</Text>
                </View>
                {walkInDiscount > 0 && (
                  <Text style={styles.discSavingsTxt}>
                    -₹{walkInDiscount.toFixed(2)} Off
                  </Text>
                )}
              </View>

              <View style={styles.typeRow}>
                {['PERCENT', 'FLAT'].map((dt) => (
                  <TouchableOpacity
                    key={dt}
                    onPress={() => setWalkInDiscountType(dt)}
                    style={[
                      styles.typeChip,
                      walkInDiscountType === dt && styles.typeChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeTxt,
                        walkInDiscountType === dt && { color: '#FFFFFF' },
                      ]}
                    >
                      {dt === 'PERCENT' ? '% Percentage' : '₹ Flat Discount'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                value={walkInDiscountVal}
                onChangeText={setWalkInDiscountVal}
                keyboardType="numeric"
                placeholder={
                  walkInDiscountType === 'PERCENT'
                    ? 'Enter discount % (e.g. 15)'
                    : 'Enter flat discount ₹ (e.g. 50)'
                }
                placeholderTextColor={colors.textMuted}
                style={styles.walkInput}
              />

              <TextInput
                value={walkInNotes}
                onChangeText={setWalkInNotes}
                placeholder="Order notes / instructions (optional)"
                placeholderTextColor={colors.textMuted}
                style={styles.walkInput}
              />
            </View>

            {/* Card 6: Official Billing Summary */}
            <View style={styles.walkBillCard}>
              <Text style={styles.walkSecHeading}>Official Counter Bill Summary</Text>
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Total MRP</Text>
                <Text style={styles.billVal}>₹{walkInSubtotal.toFixed(2)}</Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>
                  Manual Discount (
                  {walkInDiscountType === 'PERCENT'
                    ? `${wDiscNum}%`
                    : `₹${wDiscNum} flat`}
                  )
                </Text>
                <Text style={[styles.billVal, { color: '#15803D' }]}>
                  -₹{walkInDiscount.toFixed(2)}
                </Text>
              </View>
              {walkInDiscount > 0 && (
                <View style={styles.billRow}>
                  <Text style={styles.billLbl}>Amount After Discount</Text>
                  <Text style={styles.billVal}>₹{wAfterDisc.toFixed(2)}</Text>
                </View>
              )}
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Packaging Charges (Fixed)</Text>
                <Text style={styles.billVal}>₹{walkInPack.toFixed(2)}</Text>
              </View>
              <View style={styles.billRow}>
                <View style={styles.feeLabelWithBadge}>
                  <Text style={styles.billLbl}>Platform Fee (Tiered)</Text>
                  {wAfterDisc > 0 && (
                    <View style={styles.tierBadge}>
                      <Text style={styles.tierBadgeTxt}>
                        {getPlatformTierLabel(wAfterDisc)}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.billVal}>₹{walkInPlat.toFixed(2)}</Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLbl}>Delivery Charges</Text>
                <Text
                  style={[
                    styles.billVal,
                    walkInDeliv === 0 && { color: '#059669' },
                  ]}
                >
                  {walkInDeliv > 0
                    ? `₹${walkInDeliv.toFixed(2)}`
                    : walkInDeliveryType === 'PICKUP'
                    ? 'FREE (Counter Pickup)'
                    : 'FREE'}
                </Text>
              </View>
              {walkInDeliveryType === 'DELIVERY' && wAfterDisc > 0 && wAfterDisc <= 499 && (
                <View style={styles.delivHintBox}>
                  <Text style={styles.delivHintTxt}>
                    ₹30 delivery charge applies on discounted orders up to ₹499. Above ₹499 is FREE delivery.
                  </Text>
                </View>
              )}
              <View style={styles.billDivider} />
              <View style={styles.billRow}>
                <Text style={styles.billTotalLbl}>Net Payable</Text>
                <Text style={styles.billTotalVal}>₹{walkInTotal.toFixed(2)}</Text>
              </View>
            </View>

            <View style={styles.walkFooterRow}>
              <TouchableOpacity
                disabled={submittingWalkIn}
                onPress={() => setWalkInVisible(false)}
                style={styles.walkCancelBtn}
              >
                <Text style={styles.walkCancelTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={submittingWalkIn}
                onPress={handleCreateWalkIn}
                style={[styles.submitBtn, { flex: 1.7 }]}
              >
                {submittingWalkIn ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitBtnTxt}>Confirm & Create Order</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  content: { padding: 14, paddingBottom: 32, gap: 14 },

  heroCard: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.forestDark,
    borderRadius: 22,
    padding: 16,
    gap: 12,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  heroGlowCircle: {
    position: 'absolute',
    right: -30,
    top: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(110, 231, 183, 0.12)',
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroOverline: { fontSize: 9.5, fontWeight: '800', color: '#FDE68A', letterSpacing: 0.7 },
  heroTitle: { fontSize: 18, fontWeight: '900', color: '#FFFFFF', marginTop: 1 },
  heroSub: { fontSize: 11.5, color: '#D1FAE5', marginTop: 2 },
  heroBtnsCol: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  walkInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#6EE7B7',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
  },
  walkInBtnText: { color: colors.forestDark, fontWeight: '900', fontSize: 11.5 },
  refreshMiniBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueTabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  queueTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  queueTabBtnActive: { backgroundColor: '#FFFFFF' },
  queueTabTxt: { fontSize: 11.5, fontWeight: '700', color: '#D1FAE5' },
  queueTabTxtActive: { color: colors.forestDark, fontWeight: '900' },

  loadingWrap: { paddingVertical: 50, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 12.5, color: colors.textSecondary, fontWeight: '600' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '800', color: colors.forestDark },
  emptySub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  retryBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 11,
  },
  retryBtnTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },

  selectorWrap: { gap: 8 },
  selectorHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  selectorLabel: { fontSize: 12, fontWeight: '800', color: colors.forestDark },
  selectorHint: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  rxStrip: { gap: 8, paddingVertical: 2 },
  rxPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    maxWidth: 210,
  },
  rxPillActive: {
    backgroundColor: colors.forestDeep,
    borderColor: colors.forestDeep,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 3,
  },
  rxStatusDot: { width: 8, height: 8, borderRadius: 4 },
  rxPillTextCol: { gap: 1, flexShrink: 1 },
  rxPillName: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark },
  rxPillNameActive: { color: '#FFFFFF' },
  rxPillMeta: { fontSize: 10.5, fontWeight: '600', color: colors.textSecondary },
  rxPillMetaActive: { color: '#A7F3D0' },
  rxRefCode: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestPrimary,
    marginBottom: 1,
  },

  writtenMedsCard: {
    backgroundColor: '#F7FBF8',
    borderRadius: 13,
    padding: 11,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 6,
  },
  writtenMedsHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  writtenMedsTitle: { fontSize: 11.5, fontWeight: '800', color: colors.forestDark },
  writtenMedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  writtenMedName: { fontSize: 12, fontWeight: '700', color: colors.textMain, flex: 1 },
  writtenMedQty: { fontSize: 11.5, fontWeight: '700', color: colors.forestPrimary },

  pdfPreviewCard: {
    backgroundColor: '#FFF1F2',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  pdfTitle: { fontSize: 14, fontWeight: '800', color: '#9F1239', textAlign: 'center' },
  pdfSub: { fontSize: 11.5, color: '#BE123C', textAlign: 'center' },
  openExternalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 14,
    paddingVertical: 8.5,
    borderRadius: 10,
    marginTop: 4,
  },
  openExternalTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  retryPreviewBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 8.5,
    borderRadius: 10,
    marginTop: 4,
  },
  retryPreviewTxt: { color: colors.forestDark, fontSize: 12, fontWeight: '800' },
  imgLoaderOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
  },

  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 12,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  detailHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  detailTitle: { fontSize: 16.5, fontWeight: '900', color: colors.forestDark },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  metaTxt: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
  callPatientBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.mintLight,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  callPatientTxt: { fontSize: 11, fontWeight: '800', color: colors.forestPrimary },

  noteBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#F3FAF5',
    borderWidth: 1,
    borderColor: '#C5E4D0',
    padding: 11,
    borderRadius: 13,
  },
  noteLabel: { fontSize: 11, fontWeight: '800', color: colors.forestPrimary },
  noteVal: { fontSize: 12, color: colors.forestDark },

  filePagesRow: { gap: 8 },
  filePageChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  filePageChipActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  filePageTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestDark },

  imgBox: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  rxImg: { width: '100%', height: 260 },
  viewerControlsRow: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 6,
  },
  viewerCtrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  viewerCtrlTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },

  noImgBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  noImgText: { fontSize: 12, color: '#64748B' },
  rejectNoteBox: {
    backgroundColor: '#FFF1F2',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  rejectNoteText: { fontSize: 12, color: '#9F1239', fontWeight: '700' },

  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#FDA4AF',
    backgroundColor: '#FFF1F2',
  },
  rejectBtnText: { fontSize: 13, fontWeight: '800', color: '#BE123C' },
  approveBtn: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 13,
    backgroundColor: colors.forestPrimary,
  },
  approveBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },

  modalScreen: { flex: 1, backgroundColor: colors.surfaceBg },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 46,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: colors.forestDark },
  modalSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  modalContent: { padding: 14, gap: 12, paddingBottom: 42 },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.textMain },
  prodStrip: { gap: 8, paddingVertical: 2 },
  prodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    maxWidth: 220,
  },
  prodChipText: { fontSize: 11.5, fontWeight: '800', color: colors.forestDark },

  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  secTitle: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  customBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: colors.mintLight,
    borderWidth: 1,
    borderColor: '#C5E4D0',
  },
  customBtnTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },

  lineCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 8,
  },
  lineTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineInput: {
    borderWidth: 1,
    borderColor: '#DCEBE1',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: colors.textMain,
  },
  lineBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    backgroundColor: '#FFFFFF',
    borderRadius: 9,
    paddingHorizontal: 10,
    width: 108,
  },
  rsPrefix: { fontSize: 13, fontWeight: '800', color: colors.forestDark, marginRight: 4 },
  priceInput: { flex: 1, paddingVertical: 6, fontSize: 13, fontWeight: '700', color: colors.textMain },
  qtyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#F3FAF5',
    borderWidth: 1,
    borderColor: '#C5E4D0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  qtyNum: { fontSize: 13, fontWeight: '900', color: colors.forestDark },

  billBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 8,
  },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  billLbl: { fontSize: 12, color: colors.textSecondary },
  billVal: { fontSize: 12.5, fontWeight: '700', color: colors.forestDark },
  discInput: {
    borderWidth: 1,
    borderColor: '#DCEBE1',
    borderRadius: 8,
    width: 72,
    textAlign: 'center',
    paddingVertical: 4,
    fontWeight: '700',
  },
  billDivider: { height: 1, backgroundColor: '#E2EFE7', marginVertical: 2 },
  billTotalLbl: { fontSize: 14, fontWeight: '900', color: colors.forestDark },
  billTotalVal: { fontSize: 16, fontWeight: '900', color: colors.forestPrimary },

  submitBtn: {
    backgroundColor: colors.forestPrimary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 12 },
  dialogTitle: { fontSize: 16, fontWeight: '800', color: '#BE123C' },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  dialogBtns: { flexDirection: 'row', gap: 10 },
  dialogCancel: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  dialogCancelTxt: { fontWeight: '700', color: '#475569' },
  dialogConfirm: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#E11D48',
    alignItems: 'center',
  },
  dialogConfirmTxt: { fontWeight: '800', color: '#FFFFFF' },

  fieldInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.textMain,
  },

  /* Walk-In Redesigned Styles */
  walkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.forestDark,
    paddingTop: 48,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  walkOverline: { fontSize: 9.5, fontWeight: '800', color: '#FDE68A', letterSpacing: 0.8 },
  walkTitle: { fontSize: 17.5, fontWeight: '900', color: '#FFFFFF', marginTop: 1 },
  walkSub: { fontSize: 11, color: '#A7F3D0', marginTop: 2 },
  walkCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walkSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 10,
  },
  walkSecHeading: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  fulfillGrid: { flexDirection: 'row', gap: 10 },
  fulfillCard: {
    flex: 1,
    backgroundColor: '#F7FBF8',
    borderRadius: 14,
    padding: 11,
    borderWidth: 1.5,
    borderColor: '#DCEBE1',
    gap: 4,
  },
  fulfillCardActive: {
    backgroundColor: '#ECFDF5',
    borderColor: colors.forestPrimary,
  },
  fulfillTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  feePill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  feePillFree: { backgroundColor: '#D1FAE5' },
  feePillTxt: { fontSize: 9.5, fontWeight: '800', color: '#92400E' },
  feePillFreeTxt: { color: '#065F46' },
  fulfillTitle: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark },
  fulfillSub: { fontSize: 10.5, color: colors.textSecondary },

  inputGroup: { gap: 4 },
  walkLabel: { fontSize: 11.5, fontWeight: '700', color: colors.forestDark },
  walkInput: {
    backgroundColor: '#F7FBF8',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9.5,
    fontSize: 13,
    color: colors.textMain,
  },
  walkInputWhite: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C5E4D0',
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 12.5,
    color: colors.textMain,
  },
  addrSectionCard: {
    backgroundColor: '#F3FAF5',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    gap: 10,
  },
  addrSectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addrSectionTitle: { fontSize: 11, fontWeight: '900', color: colors.forestPrimary, letterSpacing: 0.5 },
  addrSectionNote: { fontSize: 10.5, color: colors.textSecondary },
  row2: { flexDirection: 'row', gap: 8 },
  row3: { flexDirection: 'row', gap: 7 },

  walkMedRow: {
    backgroundColor: '#F7FBF8',
    borderRadius: 13,
    padding: 10,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 8,
  },
  walkMedTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  walkMedNum: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walkMedNumTxt: { fontSize: 11, fontWeight: '900', color: colors.forestPrimary },
  trashWrap: { padding: 4 },
  walkMedBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lineSubtotal: { fontSize: 13, fontWeight: '900', color: colors.forestPrimary, minWidth: 64, textAlign: 'right' },

  discHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  discSavingsTxt: { fontSize: 12, fontWeight: '800', color: '#059669' },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeChip: {
    flex: 1,
    paddingVertical: 9.5,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    backgroundColor: '#F7FBF8',
    alignItems: 'center',
  },
  typeChipActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  typeTxt: { fontSize: 12, fontWeight: '800', color: colors.forestDark },

  walkBillCard: {
    backgroundColor: '#F3FAF5',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    gap: 8,
  },
  feeLabelWithBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' },
  tierBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tierBadgeTxt: { fontSize: 9.5, fontWeight: '800', color: '#065F46' },
  delivHintBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 9,
    padding: 8,
  },
  delivHintTxt: { fontSize: 11, color: '#92400E', fontWeight: '600' },
  walkFooterRow: { flexDirection: 'row', gap: 10 },
  walkCancelBtn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
  },
  walkCancelTxt: { color: '#334155', fontWeight: '800', fontSize: 13.5 },
});
