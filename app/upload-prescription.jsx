import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {
  Camera,
  Image as ImageIcon,
  FileText,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Navigation,
  Star,
} from 'lucide-react-native';
import colors from '../src/theme/colors';
import Header from '../src/components/common/Header';
import { prescriptionService } from '../src/services/api/prescriptionService';
import { pharmacyService } from '../src/services/api/pharmacyService';
import userApi from '../src/services/api/user.api';
import useAuthStore from '../src/store/useAuthStore';
import useLocationStore from '../src/store/useLocationStore';

const MAX_FILES = 10;

export default function UploadPrescriptionScreen() {
  const router = useRouter();
  const routeParams = useLocalSearchParams();
  const preselectedPharmacyId =
    typeof routeParams?.pharmacyId === 'string' ? routeParams.pharmacyId : '';
  const preselectedPharmacyName =
    typeof routeParams?.pharmacyName === 'string' ? routeParams.pharmacyName : '';
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated } = useAuthStore();
  const { currentLocation } = useLocationStore();

  const [step, setStep] = useState(1); // 1: Multi-File Upload & Notes | 2: Delivery Address & Submit
  const [pages, setPages] = useState([]);
  const [activeFileIndex, setActiveFileIndex] = useState(0);

  const [pharmacies, setPharmacies] = useState([]);
  const [selectedPharmacy, setSelectedPharmacy] = useState(null);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState(preselectedPharmacyId || '');
  const [notes, setNotes] = useState('');

  // Step 2: Saved Addresses + Location Form
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [addressMode, setAddressMode] = useState('manual'); // 'saved' | 'manual'
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [saveToProfile, setSaveToProfile] = useState(true);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [area, setArea] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('West Bengal');
  const [pincode, setPincode] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(null);

  useEffect(() => {
    Promise.all([
      pharmacyService.getPrimaryPharmacy().catch(() => null),
      pharmacyService.getPharmacies().catch(() => []),
    ]).then(([primaryHub, list]) => {
      const medsList = (Array.isArray(list) ? list : []).filter(
        (p) => p && (p.hasMedicineService !== false || p.isPrimary)
      );
      setPharmacies(medsList);

      if (preselectedPharmacyId) {
        const matched = medsList.find(
          (p) => String(p.id) === String(preselectedPharmacyId)
        );
        setSelectedPharmacyId(preselectedPharmacyId);
        setSelectedPharmacy(
          matched || { id: preselectedPharmacyId, name: preselectedPharmacyName || 'Selected Pharmacy' }
        );
      } else {
        const resolvedPrimary =
          primaryHub ||
          medsList.find((p) => p.isPrimary) ||
          medsList[0] ||
          null;
        if (resolvedPrimary) {
          setSelectedPharmacyId(resolvedPrimary.id);
          setSelectedPharmacy(resolvedPrimary);
        }
      }
    });
  }, [preselectedPharmacyId, preselectedPharmacyName]);

  useEffect(() => {
    setFullName((prev) => prev || user?.fullName || user?.name || '');
    setPhone((prev) => prev || user?.phone || '');
    if (currentLocation?.area) {
      setArea((prev) => prev || currentLocation.area);
    }
    if (currentLocation?.city) {
      setCity((prev) => prev || currentLocation.city);
    }
    if (currentLocation?.pincode) {
      setPincode((prev) => prev || currentLocation.pincode);
    }

    if (!isAuthenticated) {
      setSavedAddresses([]);
      setAddressMode('manual');
      return;
    }

    setLoadingAddresses(true);
    userApi
      .getAddresses()
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        setSavedAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.isDefault) || list[0];
          setSelectedAddressId(def.id);
          setAddressMode('saved');
        } else {
          setAddressMode('manual');
        }
      })
      .catch(() => {
        setSavedAddresses([]);
        setAddressMode('manual');
      })
      .finally(() => setLoadingAddresses(false));
  }, [isAuthenticated, user, currentLocation]);

  const appendPages = (newItems) => {
    setPages((prev) => {
      const remaining = Math.max(0, MAX_FILES - prev.length);
      if (remaining === 0) {
        Alert.alert('Limit Reached', `Maximum ${MAX_FILES} prescription files allowed.`);
        return prev;
      }
      if (newItems.length > remaining) {
        Alert.alert('Limit Notice', `Only ${remaining} more file(s) added (max ${MAX_FILES}).`);
      }
      const combined = [...prev, ...newItems.slice(0, remaining)];
      if (prev.length === 0 && combined.length > 0) {
        setActiveFileIndex(0);
      } else if (combined.length > prev.length) {
        setActiveFileIndex(combined.length - 1);
      }
      return combined;
    });
  };

  const handleCaptureCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera permission is required to capture prescription.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets?.length > 0) {
        const asset = result.assets[0];
        appendPages([
          {
            id: `${Date.now()}-${Math.random()}`,
            uri: asset.uri,
            rotation: 0,
            zoom: 1,
            type: 'image',
            mimeType: asset.mimeType || 'image/jpeg',
            name: asset.fileName || `Rx_Camera_${Date.now()}.jpg`,
          },
        ]);
      }
    } catch {
      Alert.alert('Camera Error', 'Could not open camera.');
    }
  };

  const handlePickGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Gallery permission is needed to pick prescription photos.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        selectionLimit: Math.max(1, MAX_FILES - pages.length),
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.length > 0) {
        appendPages(
          result.assets.map((asset, idx) => ({
            id: `${Date.now()}-${idx}-${Math.random()}`,
            uri: asset.uri,
            rotation: 0,
            zoom: 1,
            type: 'image',
            mimeType: asset.mimeType || 'image/jpeg',
            name: asset.fileName || `Rx_Photo_${pages.length + idx + 1}.jpg`,
          }))
        );
      }
    } catch {
      Alert.alert('Gallery Error', 'Could not open photo library.');
    }
  };

  const handlePickDocuments = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.length > 0) {
        appendPages(
          result.assets.map((doc, idx) => ({
            id: `${Date.now()}-pdf-${idx}-${Math.random()}`,
            uri: doc.uri,
            rotation: 0,
            zoom: 1,
            type: 'pdf',
            mimeType: doc.mimeType || 'application/pdf',
            name: doc.name || `Prescription_${pages.length + idx + 1}.pdf`,
          }))
        );
      }
    } catch {
      Alert.alert('Document Error', 'Could not attach PDF document.');
    }
  };

  const handleRotateActive = () => {
    setPages((prev) =>
      prev.map((p, idx) =>
        idx === activeFileIndex ? { ...p, rotation: (p.rotation + 90) % 360 } : p
      )
    );
  };

  const handleZoomActive = (delta) => {
    setPages((prev) =>
      prev.map((p, idx) =>
        idx === activeFileIndex
          ? { ...p, zoom: Math.max(0.75, Math.min(2.2, Number(((p.zoom || 1) + delta).toFixed(2)))) }
          : p
      )
    );
  };

  const handleRemovePage = (index) => {
    setPages((prev) => {
      const next = prev.filter((_, i) => i !== index);
      setActiveFileIndex((curr) => (curr >= next.length ? Math.max(0, next.length - 1) : curr));
      return next;
    });
  };

  const handleUseCurrentHubLocation = () => {
    if (!currentLocation) return;
    setArea(currentLocation.area || currentLocation.label || '');
    setCity(currentLocation.city || 'Durgapur');
    setPincode(currentLocation.pincode || '');
    setStateName(currentLocation.state || 'West Bengal');
  };

  const resolveDeliveryAddress = () => {
    if (addressMode === 'saved' && selectedAddressId) {
      const found = savedAddresses.find((a) => a.id === selectedAddressId);
      if (found) {
        return {
          fullName: found.fullName || user?.fullName || '',
          phone: found.phone || user?.phone || '',
          line1: found.line1 || '',
          line2: found.line2 || '',
          area: found.area || found.line2 || '',
          landmark: found.landmark || '',
          city: found.city || '',
          state: found.state || 'West Bengal',
          pincode: found.pincode || '',
        };
      }
    }
    return {
      fullName: (fullName || user?.fullName || '').trim(),
      phone: (phone || user?.phone || '').replace(/[^0-9]/g, '').slice(-10),
      line1: line1.trim(),
      line2: line2.trim(),
      area: area.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      state: stateName.trim() || 'West Bengal',
      pincode: pincode.replace(/[^0-9]/g, '').trim(),
    };
  };

  const handleContinueStep2 = () => {
    if (pages.length === 0) {
      Alert.alert(
        'Prescription Required',
        'Please attach at least one photo or PDF of your prescription.'
      );
      return;
    }
    setStep(2);
  };

  const handleSubmit = async () => {
    if (pages.length === 0) {
      setStep(1);
      return;
    }
    const deliveryAddress = resolveDeliveryAddress();
    if (!deliveryAddress.line1) {
      Alert.alert('Address Required', 'Please enter House / Flat / Street Address (Line 1).');
      return;
    }
    if (!deliveryAddress.area && !deliveryAddress.city) {
      Alert.alert('Location Required', 'Please enter Delivery Area / Locality or City.');
      return;
    }
    if (!deliveryAddress.city) {
      Alert.alert('City Required', 'Please enter your delivery city.');
      return;
    }
    if (!/^\d{6}$/.test(deliveryAddress.pincode || '')) {
      Alert.alert('Valid Pincode Required', 'Please enter a valid 6-digit delivery pincode.');
      return;
    }

    setIsUploading(true);
    try {
      if (isAuthenticated && addressMode === 'manual' && saveToProfile) {
        try {
          await userApi.addAddress({
            label: 'Home',
            fullName: deliveryAddress.fullName || user?.fullName || 'Patient',
            phone: deliveryAddress.phone || user?.phone || '9000000000',
            line1: deliveryAddress.line1,
            line2: deliveryAddress.area || deliveryAddress.line2 || '',
            landmark: deliveryAddress.landmark || '',
            city: deliveryAddress.city,
            state: deliveryAddress.state || 'West Bengal',
            pincode: deliveryAddress.pincode,
            isDefault: savedAddresses.length === 0,
          });
        } catch {}
      }

      const formData = new FormData();
      if (selectedPharmacyId) {
        formData.append('pharmacyId', selectedPharmacyId);
      }
      if (notes.trim()) {
        formData.append('patientNote', notes.trim());
      }
      formData.append('deliveryAddress', JSON.stringify(deliveryAddress));

      pages.forEach((page, idx) => {
        formData.append('files', {
          uri: page.uri,
          type: page.mimeType || (page.type === 'pdf' ? 'application/pdf' : 'image/jpeg'),
          name: page.name || `prescription_${idx + 1}.jpg`,
        });
      });

      const res = await prescriptionService.uploadPrescription(formData);
      const rxObj = res?.prescription || res;
      setUploadSuccess({
        id: rxObj?.id || '',
        pharmacyName:
          pharmacies.find((p) => p.id === selectedPharmacyId)?.name ||
          preselectedPharmacyName ||
          'Licensed Partner Pharmacy',
        deliveryAddress,
        fileCount: pages.length,
      });
    } catch (err) {
      Alert.alert(
        'Upload Failed',
        err?.response?.data?.message || err?.message || 'Failed to upload prescription.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  if (uploadSuccess) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" backgroundColor="#FFFFFF" />
        <Header />
        <View style={[styles.successContainer, { paddingBottom: Math.max(insets.bottom, 20) + 20 }]}>
          <View style={styles.successCircle}>
            <CheckCircle2 size={54} color={colors.forestPrimary} />
          </View>
          <Text style={styles.successTitle}>Prescription Submitted!</Text>
          <Text style={styles.successSub}>
            {uploadSuccess.fileCount} file(s) sent to {uploadSuccess.pharmacyName} for licensed pharmacist verification.
          </Text>
          <View style={styles.successAddrBox}>
            <MapPin size={15} color={colors.forestPrimary} />
            <Text style={styles.successAddrText}>
              Delivery to:{' '}
              {[
                uploadSuccess.deliveryAddress.line1,
                uploadSuccess.deliveryAddress.area,
                uploadSuccess.deliveryAddress.city,
                uploadSuccess.deliveryAddress.pincode,
              ]
                .filter(Boolean)
                .join(', ')}
            </Text>
          </View>

          <View style={styles.successActions}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.replace('/prescriptions')}
              style={styles.secondaryOutlineBtn}
            >
              <Text style={styles.secondaryOutlineText}>My Prescriptions</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.replace('/(patient)/home')}
              style={styles.doneBtn}
            >
              <Text style={styles.doneBtnText}>Back to Home</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  const activePage = pages[activeFileIndex] || null;
  const activePharmacyObj =
    selectedPharmacy || pharmacies.find((p) => String(p.id) === String(selectedPharmacyId));
  const displayPharmacyName =
    activePharmacyObj?.name || preselectedPharmacyName || 'Primary Pharmacy';

  if (!isAuthenticated) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" backgroundColor="#FFFFFF" />
        <Header />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 }}>
          <View style={styles.sourceIconCircle}>
            <ShieldCheck size={24} color={colors.forestPrimary} />
          </View>
          <Text style={styles.heading}>Sign In Required</Text>
          <Text style={[styles.subheading, { textAlign: 'center', maxWidth: 320 }]}>
            Guests can browse medicines and add OTC items to cart. Please sign in to upload prescriptions and place medicine orders.
          </Text>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(auth)/login')}
            style={{
              backgroundColor: colors.forestPrimary,
              paddingHorizontal: 22,
              paddingVertical: 13,
              borderRadius: 14,
              marginTop: 6,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' }}>
              Sign In to Order Medicines
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 8 }}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <Header />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 28) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          onPress={() => (step === 2 ? setStep(1) : router.back())}
          style={styles.backButton}
        >
          <ArrowLeft size={18} color={colors.forestPrimary} />
          <Text style={styles.backButtonText}>
            {step === 2 ? 'Back to Step 1 (Files)' : 'Back'}
          </Text>
        </TouchableOpacity>

        <View style={styles.targetBanner}>
          <ShieldCheck size={16} color="#065F46" />
          <View style={{ flex: 1 }}>
            <Text style={styles.targetBannerLabel}>Selected Pharmacy</Text>
            <Text style={styles.targetBannerText} numberOfLines={1}>
              {displayPharmacyName}
              {activePharmacyObj?.isPrimary && !preselectedPharmacyId ? '' : ''}
            </Text>
          </View>
        </View>

        {/* Step Progress */}
        <View style={styles.stepPillRow}>
          <View style={[styles.stepChip, step === 1 && styles.stepChipActive]}>
            <Text style={[styles.stepChipText, step === 1 && styles.stepChipTextActive]}>
              1. Upload Rx ({pages.length}/{MAX_FILES})
            </Text>
          </View>
          <ArrowRight size={14} color={colors.textMuted} />
          <View style={[styles.stepChip, step === 2 && styles.stepChipActive]}>
            <Text style={[styles.stepChipText, step === 2 && styles.stepChipTextActive]}>
              2. Delivery Address
            </Text>
          </View>
        </View>

        <Text style={styles.heading}>
          {step === 1 ? 'Upload Doctor Prescription' : 'Select Delivery Location & Address'}
        </Text>
        <Text style={styles.subheading}>
          {step === 1
            ? 'Upload up to 10 photos or PDFs of your doctor prescription for pharmacist review.'
            : 'Provide your doorstep address so the pharmacist can dispense & dispatch directly to you.'}
        </Text>

        {step === 1 ? (
          <>
            <View style={styles.sourceButtonsRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleCaptureCamera}
                style={styles.sourceBtn}
              >
                <View style={styles.sourceIconCircle}>
                  <Camera size={21} color={colors.forestPrimary} />
                </View>
                <Text style={styles.sourceBtnTitle}>Camera</Text>
                <Text style={styles.sourceBtnSub}>Capture photo</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handlePickGallery}
                style={styles.sourceBtn}
              >
                <View style={styles.sourceIconCircle}>
                  <ImageIcon size={21} color={colors.forestPrimary} />
                </View>
                <Text style={styles.sourceBtnTitle}>Gallery</Text>
                <Text style={styles.sourceBtnSub}>Multi-select</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handlePickDocuments}
                style={styles.sourceBtn}
              >
                <View style={styles.sourceIconCircle}>
                  <FileText size={21} color={colors.forestPrimary} />
                </View>
                <Text style={styles.sourceBtnTitle}>PDF Files</Text>
                <Text style={styles.sourceBtnSub}>Multi-PDF</Text>
              </TouchableOpacity>
            </View>

            {pages.length > 0 && activePage && (
              <View style={styles.previewBoxCard}>
                <View style={styles.previewBoxTop}>
                  <Text style={styles.previewCounter}>
                    Page {activeFileIndex + 1} of {pages.length}:{' '}
                    <Text style={{ fontWeight: '600' }} numberOfLines={1}>
                      {activePage.name}
                    </Text>
                  </Text>
                  <TouchableOpacity onPress={() => setPages([])} style={styles.clearAllBtn}>
                    <Trash2 size={14} color="#E11D48" />
                    <Text style={styles.clearAllText}>Clear All</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.previewStage}>
                  {activePage.type === 'pdf' ? (
                    <View style={styles.pdfStageInner}>
                      <FileText size={44} color={colors.forestPrimary} />
                      <Text style={styles.pdfStageTitle} numberOfLines={2}>
                        {activePage.name}
                      </Text>
                      <Text style={styles.pdfStageSub}>
                        PDF Document ready for verification
                      </Text>
                    </View>
                  ) : (
                    <Image
                      source={{ uri: activePage.uri }}
                      style={[
                        styles.stageImage,
                        {
                          transform: [
                            { scale: activePage.zoom || 1 },
                            { rotate: `${activePage.rotation || 0}deg` },
                          ],
                        },
                      ]}
                      resizeMode="contain"
                    />
                  )}

                  {pages.length > 1 && (
                    <>
                      <TouchableOpacity
                        onPress={() =>
                          setActiveFileIndex((prev) => (prev - 1 + pages.length) % pages.length)
                        }
                        style={[styles.stageArrow, { left: 10 }]}
                      >
                        <ChevronLeft size={18} color={colors.forestDark} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          setActiveFileIndex((prev) => (prev + 1) % pages.length)
                        }
                        style={[styles.stageArrow, { right: 10 }]}
                      >
                        <ChevronRight size={18} color={colors.forestDark} />
                      </TouchableOpacity>
                    </>
                  )}

                  {activePage.type === 'image' && (
                    <View style={styles.stageControls}>
                      <TouchableOpacity
                        onPress={() => handleZoomActive(-0.2)}
                        style={styles.stageCtrlBtn}
                      >
                        <ZoomOut size={15} color={colors.forestDark} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleZoomActive(0.2)}
                        style={styles.stageCtrlBtn}
                      >
                        <ZoomIn size={15} color={colors.forestDark} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleRotateActive}
                        style={styles.stageCtrlBtn}
                      >
                        <RotateCw size={15} color={colors.forestDark} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.thumbStrip}
                >
                  {pages.map((item, idx) => {
                    const isActive = idx === activeFileIndex;
                    return (
                      <TouchableOpacity
                        key={item.id || idx}
                        activeOpacity={0.85}
                        onPress={() => setActiveFileIndex(idx)}
                        style={[styles.thumbChip, isActive && styles.thumbChipActive]}
                      >
                        {item.type === 'pdf' ? (
                          <FileText size={16} color={colors.forestPrimary} />
                        ) : (
                          <Image source={{ uri: item.uri }} style={styles.thumbImg} />
                        )}
                        <Text style={styles.thumbName} numberOfLines={1}>
                          {idx + 1}. {item.name}
                        </Text>
                        <TouchableOpacity
                          onPress={() => handleRemovePage(idx)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        >
                          <Trash2 size={13} color="#EF4444" />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Instructions for Pharmacist (Optional)</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={3}
                placeholder="e.g. Call before dispatching substitutes, need 15 days dosage..."
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { minHeight: 74, textAlignVertical: 'top', marginBottom: 0 }]}
              />
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleContinueStep2}
              style={styles.primaryCtaBtn}
            >
              <Text style={styles.primaryCtaText}>Continue to Delivery Location & Address</Text>
              <ArrowRight size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </>
        ) : (
          <>
            {savedAddresses.length > 0 && (
              <View style={styles.modeSwitchRow}>
                <TouchableOpacity
                  onPress={() => setAddressMode('saved')}
                  style={[styles.modeBtn, addressMode === 'saved' && styles.modeBtnActive]}
                >
                  <Text
                    style={[styles.modeBtnText, addressMode === 'saved' && styles.modeBtnTextActive]}
                  >
                    Saved Addresses ({savedAddresses.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setAddressMode('manual')}
                  style={[styles.modeBtn, addressMode === 'manual' && styles.modeBtnActive]}
                >
                  <Text
                    style={[
                      styles.modeBtnText,
                      addressMode === 'manual' && styles.modeBtnTextActive,
                    ]}
                  >
                    Enter New Address
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {loadingAddresses ? (
              <ActivityIndicator
                size="small"
                color={colors.forestPrimary}
                style={{ marginVertical: 16 }}
              />
            ) : addressMode === 'saved' && savedAddresses.length > 0 ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Choose Saved Delivery Address</Text>
                {savedAddresses.map((addr) => {
                  const selected = selectedAddressId === addr.id;
                  return (
                    <TouchableOpacity
                      key={addr.id}
                      onPress={() => setSelectedAddressId(addr.id)}
                      style={[styles.savedAddrCard, selected && styles.savedAddrCardActive]}
                    >
                      <View style={styles.savedAddrTop}>
                        <View style={styles.addrLabelPill}>
                          <Text style={styles.addrLabelText}>{addr.label || 'Home'}</Text>
                        </View>
                        {addr.isDefault && (
                          <View style={styles.defaultBadge}>
                            <Star size={10} color="#FFFFFF" />
                            <Text style={styles.defaultBadgeText}>Default</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.savedAddrName}>{addr.fullName}</Text>
                      <Text style={styles.savedAddrLine}>
                        {addr.line1}
                        {addr.area || addr.line2 ? `, ${addr.area || addr.line2}` : ''}, {addr.city},{' '}
                        {addr.state} - {addr.pincode}
                      </Text>
                      <Text style={styles.savedAddrPhone}>{addr.phone}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={styles.sectionCard}>
                <View style={styles.addrFormHeader}>
                  <Text style={styles.sectionTitle}>Delivery Address & Location</Text>
                  <TouchableOpacity onPress={handleUseCurrentHubLocation} style={styles.hubFillBtn}>
                    <Navigation size={12} color={colors.forestPrimary} />
                    <Text style={styles.hubFillText}>Use Hub Location</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.fieldLabel}>Recipient Name</Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Patient / Recipient Full Name"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>Contact Mobile Number</Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  placeholder="10-digit mobile number"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>House / Flat / Street Address (Line 1) *</Text>
                <TextInput
                  value={line1}
                  onChangeText={setLine1}
                  placeholder="Flat 3B, Shantiniketan Apartment, City Centre..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>Area / Locality *</Text>
                <TextInput
                  value={area}
                  onChangeText={setArea}
                  placeholder="e.g. City Centre, Bidhannagar, Benachity"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>Landmark / Floor (Optional)</Text>
                <TextInput
                  value={landmark}
                  onChangeText={setLandmark}
                  placeholder="Near Junction Mall"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />

                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>City *</Text>
                    <TextInput
                      value={city}
                      onChangeText={setCity}
                      placeholder="Durgapur"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Pincode (6 digits) *</Text>
                    <TextInput
                      value={pincode}
                      onChangeText={setPincode}
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="713216"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                </View>

                <Text style={styles.fieldLabel}>State</Text>
                <TextInput
                  value={stateName}
                  onChangeText={setStateName}
                  placeholder="West Bengal"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />

                {isAuthenticated && (
                  <View style={styles.saveSwitchRow}>
                    <Text style={styles.saveSwitchLabel}>
                      Save this delivery address to my profile
                    </Text>
                    <Switch
                      value={saveToProfile}
                      onValueChange={setSaveToProfile}
                      trackColor={{ false: '#CBD5E1', true: colors.forestPrimary }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                )}
              </View>
            )}

            <View style={styles.safetyPill}>
              <ShieldCheck size={15} color={colors.forestPrimary} />
              <Text style={styles.safetyText}>
                Encrypted upload • Reviewed only by registered partner pharmacists
              </Text>
            </View>

            <View style={styles.step2Actions}>
              <TouchableOpacity
                onPress={() => setStep(1)}
                style={styles.backStepBtn}
                disabled={isUploading}
              >
                <ArrowLeft size={16} color={colors.forestDark} />
                <Text style={styles.backStepText}>Files</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleSubmit}
                disabled={isUploading}
                style={[styles.primaryCtaBtn, { flex: 1, marginTop: 0 }]}
              >
                {isUploading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.primaryCtaText}>Submit Prescription ({pages.length})</Text>
                    <CheckCircle2 size={16} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { padding: 15, backgroundColor: colors.surfaceBg, gap: 12 },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backButtonText: { fontSize: 13, fontWeight: '700', color: colors.forestPrimary },
  targetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 13,
  },
  targetBannerLabel: { fontSize: 10.5, fontWeight: '700', color: '#047857', textTransform: 'uppercase' },
  targetBannerText: { fontSize: 13.5, fontWeight: '900', color: '#065F46', marginTop: 1 },
  stepPillRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepChip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  stepChipActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  stepChipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  stepChipTextActive: { color: '#FFFFFF' },
  heading: { fontSize: 20, fontWeight: '900', color: colors.forestDark },
  subheading: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  sourceButtonsRow: { flexDirection: 'row', gap: 10 },
  sourceBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 5,
  },
  sourceIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceBtnTitle: { fontSize: 13, fontWeight: '800', color: colors.forestDark },
  sourceBtnSub: { fontSize: 10.5, color: colors.textSecondary },
  previewBoxCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  previewBoxTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewCounter: { flex: 1, fontSize: 12.5, fontWeight: '800', color: colors.forestDark },
  clearAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clearAllText: { fontSize: 11.5, fontWeight: '700', color: '#E11D48' },
  previewStage: {
    height: 220,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  stageImage: { width: '100%', height: '100%' },
  pdfStageInner: { alignItems: 'center', padding: 18, gap: 6 },
  pdfStageTitle: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark, textAlign: 'center' },
  pdfStageSub: { fontSize: 11.5, color: colors.textSecondary },
  stageArrow: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  stageControls: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 99,
  },
  stageCtrlBtn: { padding: 4 },
  thumbStrip: { gap: 8, paddingVertical: 2 },
  thumbChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    paddingHorizontal: 9,
    paddingVertical: 6,
    maxWidth: 165,
  },
  thumbChipActive: { backgroundColor: colors.mintLighter, borderColor: colors.forestPrimary },
  thumbImg: { width: 22, height: 22, borderRadius: 4 },
  thumbName: { fontSize: 11, fontWeight: '700', color: colors.forestDark, maxWidth: 95 },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  sectionTitle: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  pharmChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  pharmChipActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  pharmChipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  pharmChipTextActive: { color: '#FFFFFF' },
  modeSwitchRow: { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  modeBtnActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  modeBtnText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  modeBtnTextActive: { color: '#FFFFFF' },
  savedAddrCard: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 4,
  },
  savedAddrCardActive: {
    backgroundColor: colors.mintLighter,
    borderColor: colors.forestPrimary,
    borderWidth: 1.5,
  },
  savedAddrTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addrLabelPill: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 7,
  },
  addrLabelText: { fontSize: 10, fontWeight: '800', color: colors.forestPrimary },
  defaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
  },
  defaultBadgeText: { fontSize: 9.5, fontWeight: '800', color: '#FFFFFF' },
  savedAddrName: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  savedAddrLine: { fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
  savedAddrPhone: { fontSize: 11.5, color: colors.textMuted },
  addrFormHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hubFillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  hubFillText: { fontSize: 11, fontWeight: '800', color: colors.forestPrimary },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textMain },
  input: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.textMain,
    marginBottom: 8,
  },
  row2: { flexDirection: 'row', gap: 10 },
  saveSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  saveSwitchLabel: { fontSize: 12, fontWeight: '700', color: colors.textMain, flex: 1 },
  safetyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.mintLighter,
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: '#C6E7D2',
  },
  safetyText: { fontSize: 11.5, fontWeight: '600', color: colors.forestPrimary, flex: 1 },
  primaryCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 4,
  },
  primaryCtaText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  step2Actions: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 4 },
  backStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
  },
  backStepText: { fontSize: 13, fontWeight: '800', color: colors.forestDark },
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
    backgroundColor: colors.surfaceBg,
  },
  successCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontSize: 22, fontWeight: '900', color: colors.forestDark },
  successSub: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 19 },
  successAddrBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  successAddrText: { fontSize: 12, fontWeight: '700', color: colors.forestDark, flex: 1 },
  successActions: { flexDirection: 'row', gap: 10, marginTop: 8, width: '100%' },
  secondaryOutlineBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.forestPrimary,
    paddingVertical: 13,
    borderRadius: 13,
    alignItems: 'center',
  },
  secondaryOutlineText: { fontSize: 13, fontWeight: '800', color: colors.forestPrimary },
  doneBtn: {
    flex: 1,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 13,
    borderRadius: 13,
    alignItems: 'center',
  },
  doneBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
