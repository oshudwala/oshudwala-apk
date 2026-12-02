import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { MapPin, Check, X, Search } from 'lucide-react-native';
import colors from '../../theme/colors';
import useLocationStore from '../../store/useLocationStore';

export const LocationModal = () => {
  const {
    isSelectorVisible,
    closeSelector,
    currentLocation,
    availableLocations,
    setLocation,
    fetchLocations,
    isLoading,
  } = useLocationStore();

  const [search, setSearch] = useState('');
  const debounceTimer = useRef(null);

  const handleSearchChange = (text) => {
    setSearch(text);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      fetchLocations(text);
    }, 350);
  };

  const safeLocations = Array.isArray(availableLocations) ? availableLocations : [];
  const filtered = safeLocations.filter((loc) =>
    (loc?.label && loc.label.toLowerCase().includes(search.toLowerCase())) ||
    (loc?.area && loc.area.toLowerCase().includes(search.toLowerCase())) ||
    (loc?.city && loc.city.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <Modal
      visible={isSelectorVisible}
      transparent
      animationType="fade"
      onRequestClose={closeSelector}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <MapPin size={20} color={colors.forestPrimary} />
              <Text style={styles.title}>Select Delivery Location</Text>
            </View>
            <TouchableOpacity onPress={closeSelector} style={styles.closeBtn}>
              <X size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <Text style={styles.subtitle}>
            Medicines and doctor chambers are matched based on your active operational area.
          </Text>

          {/* Search Box */}
          <View style={styles.searchBox}>
            <Search size={16} color={colors.forestPrimary} style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search city or neighborhood..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={handleSearchChange}
            />
            {isLoading && <ActivityIndicator size="small" color={colors.forestPrimary} />}
          </View>

          {/* Location List */}
          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {filtered.map((loc) => {
              const isSelected =
                (currentLocation?.area && loc?.area && currentLocation.area === loc.area) ||
                (currentLocation?.address && loc?.label && currentLocation.address === loc.label);
              return (
                <TouchableOpacity
                  key={loc.id}
                  activeOpacity={0.7}
                  onPress={() => setLocation(loc)}
                  style={[styles.locationItem, isSelected && styles.locationItemSelected]}
                >
                  <View style={styles.locItemLeft}>
                    <MapPin
                      size={16}
                      color={isSelected ? colors.forestPrimary : colors.textSecondary}
                    />
                    <View>
                      <Text
                        style={[styles.locItemText, isSelected && styles.locItemTextSelected]}
                      >
                        {loc.label}
                      </Text>
                      {loc.pincode && (
                        <Text style={styles.locItemPin}>PIN: {loc.pincode}</Text>
                      )}
                    </View>
                  </View>
                  {isSelected && <Check size={18} color={colors.forestPrimary} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
    maxHeight: '75%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  closeBtn: {
    padding: 4,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 12,
    lineHeight: 16,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mintSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#D8EBDD',
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textMain,
  },
  list: {
    maxHeight: 300,
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E6EFE8',
  },
  locationItemSelected: {
    backgroundColor: colors.mintLight,
    borderColor: '#B8DECA',
  },
  locItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  locItemText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textMain,
  },
  locItemTextSelected: {
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  locItemPin: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
});

export default LocationModal;
