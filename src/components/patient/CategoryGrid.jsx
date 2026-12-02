import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import {
  Pill,
  Sparkles,
  HeartHandshake,
  ShieldCheck,
  Activity,
  Wind,
  Baby,
  Thermometer,
  Cross,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import { CATEGORIES } from '../../constants/categories';

const ICON_MAP = {
  Pill,
  Sparkles,
  HeartHandshake,
  ShieldCheck,
  Activity,
  Wind,
  Baby,
  Thermometer,
  Cross,
};

export const CategoryGrid = ({ categories = CATEGORIES, horizontal = true }) => {
  const router = useRouter();

  const handleCategoryPress = (category) => {
    router.push({
      pathname: '/(patient)/shop',
      params: { categoryId: category.id || category.slug },
    });
  };

  const renderItem = (category) => {
    const Icon = ICON_MAP[category.iconName] || Pill;

    return (
      <TouchableOpacity
        key={category.id || category.slug}
        activeOpacity={0.75}
        onPress={() => handleCategoryPress(category)}
        style={styles.categoryItem}
      >
        <View style={styles.iconCircle}>
          {category.image && typeof category.image === 'string' && category.image.startsWith('http') ? (
            <Image source={{ uri: category.image }} style={styles.catImg} resizeMode="cover" />
          ) : (
            <Icon size={22} color={colors.forestPrimary} />
          )}
        </View>
        <Text style={styles.categoryName} numberOfLines={2}>
          {category.name}
        </Text>
      </TouchableOpacity>
    );
  };

  const list = Array.isArray(categories) && categories.length > 0 ? categories : CATEGORIES;

  if (horizontal) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalContainer}
      >
        {list.map(renderItem)}
      </ScrollView>
    );
  }

  return <View style={styles.gridContainer}>{list.map(renderItem)}</View>;
};

const styles = StyleSheet.create({
  horizontalContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    gap: 12,
  },
  categoryItem: {
    width: 82,
    alignItems: 'center',
    marginRight: 4,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#EBF6EE',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#D4EBDC',
    marginBottom: 7,
    overflow: 'hidden',
  },
  catImg: {
    width: '100%',
    height: '100%',
  },
  categoryName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
    textAlign: 'center',
    lineHeight: 14,
  },
});

export default CategoryGrid;
