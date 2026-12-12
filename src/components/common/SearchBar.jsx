import React, { useState } from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { Search, X, SlidersHorizontal } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';

export const SearchBar = ({
  placeholder = 'Search medicines, doctors, pharmacies...',
  value,
  onChangeText,
  onSubmit,
  onFilterPress,
  showFilter = false,
  autoNavigate = false,
}) => {
  const router = useRouter();
  const [internalText, setInternalText] = useState(value || '');

  const text = value !== undefined ? value : internalText;

  const handleChange = (t) => {
    if (onChangeText) {
      onChangeText(t);
    } else {
      setInternalText(t);
    }
  };

  const handleClear = () => {
    handleChange('');
  };

  const handlePressOrSubmit = () => {
    if (autoNavigate) {
      router.push('/(patient)/shop');
      return;
    }
    if (onSubmit) {
      onSubmit(text);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        activeOpacity={autoNavigate ? 0.8 : 1}
        onPress={autoNavigate ? handlePressOrSubmit : undefined}
        style={styles.searchBox}
      >
        <Search size={18} color={colors.forestPrimary} style={styles.searchIcon} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={handleChange}
          onSubmitEditing={handlePressOrSubmit}
          returnKeyType="search"
          editable={!autoNavigate}
        />
        {text.length > 0 && !autoNavigate && (
          <TouchableOpacity onPress={handleClear} style={styles.clearButton}>
            <X size={15} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </TouchableOpacity>

      {showFilter && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onFilterPress}
          style={styles.filterButton}
        >
          <SlidersHorizontal size={18} color={colors.forestPrimary} />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 14,
    height: 44,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.textMain,
    height: '100%',
  },
  clearButton: {
    padding: 4,
  },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
});

export default SearchBar;
