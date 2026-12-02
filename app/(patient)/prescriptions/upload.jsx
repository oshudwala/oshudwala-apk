import React, { useState } from 'react';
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {
  Camera,
  Image as ImageIcon,
  FileText,
  RotateCw,
  Trash2,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Upload,
} from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import { prescriptionService } from '../../../src/services/api/prescriptionService';
import { MOCK_PHARMACIES } from '../../../src/services/mock/mockData';

export default function PrescriptionUploadScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [pages, setPages] = useState([]); // array of { uri, rotation, type: 'image' | 'pdf', name }
  const [selectedPharmacyId, setSelectedPharmacyId] = useState('pharm-1');
  const [notes, setNotes] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // 1. Camera Capture
  const handleCaptureCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera permission is required to photograph your prescription.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsEditing: true,
        aspect: [4, 5],
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setPages([...pages, { uri: asset.uri, rotation: 0, type: 'image', name: `Prescription_${pages.length + 1}.jpg` }]);
      }
    } catch (e) {
      Alert.alert('Camera Error', 'Could not open camera.');
    }
  };

  // 2. Gallery Selection
  const handlePickGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Gallery access is needed to select prescription images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.85,
      });

      if (!result.canceled && result.assets) {
        const newImages = result.assets.map((asset, i) => ({
          uri: asset.uri,
          rotation: 0,
          type: 'image',
          name: `Prescription_Page_${pages.length + i + 1}.jpg`,
        }));
        setPages([...pages, ...newImages]);
      }
    } catch (e) {
      Alert.alert('Gallery Error', 'Could not open photo gallery.');
    }
  };

  // 3. PDF Picker
  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const doc = result.assets[0];
        setPages([
          ...pages,
          {
            uri: doc.uri,
            rotation: 0,
            type: 'pdf',
            name: doc.name || 'Prescription.pdf',
          },
        ]);
      }
    } catch (e) {
      Alert.alert('Document Error', 'Could not select document.');
    }
  };

  // Rotate Page
  const handleRotatePage = (index) => {
    const updated = [...pages];
    updated[index].rotation = (updated[index].rotation + 90) % 360;
    setPages(updated);
  };

  // Remove Page
  const handleRemovePage = (index) => {
    setPages(pages.filter((_, i) => i !== index));
  };

  // Submit Prescription
  const handleSubmit = async () => {
    if (pages.length === 0) {
      Alert.alert('Prescription Required', 'Please take a photo, pick an image, or attach a PDF of your prescription.');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('pharmacyId', selectedPharmacyId);
      formData.append('notes', notes);
      pages.forEach((page, idx) => {
        formData.append('files', {
          uri: page.uri,
          type: page.type === 'pdf' ? 'application/pdf' : 'image/jpeg',
          name: page.name || `prescription_${idx}.jpg`,
        });
      });

      await prescriptionService.uploadPrescription(formData);
      setIsUploading(false);
      setUploadSuccess(true);
    } catch (err) {
      setIsUploading(false);
      Alert.alert('Upload Error', 'Failed to upload prescription. Please try again.');
    }
  };

  if (uploadSuccess) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" />
        <Header />
        <View style={[styles.successContainer, { paddingBottom: Math.max(insets.bottom, 20) + 20 }]}>
          <View style={styles.successCircle}>
            <CheckCircle2 size={54} color={colors.forestPrimary} />
          </View>
          <Text style={styles.successTitle}>Prescription Submitted!</Text>
          <Text style={styles.successSub}>
            Our licensed pharmacists at {MOCK_PHARMACIES.find((p) => p.id === selectedPharmacyId)?.name || 'the pharmacy'} are currently verifying the prescription items and dosage.
          </Text>
          <Text style={styles.successNote}>
            You will receive an in-app notification once the medications are verified and packed for delivery.
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.replace('/(patient)/home')}
            style={styles.doneBtn}
          >
            <Text style={styles.doneBtnText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" />
      <Header />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 30) + 30 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Back Button */}
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backButtonText}>Back to Home</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>Upload Prescription</Text>
        <Text style={styles.subheading}>
          Take a photo, select from your gallery, or attach an electronic PDF prescription.
        </Text>

        {/* 3 Upload Action Buttons */}
        <View style={styles.sourceButtonsRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleCaptureCamera}
            style={styles.sourceBtn}
          >
            <View style={styles.sourceIconCircle}>
              <Camera size={22} color={colors.forestPrimary} />
            </View>
            <Text style={styles.sourceBtnTitle}>Camera</Text>
            <Text style={styles.sourceBtnSub}>Take photo</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handlePickGallery}
            style={styles.sourceBtn}
          >
            <View style={styles.sourceIconCircle}>
              <ImageIcon size={22} color={colors.forestPrimary} />
            </View>
            <Text style={styles.sourceBtnTitle}>Gallery</Text>
            <Text style={styles.sourceBtnSub}>Select photos</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handlePickDocument}
            style={styles.sourceBtn}
          >
            <View style={styles.sourceIconCircle}>
              <FileText size={22} color={colors.forestPrimary} />
            </View>
            <Text style={styles.sourceBtnTitle}>PDF File</Text>
            <Text style={styles.sourceBtnSub}>Digital document</Text>
          </TouchableOpacity>
        </View>

        {/* Selected Prescription Previews */}
        {pages.length > 0 && (
          <View style={styles.previewSection}>
            <Text style={styles.sectionTitle}>
              Prescription Pages ({pages.length})
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.previewList}>
              {pages.map((item, index) => (
                <View key={index} style={styles.previewCard}>
                  {item.type === 'pdf' ? (
                    <View style={styles.pdfCardPlaceholder}>
                      <FileText size={36} color={colors.forestPrimary} />
                      <Text style={styles.pdfName} numberOfLines={2}>
                        {item.name}
                      </Text>
                    </View>
                  ) : (
                    <Image
                      source={{ uri: item.uri }}
                      style={[
                        styles.previewImage,
                        { transform: [{ rotate: `${item.rotation}deg` }] },
                      ]}
                      resizeMode="cover"
                    />
                  )}

                  {/* Actions on Page: Rotate & Remove */}
                  <View style={styles.pageActions}>
                    {item.type === 'image' && (
                      <TouchableOpacity
                        onPress={() => handleRotatePage(index)}
                        style={styles.actionIconBtn}
                      >
                        <RotateCw size={14} color={colors.forestPrimary} />
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      onPress={() => handleRemovePage(index)}
                      style={[styles.actionIconBtn, styles.deleteBtn]}
                    >
                      <Trash2 size={14} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Preferred Pharmacy Selector */}
        <View style={styles.formGroup}>
          <Text style={styles.sectionTitle}>Select Preferred Pharmacy</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pharmacySelectScroll}>
            {MOCK_PHARMACIES.map((pharm) => {
              const isSelected = selectedPharmacyId === pharm.id;
              return (
                <TouchableOpacity
                  key={pharm.id}
                  activeOpacity={0.8}
                  onPress={() => setSelectedPharmacyId(pharm.id)}
                  style={[styles.pharmItem, isSelected && styles.pharmItemSelected]}
                >
                  <Text style={[styles.pharmItemName, isSelected && styles.pharmItemNameSelected]}>
                    {pharm.name}
                  </Text>
                  <Text style={styles.pharmItemDist}>{pharm.distanceKm} km away</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Pharmacist Notes */}
        <View style={styles.formGroup}>
          <Text style={styles.sectionTitle}>Notes for Pharmacist (Optional)</Text>
          <TextInput
            style={styles.notesInput}
            placeholder="e.g. Please provide sugar-free syrup if prescribed, or call me before dispatch."
            placeholderTextColor={colors.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Validation Info Box */}
        <View style={styles.noticeBox}>
          <AlertTriangle size={16} color="#D97706" style={styles.noticeIcon} />
          <Text style={styles.noticeText}>
            Our pharmacists adhere strictly to DGDA regulations. Prescription medications will only be dispensed after authentic verification by a registered pharmacist.
          </Text>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSubmit}
          disabled={isUploading}
          style={styles.submitBtn}
        >
          {isUploading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Upload size={18} color="#FFFFFF" />
              <Text style={styles.submitBtnText}>Submit Prescription for Review</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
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
    paddingBottom: 40,
    backgroundColor: colors.surfaceBg,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    letterSpacing: -0.4,
  },
  subheading: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 16,
  },
  sourceButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  sourceBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  sourceIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
  sourceBtnTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
    marginBottom: 2,
  },
  sourceBtnSub: {
    fontSize: 10,
    color: colors.textSecondary,
  },
  previewSection: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forestDeep,
    marginBottom: 10,
  },
  previewList: {
    gap: 12,
  },
  previewCard: {
    width: 130,
    height: 160,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6ECE8',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  pdfCardPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    backgroundColor: colors.mintSoft,
  },
  pdfName: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.forestDark,
    textAlign: 'center',
    marginTop: 8,
  },
  pageActions: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    flexDirection: 'row',
    gap: 6,
  },
  actionIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  deleteBtn: {
    backgroundColor: '#FEE2E2',
  },
  formGroup: {
    marginBottom: 18,
  },
  pharmacySelectScroll: {
    gap: 10,
  },
  pharmItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  pharmItemSelected: {
    backgroundColor: colors.mintLight,
    borderColor: colors.forestPrimary,
  },
  pharmItemName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMain,
  },
  pharmItemNameSelected: {
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  pharmItemDist: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  notesInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    fontSize: 13,
    color: colors.textMain,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    textAlignVertical: 'top',
    minHeight: 80,
  },
  noticeBox: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FEF3C7',
    marginBottom: 20,
    gap: 8,
  },
  noticeIcon: {
    marginTop: 2,
  },
  noticeText: {
    flex: 1,
    fontSize: 11,
    color: '#92400E',
    lineHeight: 15,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.forestPrimary,
    borderRadius: 16,
    height: 50,
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  successContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  successCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 8,
  },
  successSub: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 12,
  },
  successNote: {
    fontSize: 12,
    color: colors.forestPrimary,
    textAlign: 'center',
    marginBottom: 24,
    fontWeight: '600',
  },
  doneBtn: {
    backgroundColor: colors.forestPrimary,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 16,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
