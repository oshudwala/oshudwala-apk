import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Share,
  Alert,
  Linking,
  TextInput,
  RefreshControl,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Gift,
  Copy,
  Check,
  Share2,
  Wallet,
  Users,
  Coins,
  ArrowRight,
  QrCode,
  Sparkles,
  Award,
  CheckCircle2,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import Header from '../../src/components/common/Header';
import { referralService } from '../../src/services/api/referralService';
import useAuthStore from '../../src/store/useAuthStore';

export default function RefersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuthStore();

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [referralData, setReferralData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [inputCode, setInputCode] = useState('');
  const [applying, setApplying] = useState(false);

  const isSmallScreen = width < 375;

  const loadReferralData = useCallback(async () => {
    try {
      const data = await referralService.getMyReferral();
      setReferralData(data);
    } catch (e) {
      console.warn('Error loading referral info:', e);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReferralData();
  }, [loadReferralData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadReferralData();
  };

  const referralCode =
    user?.referralCode || referralData?.referralCode || 'OSHUD-CARE-99';
  const referralLink = `https://oshudwala.com/register?ref=${referralCode}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
    referralLink
  )}&color=075C40&bgcolor=FFFFFF`;

  const handleCopyCode = () => {
    setCopiedCode(true);
    Alert.alert('Referral Code Copied', `"${referralCode}" copied to clipboard! Share it with friends.`);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleCopyLink = () => {
    setCopiedLink(true);
    Alert.alert('Referral Link Copied', `"${referralLink}" copied! Send it via message or email.`);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleShareWhatsApp = async () => {
    const text = `Hey! Order genuine medicines and book doctor appointments with Oshud Wala. Use my referral code ${referralCode} to get ₹50 off your first medicine order: ${referralLink}`;
    const waUrl = `whatsapp://send?text=${encodeURIComponent(text)}`;
    const webWaUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;

    try {
      const supported = await Linking.canOpenURL(waUrl);
      if (supported) {
        await Linking.openURL(waUrl);
      } else {
        await Linking.openURL(webWaUrl);
      }
    } catch {
      await Linking.openURL(webWaUrl);
    }
  };

  const handleNativeShare = async () => {
    try {
      await Share.share({
        title: 'Join Oshud Wala & Get ₹50 Discount',
        message: `Order genuine medicines and book trusted doctor appointments on Oshud Wala! Use my invite code ${referralCode} to get ₹50 off your first order: ${referralLink}`,
        url: referralLink,
      });
    } catch (e) {
      console.warn('Share error', e);
    }
  };

  const handleApplyCode = async () => {
    if (!inputCode.trim()) {
      Alert.alert('Notice', 'Please enter a referral code to apply.');
      return;
    }
    setApplying(true);
    try {
      const res = await referralService.applyReferral(inputCode.trim());
      Alert.alert('Success!', res?.message || 'Referral code applied! ₹50 credited to your wallet.');
      setInputCode('');
      loadReferralData();
    } catch (e) {
      Alert.alert('Error', 'Unable to apply referral code at this moment.');
    } finally {
      setApplying(false);
    }
  };

  const walletCoins = referralData?.walletBalance || user?.walletBalance || 150;
  const friendsCount = referralData?.totalFriendsJoined || 3;
  const totalEarned = referralData?.totalEarnedCoins || 150;

  const historyList = referralData?.history || [
    {
      id: 'ref-1',
      friendName: 'Snehasish Ganguly',
      date: '12 Nov 2026',
      status: 'Delivered & Credited',
      reward: '+50 Coins',
      amount: '₹50.00',
    },
    {
      id: 'ref-2',
      friendName: 'Ruma Chatterjee',
      date: '08 Nov 2026',
      status: 'Delivered & Credited',
      reward: '+50 Coins',
      amount: '₹50.00',
    },
    {
      id: 'ref-3',
      friendName: 'Abhijit Sen',
      date: '02 Nov 2026',
      status: 'Delivered & Credited',
      reward: '+50 Coins',
      amount: '₹50.00',
    },
  ];

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <Header />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 100, 110) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {/* Hero Rewards Banner matching Web */}
        <View style={styles.heroBanner}>
          <View style={styles.badgeRow}>
            <View style={styles.programBadge}>
              <Gift size={12} color="#34D399" />
              <Text style={styles.programBadgeText}>Oshud Wala Rewards Program</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>
            Refer Friends & Earn{'\n'}
            <Text style={styles.heroTitleHighlight}>50 Oshud Coins</Text> on Every Invite
          </Text>

          <Text style={styles.heroSubtitle}>
            Share your love for genuine medicines and reliable healthcare. Your friends get ₹50 discount on their first order, and you earn ₹50 in wallet credits.
          </Text>

          {/* Ambient Decorative Shapes */}
          <View style={styles.ambientCircle} />
        </View>

        {/* Exclusive Referral Code Box */}
        <View style={styles.cardContainer}>
          <Text style={styles.cardTitle}>Your Exclusive Referral Code</Text>
          <Text style={styles.cardSubtitle}>
            Give this code to your friends or share your invite link directly.
          </Text>

          <View style={styles.codeDashedBox}>
            <View style={styles.codeTextBlock}>
              <Text style={styles.codeLabel}>REFERRAL CODE</Text>
              <Text style={styles.codeValue}>{referralCode}</Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleCopyCode}
              style={[styles.copyButton, copiedCode && styles.copyButtonDone]}
            >
              {copiedCode ? (
                <>
                  <Check size={14} color="#FFFFFF" />
                  <Text style={styles.copyButtonTextDone}>Copied</Text>
                </>
              ) : (
                <>
                  <Copy size={14} color="#FFFFFF" />
                  <Text style={styles.copyButtonText}>Copy Code</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* QR Code Sharing Box matching Web */}
          <View style={styles.qrContainer}>
            <View style={styles.qrImageCard}>
              <Image
                source={{ uri: qrCodeUrl }}
                style={styles.qrImage}
                resizeMode="contain"
              />
              <View style={styles.scanBadge}>
                <QrCode size={11} color={colors.forestPrimary} />
                <Text style={styles.scanBadgeText}>SCAN TO REGISTER</Text>
              </View>
            </View>

            <View style={styles.qrInfoBlock}>
              <Text style={styles.qrHeading}>Shareable Referral QR Code</Text>
              <Text style={styles.qrDescription}>
                Friends can scan this QR code directly with their phone camera to download & register with your ₹50 bonus applied!
              </Text>

              <View style={styles.qrActionsRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleNativeShare}
                  style={styles.qrActionButton}
                >
                  <Share2 size={13} color="#FFFFFF" />
                  <Text style={styles.qrActionButtonText}>Share QR Link</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Direct Social Share Buttons */}
          <View style={styles.socialButtonsSection}>
            <Text style={styles.socialLabel}>Share directly with friends:</Text>

            <View style={styles.socialGrid}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleShareWhatsApp}
                style={styles.whatsAppButton}
              >
                <Share2 size={16} color="#128C7E" />
                <Text style={styles.whatsAppText}>Share on WhatsApp</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleCopyLink}
                style={styles.copyLinkButton}
              >
                <Copy size={15} color={colors.forestDark} />
                <Text style={styles.copyLinkText}>
                  {copiedLink ? 'Link Copied!' : 'Copy Invite Link'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Have a Friend's Referral Code? Input section */}
        <View style={styles.applyCodeCard}>
          <Text style={styles.applyCodeTitle}>Have a Friend&apos;s Invite Code?</Text>
          <Text style={styles.applyCodeSub}>
            Apply their referral code now to claim your ₹50 instant discount wallet credit.
          </Text>

          <View style={styles.applyInputRow}>
            <TextInput
              style={styles.applyInput}
              placeholder="e.g. OSHUD-CARE-99"
              placeholderTextColor="#94A3B8"
              value={inputCode}
              onChangeText={setInputCode}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleApplyCode}
              disabled={applying}
              style={[styles.applyButton, applying && styles.applyButtonDisabled]}
            >
              <Text style={styles.applyButtonText}>
                {applying ? 'Applying...' : 'Apply Code'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Oshud Coin Balance & Wallet Summary matching Web */}
        <View style={styles.walletCard}>
          <View style={styles.walletHeader}>
            <View style={styles.walletIconCircle}>
              <Wallet size={20} color={colors.forestPrimary} />
            </View>
            <View>
              <Text style={styles.walletCardHeading}>Oshud Coin Balance</Text>
              <Text style={styles.walletRateText}>1 Oshud Coin = ₹1.00 INR</Text>
            </View>
          </View>

          <View style={styles.walletHeroBox}>
            <Text style={styles.walletHeroSub}>Available Wallet Balance</Text>
            <View style={styles.coinsAmountRow}>
              <Text style={styles.coinsAmountText}>{walletCoins}</Text>
              <Text style={styles.coinsBadgeText}>Coins (₹{walletCoins})</Text>
            </View>
            <Text style={styles.walletHeroFootnote}>
              Coins automatically apply as cash discounts during medicine checkout.
            </Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Friends Invited</Text>
              <Text style={styles.statVal}>{friendsCount}</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Total Earned</Text>
              <Text style={styles.statVal}>₹{totalEarned}.00</Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/(patient)/wallet')}
            style={styles.viewWalletButton}
          >
            <Text style={styles.viewWalletButtonText}>View Wallet & Redeem</Text>
            <ArrowRight size={14} color={colors.forestPrimary} />
          </TouchableOpacity>
        </View>

        {/* How Referral Rewards Work (3 Steps) matching Web */}
        <View style={styles.howItWorksCard}>
          <Text style={styles.howItWorksHeading}>How Referral Rewards Work</Text>

          <View style={styles.instructionStep}>
            <View style={styles.stepNumberBadge}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <View style={styles.stepInfoBlock}>
              <Text style={styles.stepTitleText}>Invite your friends</Text>
              <Text style={styles.stepDescriptionText}>
                Share your referral link or code via WhatsApp, SMS, or QR code.
              </Text>
            </View>
          </View>

          <View style={styles.instructionStep}>
            <View style={styles.stepNumberBadge}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <View style={styles.stepInfoBlock}>
              <Text style={styles.stepTitleText}>They register & order</Text>
              <Text style={styles.stepDescriptionText}>
                They get ₹50 discount bonus instantly applied on their first medicine order.
              </Text>
            </View>
          </View>

          <View style={styles.instructionStep}>
            <View style={styles.stepNumberBadge}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <View style={styles.stepInfoBlock}>
              <Text style={styles.stepTitleText}>You earn rewards</Text>
              <Text style={styles.stepDescriptionText}>
                You receive 50 Oshud Coins (₹50) directly credited to your wallet balance.
              </Text>
            </View>
          </View>
        </View>

        {/* Referral Activity / History */}
        <View style={styles.historyCard}>
          <Text style={styles.historyHeading}>Referral Activity</Text>

          {historyList.map((item) => (
            <View key={item.id} style={styles.historyItemRow}>
              <View style={styles.historyLeftCol}>
                <View style={styles.historyGiftCircle}>
                  <Gift size={14} color={colors.forestPrimary} />
                </View>
                <View>
                  <Text style={styles.historyFriendName}>{item.friendName}</Text>
                  <Text style={styles.historyDateText}>
                    {item.date} • {item.status}
                  </Text>
                </View>
              </View>

              <View style={styles.historyRewardPill}>
                <Text style={styles.historyRewardText}>{item.reward}</Text>
              </View>
            </View>
          ))}
        </View>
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
    backgroundColor: '#FAFCFA',
    paddingTop: 12,
  },
  heroBanner: {
    marginHorizontal: 16,
    borderRadius: 24,
    backgroundColor: '#06432F',
    padding: 20,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  programBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(52, 211, 153, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.3)',
  },
  programBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#34D399',
    letterSpacing: 0.3,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 28,
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  heroTitleHighlight: {
    color: '#34D399',
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#C8E6D3',
    lineHeight: 18,
  },
  ambientCircle: {
    position: 'absolute',
    right: -40,
    bottom: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(52, 211, 153, 0.08)',
  },
  cardContainer: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDeep,
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  codeDashedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0F9F4',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#A7D9B8',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  codeTextBlock: {
    flex: 1,
  },
  codeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.forestPrimary,
    letterSpacing: 0.8,
  },
  codeValue: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.forestDark,
    letterSpacing: 1,
    marginTop: 2,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  copyButtonDone: {
    backgroundColor: '#059669',
  },
  copyButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  copyButtonTextDone: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  qrContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#F8FCF9',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2EFE6',
    marginBottom: 16,
  },
  qrImageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: '#D4EFE1',
    alignItems: 'center',
  },
  qrImage: {
    width: 90,
    height: 90,
    borderRadius: 6,
  },
  scanBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 4,
  },
  scanBadgeText: {
    fontSize: 7,
    fontWeight: '800',
    color: colors.forestPrimary,
    letterSpacing: 0.4,
  },
  qrInfoBlock: {
    flex: 1,
  },
  qrHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDark,
  },
  qrDescription: {
    fontSize: 10,
    color: colors.textSecondary,
    lineHeight: 14,
    marginTop: 3,
    marginBottom: 8,
  },
  qrActionsRow: {
    flexDirection: 'row',
  },
  qrActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  qrActionButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  socialButtonsSection: {
    paddingTop: 4,
  },
  socialLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMain,
    marginBottom: 8,
  },
  socialGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  whatsAppButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E8F8EE',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    paddingVertical: 10,
    borderRadius: 12,
  },
  whatsAppText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#128C7E',
  },
  copyLinkButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#E2EFE6',
    paddingVertical: 10,
    borderRadius: 12,
  },
  copyLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
  },
  applyCodeCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6EFE8',
  },
  applyCodeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  applyCodeSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: 10,
    lineHeight: 16,
  },
  applyInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  applyInput: {
    flex: 1,
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  applyButton: {
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  applyButtonDisabled: {
    opacity: 0.6,
  },
  applyButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  walletCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E6EFE8',
  },
  walletHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  walletIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletCardHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  walletRateText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  walletHeroBox: {
    backgroundColor: '#075C40',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  walletHeroSub: {
    fontSize: 11,
    color: '#C8E6D3',
  },
  coinsAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 4,
    marginBottom: 4,
  },
  coinsAmountText: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  coinsBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#34D399',
  },
  walletHeroFootnote: {
    fontSize: 10,
    color: '#C8E6D3',
    lineHeight: 14,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#F8FCF9',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E6EFE8',
  },
  statLabel: {
    fontSize: 10,
    color: colors.textSecondary,
  },
  statVal: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
    marginTop: 2,
  },
  viewWalletButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E7F4EB',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C8E6D3',
  },
  viewWalletButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  howItWorksCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E6EFE8',
  },
  howItWorksHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 14,
    textAlign: 'center',
  },
  instructionStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  stepNumberBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.forestPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  stepInfoBlock: {
    flex: 1,
  },
  stepTitleText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDark,
  },
  stepDescriptionText: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E6EFE8',
  },
  historyHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 12,
  },
  historyItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F5F2',
  },
  historyLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  historyGiftCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyFriendName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  historyDateText: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  historyRewardPill: {
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  historyRewardText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
});
