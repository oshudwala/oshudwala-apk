import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ChevronDown, ChevronUp, ArrowRight } from 'lucide-react-native';
import colors from '../../theme/colors';
import { FAQS } from '../../constants/faq';

export const FaqAccordion = ({ faqs = FAQS, limit = 4, showViewAll = true }) => {
  const [expandedId, setExpandedId] = useState('faq-1');
  const [showAll, setShowAll] = useState(false);

  const displayedFaqs = showAll ? faqs : faqs.slice(0, limit);

  const toggleItem = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Frequently Asked Questions</Text>
        {showViewAll && faqs.length > limit && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setShowAll(!showAll)}
            style={styles.viewAllBtn}
          >
            <Text style={styles.viewAllText}>{showAll ? 'Show Less' : 'View All'}</Text>
            <ArrowRight size={13} color={colors.forestPrimary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Accordion Items */}
      <View style={styles.accordionContainer}>
        {displayedFaqs.map((faq) => {
          const isOpen = expandedId === faq.id;
          return (
            <View key={faq.id} style={styles.faqCard}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => toggleItem(faq.id)}
                style={styles.questionRow}
              >
                <Text style={styles.questionText}>{faq.question}</Text>
                {isOpen ? (
                  <ChevronUp size={18} color={colors.forestPrimary} />
                ) : (
                  <ChevronDown size={18} color={colors.textSecondary} />
                )}
              </TouchableOpacity>

              {isOpen && (
                <View style={styles.answerContainer}>
                  <Text style={styles.answerText}>{faq.answer}</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 14,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  heading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDeep,
    letterSpacing: -0.3,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  accordionContainer: {
    gap: 8,
  },
  faqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  questionText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
    flex: 1,
    paddingRight: 10,
  },
  answerContainer: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.mintSoft,
  },
  answerText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
    paddingTop: 8,
  },
});

export default FaqAccordion;
