import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, MapPin, Plus, Check, Trash2, Star, X } from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import userApi from '../../../src/services/api/user.api';
import useAuthStore from '../../../src/store/useAuthStore';

export default function AddressesScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [addresses, setAddresses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // New Address Form State
  const [label, setLabel] = useState('Home');
  const [recipient, setRecipient] = useState(user?.fullName || user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('Durgapur');
  const [state, setState] = useState('West Bengal');
  const [pincode, setPincode] = useState('713216');
  const [isDefault, setIsDefault] = useState(false);

  const loadAddresses = async () => {
    setIsLoading(true);
    try {
      const data = await userApi.getAddresses();
      setAddresses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Failed to load addresses:', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAddresses();
  }, []);

  const handleCreateAddress = async () => {
    const contactPhone = (phone || user?.phone || '').trim().replace(/[^0-9]/g, '');
    if (!line1.trim() || !city.trim() || !pincode.trim() || contactPhone.length !== 10) {
      Alert.alert(
        'Required Fields',
        'Please complete street address, city, pincode, and a valid 10-digit contact phone number.'
      );
      return;
    }

    setIsSaving(true);
    try {
      await userApi.addAddress({
        label,
        fullName: recipient || user?.fullName || 'Patient',
        phone: contactPhone,
        line1: line1.trim(),
        city: city.trim(),
        state: state.trim(),
        pincode: pincode.trim(),
        isDefault,
      });

      setIsModalOpen(false);
      setLine1('');
      loadAddresses();
      Alert.alert('Success', 'Address saved to your profile.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save address.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await userApi.updateAddress(id, { isDefault: true });
      loadAddresses();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to set default address.');
    }
  };

  const handleDeleteAddress = (id) => {
    Alert.alert('Remove Address', 'Are you sure you want to remove this delivery address?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await userApi.deleteAddress(id);
            loadAddresses();
          } catch (err) {
            Alert.alert('Error', err.message || 'Failed to remove address.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.headerRow}>
          <Text style={styles.heading}>Saved Addresses</Text>
          <TouchableOpacity onPress={loadAddresses}>
            <Text style={styles.refreshLink}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="small" color={colors.forestPrimary} />
            <Text style={styles.loaderText}>Loading saved addresses...</Text>
          </View>
        ) : addresses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MapPin size={36} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No saved addresses yet</Text>
            <Text style={styles.emptySub}>
              Add an address below for express doorstep delivery.
            </Text>
          </View>
        ) : (
          addresses.map((item) => (
            <View key={item.id} style={[styles.addressCard, item.isDefault && styles.defaultCard]}>
              <View style={styles.iconCircle}>
                <MapPin size={18} color={colors.forestPrimary} />
              </View>
              <View style={styles.info}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>{item.label || 'Address'}</Text>
                  {item.isDefault ? (
                    <View style={styles.defaultBadge}>
                      <Star size={10} color={colors.forestPrimary} style={{ marginRight: 2 }} />
                      <Text style={styles.defaultText}>Default</Text>
                    </View>
                  ) : (
                    <TouchableOpacity onPress={() => handleSetDefault(item.id)}>
                      <Text style={styles.setDefaultLink}>Set Default</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <Text style={styles.recipientText}>{item.fullName}</Text>
                <Text style={styles.addressText}>
                  {item.line1}{item.line2 ? `, ${item.line2}` : ''}, {item.city}, {item.state} - {item.pincode}
                </Text>
                <Text style={styles.phoneText}>Phone: {item.phone}</Text>
              </View>

              <TouchableOpacity
                onPress={() => handleDeleteAddress(item.id)}
                style={styles.deleteBtn}
              >
                <Trash2 size={16} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))
        )}

        <TouchableOpacity onPress={() => setIsModalOpen(true)} style={styles.addBtn}>
          <Plus size={16} color={colors.forestPrimary} />
          <Text style={styles.addBtnText}>Add New Delivery Address</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Add Address Modal */}
      <Modal visible={isModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Delivery Address</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Tag Selector */}
              <View style={styles.tagRow}>
                {['Home', 'Office', 'Parents'].map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setLabel(t)}
                    style={[styles.tagBtn, label === t && styles.activeTagBtn]}
                  >
                    <Text style={[styles.tagText, label === t && styles.activeTagText]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.formLabel}>Recipient Name</Text>
              <TextInput
                style={styles.textInput}
                value={recipient}
                onChangeText={setRecipient}
                placeholder="Full Name"
              />

              <Text style={styles.formLabel}>Contact Phone</Text>
              <TextInput
                style={styles.textInput}
                value={phone}
                onChangeText={setPhone}
                placeholder="Mobile number"
                keyboardType="phone-pad"
              />

              <Text style={styles.formLabel}>Street Address Line 1</Text>
              <TextInput
                style={styles.textInput}
                value={line1}
                onChangeText={setLine1}
                placeholder="House / Flat, Road, Area"
              />

              <View style={styles.row}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.formLabel}>City</Text>
                  <TextInput style={styles.textInput} value={city} onChangeText={setCity} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.formLabel}>Pincode</Text>
                  <TextInput
                    style={styles.textInput}
                    value={pincode}
                    onChangeText={setPincode}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <TouchableOpacity
                onPress={() => setIsDefault(!isDefault)}
                style={styles.checkboxRow}
              >
                <View style={[styles.checkbox, isDefault && styles.checkboxActive]}>
                  {isDefault && <Check size={12} color="#FFFFFF" />}
                </View>
                <Text style={styles.checkboxLabel}>Set as default delivery address</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleCreateAddress}
                disabled={isSaving}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>
                  {isSaving ? 'Saving Address...' : 'Save Address'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    backgroundColor: colors.surfaceBg,
    flexGrow: 1,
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  refreshLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  loaderContainer: {
    paddingVertical: 30,
    alignItems: 'center',
    gap: 8,
  },
  loaderText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.forestDark,
  },
  emptySub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 240,
  },
  addressCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 12,
    gap: 12,
    alignItems: 'flex-start',
  },
  defaultCard: {
    borderColor: colors.forestPrimary,
    backgroundColor: '#F8FCF9',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  info: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forestDark,
  },
  defaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mintLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  defaultText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  setDefaultLink: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.forestPrimary,
  },
  recipientText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMain,
    marginTop: 2,
  },
  addressText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  phoneText: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 4,
  },
  deleteBtn: {
    padding: 6,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 14,
    gap: 6,
    marginTop: 8,
  },
  addBtnText: {
    color: colors.forestPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.45)',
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  tagRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  tagBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    alignItems: 'center',
  },
  activeTagBtn: {
    backgroundColor: colors.mintLight,
    borderColor: colors.forestPrimary,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  activeTagText: {
    color: colors.forestPrimary,
    fontWeight: '700',
  },
  formLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
    marginBottom: 4,
    marginTop: 8,
  },
  textInput: {
    backgroundColor: colors.mintSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: '#D8EBDD',
    fontSize: 13,
    color: colors.textMain,
  },
  row: {
    flexDirection: 'row',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    marginBottom: 16,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: colors.forestPrimary,
  },
  checkboxLabel: {
    fontSize: 12,
    color: colors.textMain,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: colors.forestPrimary,
    borderRadius: 14,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
