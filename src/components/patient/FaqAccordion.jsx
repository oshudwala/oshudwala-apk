import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { Plus, Minus, ArrowRight } from 'lucide-react-native';
import colors from '../../theme/colors';
import { FAQS } from '../../constants/faq';
import useLanguageStore from '../../store/useLanguageStore';

export const FaqAccordion = ({ faqs = FAQS, limit = 5 }) => {
  const { width } = useWindowDimensions();
  const { t, isBengali } = useLanguageStore();
  const [expandedId, setExpandedId] = useState('faq-1');
  const [showAll, setShowAll] = useState(false);

  const isTablet = width >= 640;
  const padX = isTablet ? 20 : 12;
  const bn = typeof isBengali === 'function' ? isBengali() : Boolean(isBengali);
  const displayedFaqs = showAll ? faqs : faqs.slice(0, limit);

  return (
    <View style={[styles.container, { paddingHorizontal: padX }]}>
      {/* Header matching Web FaqSection */}
      <View style={styles.headerBlock}>
        <Text style={[styles.heading, isTablet && { fontSize: 24 }]}>
          {t('faqs_title', 'Frequently Asked Questions')}
        </Text>
        <Text style={styles.sub}>
          {t(
            'faqs_subtitle',
            'Find answers to common queries regarding medicine ordering, prescription reviews, and doctor appointments.'
          )}
        </Text>

        {faqs.length > limit && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setShowAll((p) => !p)}
            style={styles.ctaBtn}
          >
            <Text style={styles.ctaBtnTxt}>
              {showAll
                ? t('show_less', 'Show Fewer FAQs')
                : t('view_all_questions', 'View All FAQs')}
            </Text>
            <ArrowRight size={13} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Accordion List */}
      <View style={styles.list}>
        {displayedFaqs.map((faq) => {
          const isOpen = expandedId === faq.id;
          return (
            <View key={faq.id} style={styles.faqCard}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setExpandedId(isOpen ? null : faq.id)}
                style={styles.questionRow}
              >
                <Text style={styles.questionTxt}>
                  {bn && faq.questionBn ? faq.questionBn : faq.question}
                </Text>
                <View style={styles.plusCircle}>
                  {isOpen ? (
                    <Minus size={15} color={colors.forestPrimary} strokeWidth={2.5} />
                  ) : (
                    <Plus size={15} color={colors.forestPrimary} strokeWidth={2.5} />
                  )}
                </View>
              </TouchableOpacity>

              {isOpen && (
                <View style={styles.answerWrap}>
                  <Text style={styles.answerTxt}>
                    {bn && faq.answerBn ? faq.answerBn : faq.answer}
                  </Text>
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
  },
  headerBlock: {
    marginBottom: 14,
    gap: 6,
  },
  heading: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.forestDark,
    letterSpacing: -0.3,
  },
  sub: {
    fontSize: 12.5,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    marginTop: 4,
  },
  ctaBtnTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  list: {
    gap: 10,
  },
  faqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    overflow: 'hidden',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  questionTxt: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDark,
    lineHeight: 18,
  },
  plusCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EAF6ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  answerWrap: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: '#EFF6F1',
  },
  answerTxt: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
    paddingTop: 10,
  },
});

export default FaqAccordion;
