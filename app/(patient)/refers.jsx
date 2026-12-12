import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Share,
  Alert,
  Linking,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import Svg, { Circle, Rect, Path, G } from 'react-native-svg';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Copy,
  Check,
  Share2,
  Wallet,
  Users,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Tag,
  MessageCircle,
  QrCode,
  ArrowRight,
  AlertCircle,
  Download,
  Award,
  Crown,
  ShieldCheck,
  ShoppingBag,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react-native';
import { Header } from '../../src/components/common/Header';
import colors from '../../src/theme/colors';
import APP_CONFIG from '../../src/constants/config';
import { referralService } from '../../src/services/api/referralService';
import useAuthStore from '../../src/store/useAuthStore';

const WEB_APP_URL = (APP_CONFIG.WEB_BASE_URL || 'https://www.oshudwala.in').replace(/\/+$/, '');

/**
 * Crisp metallic Oshud Coin medallion vector emblem
 */
const OshudCoinIcon = ({ size = 24 }) => (
  <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
    {/* Outer gold rim */}
    <Circle cx="18" cy="18" r="17" fill="#D97706" />
    {/* Main bright gold face */}
    <Circle cx="18" cy="18" r="14.5" fill="#FBBF24" />
    {/* Inner bevel ring */}
    <Circle cx="18" cy="18" r="11.5" stroke="#FEF3C7" strokeWidth="1.5" fill="#F59E0B" />
    {/* Top specular shine */}
    <Path
      d="M9 12.5C11.5 8.8 16.5 7.5 21 8.8"
      stroke="#FEF9C3"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {/* Medical / Wealth Star Emblem inside coin */}
    <Rect x="16.2" y="11" width="3.6" height="14" rx="1.4" fill="#FFFBEB" />
    <Rect x="11" y="16.2" width="14" height="3.6" rx="1.4" fill="#FFFBEB" />
  </Svg>
);

/**
 * Floating layered coins & sparkles decorative hero SVG artwork
 */
const HeroCoinArtwork = () => (
  <Svg width={120} height={110} viewBox="0 0 120 110" fill="none">
    {/* Sparkle Stars */}
    <Path
      d="M22 18L24.5 23.5L30 26L24.5 28.5L22 34L19.5 28.5L14 26L19.5 23.5L22 18Z"
      fill="#FDE68A"
      opacity={0.9}
    />
    <Path
      d="M102 10L103.5 14L107.5 15.5L103.5 17L102 21L100.5 17L96.5 15.5L100.5 14L102 10Z"
      fill="#6EE7B7"
      opacity={0.85}
    />
    <Circle cx="12" cy="60" r="3" fill="#6EE7B7" opacity={0.45} />

    {/* Back Top Coin */}
    <G transform="translate(52, 8) rotate(-10)">
      <Circle cx="20" cy="20" r="18" fill="#B45309" />
      <Circle cx="20" cy="18" r="16" fill="#FBBF24" />
      <Circle cx="20" cy="18" r="12" stroke="#FEF3C7" strokeWidth="1.4" fill="#F59E0B" />
      <Rect x="18.3" y="12" width="3.4" height="12" rx="1.2" fill="#FFFBEB" />
      <Rect x="14" y="16.3" width="12" height="3.4" rx="1.2" fill="#FFFBEB" />
    </G>

    {/* Left Mid Coin */}
    <G transform="translate(18, 42) rotate(12)">
      <Circle cx="22" cy="22" r="20" fill="#B45309" />
      <Circle cx="22" cy="20" r="18" fill="#FCD34D" />
      <Circle cx="22" cy="20" r="13.5" stroke="#FEF9C3" strokeWidth="1.5" fill="#F59E0B" />
      <Rect x="20" y="13" width="4" height="14" rx="1.4" fill="#FFFBEB" />
      <Rect x="15" y="18" width="14" height="4" rx="1.4" fill="#FFFBEB" />
    </G>

    {/* Front Large Hero Coin */}
    <G transform="translate(54, 44)">
      <Circle cx="28" cy="30" r="25" fill="#92400E" opacity={0.55} />
      <Circle cx="26" cy="26" r="24" fill="#D97706" />
      <Circle cx="26" cy="24" r="22" fill="#FBBF24" />
      <Circle cx="26" cy="24" r="17" stroke="#FEF3C7" strokeWidth="2" fill="#F59E0B" />
      <Path
        d="M14 16C18 11 25 9.5 31 11.5"
        stroke="#FEF9C3"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <Rect x="23.5" y="14.5" width="5" height="19" rx="1.8" fill="#FFFBEB" />
      <Rect x="16.5" y="21.5" width="19" height="5" rx="1.8" fill="#FFFBEB" />
    </G>
  </Svg>
);

export default function RefersScreen() {
  const router = useRouter();
  const { user, isAuthenticated, patchUser } = useAuthStore();

  const [data, setData] = useState({
    referralCode: user?.referralCode || '',
    balance: Number(user?.coinAccount?.balance ?? 0),
    rupeeValue: Number(user?.coinAccount?.balance ?? 0) / 100,
    referrals: [],
    appliedReferral: null,
    entries: [],
    totalInvited: 0,
    totalEarnedCoins: 0,
    totalEarnedRupees: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [inputCode, setInputCode] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const hasLoadedOnceRef = useRef(false);

  const loadReferralData = useCallback(
    async (silent = false) => {
      if (!isAuthenticated) {
        setLoading(false);
        setRefreshing(false);
        setFetchError('');
        return;
      }
      try {
        if (!silent) setLoading(true);
        setFetchError('');
        const res = await referralService.getMyReferral();
        if (res && typeof res === 'object') {
          const list = Array.isArray(res.referrals) ? res.referrals : [];
          const entries = Array.isArray(res.entries) ? res.entries : [];
          const balance = Number(res.balance ?? 0);
          const totalEarnedCoins = Number(
            res.totalEarnedCoins ??
              entries.filter((e) => Number(e.amount) > 0).reduce((s, e) => s + Number(e.amount), 0)
          );
          const backendCode = String(res.referralCode || '').trim();

          setData({
            referralCode: backendCode,
            balance,
            rupeeValue: Number(res.rupeeValue ?? balance / 100),
            referrals: list,
            appliedReferral: res.appliedReferral || null,
            entries,
            totalInvited: Number(res.totalInvited ?? list.length),
            totalEarnedCoins,
            totalEarnedRupees: Number(res.totalEarnedRupees ?? totalEarnedCoins / 100),
          });

          if (backendCode && backendCode !== user?.referralCode && typeof patchUser === 'function') {
            patchUser({
              referralCode: backendCode,
              coinAccount: res.coinAccount || { balance },
            }).catch(() => {});
          }
        }
      } catch (err) {
        const msg =
          err?.data?.message ||
          err?.message ||
          'Unable to sync referral code from server right now.';
        setFetchError(msg);
      } finally {
        hasLoadedOnceRef.current = true;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated, user?.referralCode, patchUser]
  );

  useFocusEffect(
    useCallback(() => {
      loadReferralData(hasLoadedOnceRef.current);
    }, [loadReferralData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadReferralData(true);
  };

  // Strictly backend-persisted referral code (no client-side random fallback)
  const referralCode = String(data.referralCode || user?.referralCode || '').trim();
  const referralShareLink = referralCode
    ? `${WEB_APP_URL}/register?ref=${encodeURIComponent(referralCode)}`
    : WEB_APP_URL;
  const qrCodeUrl = referralCode
    ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
        referralShareLink
      )}&color=075C40&bgcolor=FFFFFF`
    : null;

  const handleCopyCode = async () => {
    if (!referralCode) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(referralCode);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2500);
        return;
      } catch {}
    }
    try {
      await Share.share({ message: referralCode });
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {}
  };

  const handleCopyLink = async () => {
    if (!referralCode) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(referralShareLink);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
        return;
      } catch {}
    }
    try {
      await Share.share({
        message: `Join Oshud Wala and unlock 2,000 Oshud Coins (₹20) on your first order above ₹499! Use referral code ${referralCode}: ${referralShareLink}`,
        title: 'Oshud Wala Referral Invite',
      });
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {}
  };

  const handleDownloadQr = async () => {
    if (!qrCodeUrl) return;
    try {
      await Linking.openURL(qrCodeUrl);
    } catch {
      Alert.alert('QR Preview', 'Unable to open QR image link.');
    }
  };

  const handleShareWhatsApp = () => {
    if (!referralCode) return;
    const text = `Hey! Order genuine medicines and healthcare products on Oshud Wala. Use my referral code ${referralCode} to get 2,000 Oshud Coins (₹20) when you place your first order above ₹499!\n\nRegister here: ${referralShareLink}`;
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => {
      Alert.alert('WhatsApp Unavailable', 'Unable to open WhatsApp on this device.');
    });
  };

  const handleShareInvite = async () => {
    if (!referralCode) return;
    try {
      await Share.share({
        title: 'Join Oshud Wala & Get 2,000 Oshud Coins',
        message: `Use my referral code ${referralCode} to get 2,000 Oshud Coins (₹20) when you place your first order above ₹499!\n${referralShareLink}`,
      });
    } catch {}
  };

  const handleApplyReferral = async () => {
    const clean = inputCode.trim().toUpperCase();
    if (!clean) {
      Alert.alert('Enter Code', 'Please enter a valid referral code.');
      return;
    }
    if (referralCode && clean === referralCode.toUpperCase()) {
      Alert.alert('Not Allowed', 'You cannot apply your own referral code.');
      return;
    }

    setIsApplying(true);
    try {
      await referralService.applyReferral(clean);
      setInputCode('');
      await loadReferralData(true);
      Alert.alert(
        'Referral Code Applied!',
        'You will receive 2,000 Oshud Coins (₹20) once you place a qualifying order above ₹499.'
      );
    } catch (err) {
      Alert.alert(
        'Unable to Apply',
        err?.data?.message || err?.message || 'Invalid referral code or already applied.'
      );
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <View style={styles.root}>
      <Header />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollPad}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {!isAuthenticated ? (
          <View style={styles.guestHeroCard}>
            <View style={styles.heroAmbientTop} />
            <View style={styles.heroAmbientBottom} />
            <HeroCoinArtwork />
            <View style={styles.guestProgramBadge}>
              <Crown size={12} color="#FDE68A" />
              <Text style={styles.guestProgramBadgeText}>OSHUD COIN REWARDS</Text>
            </View>
            <Text style={styles.guestTitle}>Earn 5,000 Oshud Coins per Invite</Text>
            <Text style={styles.guestSub}>
              Sign in with your patient account to unlock your permanent referral code, QR VIP pass, and instant coin wallet discounts.
            </Text>
            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.guestCtaBtn}
              onPress={() => router.push('/(auth)/login')}
            >
              <Text style={styles.guestCtaText}>Sign In to Unlock Rewards</Text>
              <ArrowRight size={16} color={colors.forestDark} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.stack}>
            {/* ============================================================ */}
            {/* 1. RICH FOREST & GOLD HERO REWARDS BANNER                    */}
            {/* ============================================================ */}
            <View style={styles.topHeroBanner}>
              <View style={styles.heroAmbientTop} />
              <View style={styles.heroAmbientBottom} />

              {/* Top Badge Row */}
              <View style={styles.heroTopRow}>
                <View style={styles.programPill}>
                  <Crown size={13} color="#FDE68A" />
                  <Text style={styles.programPillText}>OSHUD REWARDS CLUB</Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.75}
                  style={styles.heroRefreshBtn}
                  onPress={onRefresh}
                  disabled={refreshing}
                >
                  <RefreshCw size={15} color="#A7F3D0" />
                </TouchableOpacity>
              </View>

              {/* Hero Copy + Floating Coin Illustration */}
              <View style={styles.heroContentSplit}>
                <View style={styles.heroLeftCopy}>
                  <Text style={styles.heroMainTitle}>
                    Refer & Earn{'\n'}
                    <Text style={styles.heroGoldText}>5,000 Coins</Text>
                  </Text>
                  <Text style={styles.heroSubCopy}>
                    Turn every friend invite into{' '}
                    <Text style={styles.heroWhiteBold}>₹50 cash value</Text> on authentic medicines.
                  </Text>
                </View>

                <View style={styles.heroRightArtwork}>
                  <HeroCoinArtwork />
                </View>
              </View>

              {/* Split Reward Highlights (You Earn vs Friend Gets) */}
              <View style={styles.splitRewardGrid}>
                <View style={styles.rewardGlassBox}>
                  <View style={styles.rewardGlassTop}>
                    <OshudCoinIcon size={24} />
                    <View>
                      <Text style={styles.rewardGlassLabel}>YOU EARN</Text>
                      <Text style={styles.rewardGlassCoins}>5,000 Coins</Text>
                    </View>
                  </View>
                  <Text style={styles.rewardGlassWorth}>Worth ₹50.00 INR</Text>
                </View>

                <View style={[styles.rewardGlassBox, styles.rewardGlassMint]}>
                  <View style={styles.rewardGlassTop}>
                    <OshudCoinIcon size={24} />
                    <View>
                      <Text style={styles.rewardGlassLabelMint}>FRIEND GETS</Text>
                      <Text style={styles.rewardGlassCoins}>2,000 Coins</Text>
                    </View>
                  </View>
                  <Text style={styles.rewardGlassWorthMint}>Worth ₹20.00 Welcome</Text>
                </View>
              </View>

              {/* Rate & Rules Strip */}
              <View style={styles.heroChipsWrap}>
                <View style={styles.heroChip}>
                  <Sparkles size={11} color="#FCD34D" />
                  <Text style={styles.heroChipText}>100 Coins = ₹1.00</Text>
                </View>
                <View style={styles.heroChip}>
                  <ShoppingBag size={11} color="#6EE7B7" />
                  <Text style={styles.heroChipText}>Min Order &gt; ₹499</Text>
                </View>
                <View style={styles.heroChip}>
                  <Award size={11} color="#6EE7B7" />
                  <Text style={styles.heroChipText}>Shop &gt; ₹299 = +500 Bonus</Text>
                </View>
              </View>
            </View>

            {/* Backend Sync Error Notice */}
            {fetchError ? (
              <View style={styles.errorBanner}>
                <AlertCircle size={17} color="#DC2626" style={{ marginTop: 1 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.errorTitle}>Could not sync from backend</Text>
                  <Text style={styles.errorDesc}>{fetchError}</Text>
                </View>
                <TouchableOpacity style={styles.retryBtn} onPress={onRefresh}>
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* ============================================================ */}
            {/* 2. GOLD-ACCENTED OSHUD COIN WALLET VAULT                     */}
            {/* ============================================================ */}
            <View style={styles.card}>
              <View style={styles.walletHead}>
                <View style={styles.walletIconWrap}>
                  <Wallet size={19} color={colors.forestPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Oshud Coin Wallet</Text>
                  <Text style={styles.cardSub}>100 Oshud Coins = ₹1.00 instant discount</Text>
                </View>
                <View style={styles.liveSyncPill}>
                  <View style={styles.liveSyncDot} />
                  <Text style={styles.liveSyncText}>Live</Text>
                </View>
              </View>

              {/* Vault Balance Banner with Decorative Coin Crest */}
              <View style={styles.vaultBanner}>
                <View style={styles.vaultGoldStripe} />
                <View style={styles.vaultTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.vaultOverline}>AVAILABLE COIN BALANCE</Text>
                    <View style={styles.vaultBalanceRow}>
                      <OshudCoinIcon size={32} />
                      <Text style={styles.vaultNumber}>
                        {loading && !referralCode ? '...' : data.balance.toLocaleString('en-IN')}
                      </Text>
                      <View style={styles.vaultRupeeBadge}>
                        <Text style={styles.vaultRupeeText}>
                          ₹{(data.balance / 100).toFixed(2)}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
                <Text style={styles.vaultHint}>
                  Apply coins seamlessly at cart checkout for instant cash savings on medicines & essentials.
                </Text>
              </View>

              {/* 2-Column Stat Cards */}
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <View style={styles.statHeadRow}>
                    <View style={[styles.statMiniIcon, { backgroundColor: '#E7F4EB' }]}>
                      <Users size={13} color={colors.forestPrimary} />
                    </View>
                    <Text style={styles.statLabel}>Friends Invited</Text>
                  </View>
                  <Text style={styles.statVal}>
                    {loading && !referralCode ? '...' : data.totalInvited}
                  </Text>
                </View>

                <View style={[styles.statBox, styles.statBoxGold]}>
                  <View style={styles.statHeadRow}>
                    <OshudCoinIcon size={20} />
                    <Text style={styles.statLabel}>Total Coins Earned</Text>
                  </View>
                  <View style={styles.statEarnRow}>
                    <Text style={styles.statVal}>
                      {loading && !referralCode
                        ? '...'
                        : data.totalEarnedCoins.toLocaleString('en-IN')}
                    </Text>
                    <Text style={styles.statSubVal}>
                      ₹{(data.totalEarnedCoins / 100).toFixed(2)}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Order > 299 Bonus Callout */}
              <View style={styles.bonusBox}>
                <View style={styles.bonusCoinWrap}>
                  <OshudCoinIcon size={26} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.bonusTitleRow}>
                    <Sparkles size={13} color="#B45309" />
                    <Text style={styles.bonusTitle}>Shop & Cart Order Bonus</Text>
                  </View>
                  <Text style={styles.bonusText}>
                    Order above <Text style={{ fontWeight: '800', color: '#78350F' }}>₹299</Text> to receive{' '}
                    <Text style={{ fontWeight: '800', color: '#78350F' }}>+500 Oshud Coins (₹5)</Text> automatically!
                  </Text>
                </View>
              </View>
            </View>

            {/* ============================================================ */}
            {/* 3. VIP TICKET REFERRAL PASS + QR CARD + APPLY CODE           */}
            {/* ============================================================ */}
            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Your VIP Invite Pass</Text>
                  <Text style={styles.cardSub}>
                    Permanently assigned to your account by Oshud Wala server
                  </Text>
                </View>
                <View style={styles.verifiedChip}>
                  <ShieldCheck size={12} color={colors.forestPrimary} />
                  <Text style={styles.verifiedChipText}>Synced</Text>
                </View>
              </View>

              {/* Perforated Voucher Code Ticket */}
              <View style={styles.ticketOuter}>
                <View style={[styles.ticketNotch, styles.ticketNotchLeft]} />
                <View style={[styles.ticketNotch, styles.ticketNotchRight]} />

                <View style={styles.ticketInner}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.codeOverline}>OFFICIAL REFERRAL CODE</Text>
                    {loading && !referralCode ? (
                      <View style={styles.codeLoadingRow}>
                        <ActivityIndicator size="small" color={colors.forestPrimary} />
                        <Text style={styles.codeLoadingText}>Syncing from server...</Text>
                      </View>
                    ) : (
                      <Text style={styles.codeText} selectable>
                        {referralCode || 'NOT AVAILABLE'}
                      </Text>
                    )}
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                      styles.copyChip,
                      copiedCode && styles.copyChipDone,
                      (!referralCode || loading) && styles.disabledBtn,
                    ]}
                    onPress={handleCopyCode}
                    disabled={!referralCode}
                  >
                    {copiedCode ? (
                      <Check size={14} color="#FFFFFF" />
                    ) : (
                      <Copy size={14} color="#FFFFFF" />
                    )}
                    <Text style={styles.copyChipText}>{copiedCode ? 'Copied!' : 'Copy'}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* QR Invite Box */}
              {qrCodeUrl ? (
                <View style={styles.qrBox}>
                  <View style={styles.qrFrame}>
                    <Image source={{ uri: qrCodeUrl }} style={styles.qrImage} />
                    <View style={styles.qrCaptionRow}>
                      <QrCode size={11} color={colors.forestPrimary} />
                      <Text style={styles.qrCaption}>SCAN TO JOIN</Text>
                    </View>
                  </View>

                  <View style={styles.qrInfoCol}>
                    <Text style={styles.qrTitle}>Shareable QR Pass</Text>
                    <Text style={styles.qrDesc}>
                      Friends can scan this QR with any camera to sign up with{' '}
                      <Text style={{ fontWeight: '800', color: colors.forestDark }}>
                        {referralCode}
                      </Text>{' '}
                      pre-applied.
                    </Text>
                    <View style={styles.qrActionRow}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        style={styles.qrDownloadBtn}
                        onPress={handleDownloadQr}
                      >
                        <Download size={12} color="#FFFFFF" />
                        <Text style={styles.qrDownloadText}>Save QR</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        style={styles.qrShareBtn}
                        onPress={handleShareInvite}
                      >
                        <Share2 size={12} color={colors.forestDark} />
                        <Text style={styles.qrShareText}>Share QR</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ) : null}

              {/* Direct Social Share Actions */}
              <View style={styles.shareButtonsRow}>
                <TouchableOpacity
                  activeOpacity={0.88}
                  style={[styles.whatsappBtn, !referralCode && styles.disabledBtn]}
                  onPress={handleShareWhatsApp}
                  disabled={!referralCode}
                >
                  <MessageCircle size={15} color="#FFFFFF" />
                  <Text style={styles.whatsappBtnText}>WhatsApp Invite</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[styles.copyLinkBtn, !referralCode && styles.disabledBtn]}
                  onPress={handleCopyLink}
                  disabled={!referralCode}
                >
                  <Share2 size={15} color={colors.forestPrimary} />
                  <Text style={styles.copyLinkBtnText}>
                    {copiedLink ? 'Link Shared!' : 'Share Link'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Apply Friend's Referral Code Section */}
              <View style={styles.applySection}>
                {data.appliedReferral ? (
                  <View style={styles.appliedBox}>
                    <CheckCircle2 size={19} color="#15803D" style={{ marginTop: 1 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.appliedTitle}>Referral Code Linked</Text>
                      <Text style={styles.appliedDesc}>
                        Referred by{' '}
                        <Text style={{ fontWeight: '800' }}>
                          {data.appliedReferral.referrer?.fullName || 'a friend'} (
                          {data.appliedReferral.referrer?.referralCode})
                        </Text>
                        . Place an order greater than ₹499 to unlock 2,000 Oshud Coins (₹20)!
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.applyForm}>
                    <View style={styles.applyLabelRow}>
                      <Tag size={14} color={colors.forestPrimary} />
                      <Text style={styles.applyLabel}>Have a friend's referral code?</Text>
                    </View>
                    <View style={styles.applyInputRow}>
                      <TextInput
                        style={styles.codeInput}
                        value={inputCode}
                        onChangeText={(v) => setInputCode(v.toUpperCase())}
                        placeholder="e.g. OSHUD78AB12"
                        autoCapitalize="characters"
                        returnKeyType="done"
                        onSubmitEditing={handleApplyReferral}
                        placeholderTextColor={colors.textMuted}
                      />
                      <TouchableOpacity
                        activeOpacity={0.85}
                        style={[
                          styles.applyBtn,
                          (isApplying || !inputCode.trim()) && styles.disabledBtn,
                        ]}
                        onPress={handleApplyReferral}
                        disabled={isApplying || !inputCode.trim()}
                      >
                        <Text style={styles.applyBtnText}>
                          {isApplying ? 'Applying...' : 'Apply'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.applyHint}>
                      Apply before placing your first order above ₹499 to receive 2,000 Coins (₹20).
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* ============================================================ */}
            {/* 4. VISUAL 3-STEP REWARD TIMELINE                             */}
            {/* ============================================================ */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>How Coin Rewards Work</Text>
              <View style={styles.timelineWrap}>
                {[
                  {
                    step: '1',
                    title: 'Share Your Code or QR Pass',
                    desc: 'Send your official referral code or QR link to friends and family.',
                    badge: 'Instant Invite',
                    icon: <Share2 size={14} color={colors.forestPrimary} />,
                  },
                  {
                    step: '2',
                    title: 'Friend Orders Above ₹499',
                    desc: 'They apply your code before placing an order > ₹499.',
                    badge: '+2,000 Coins for Friend',
                    icon: <ShoppingBag size={14} color={colors.forestPrimary} />,
                  },
                  {
                    step: '3',
                    title: 'Unlock Instant Coin Payout',
                    desc: 'Coins drop directly into your Oshud Wallet upon qualifying order.',
                    badge: '+5,000 Coins (₹50)',
                    icon: <OshudCoinIcon size={16} />,
                    isLast: true,
                  },
                ].map((s) => (
                  <View key={s.step} style={styles.timelineItem}>
                    <View style={styles.timelineLeftCol}>
                      <View style={styles.stepCircle}>{s.icon}</View>
                      {!s.isLast ? <View style={styles.timelineConnector} /> : null}
                    </View>

                    <View style={[styles.timelineBody, !s.isLast && styles.timelineBodySpaced]}>
                      <View style={styles.stepTitleRow}>
                        <Text style={styles.stepTitle}>{s.title}</Text>
                      </View>
                      <Text style={styles.stepDesc}>{s.desc}</Text>
                      <View style={styles.stepPill}>
                        <Text style={styles.stepPillText}>{s.badge}</Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* ============================================================ */}
            {/* 5. REFERRAL ACTIVITY HISTORY                                 */}
            {/* ============================================================ */}
            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionIconTitle}>
                  <Users size={16} color={colors.forestPrimary} />
                  <Text style={styles.cardTitle}>Referral Activity</Text>
                </View>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {data.referrals.length} friend{data.referrals.length === 1 ? '' : 's'}
                  </Text>
                </View>
              </View>

              {loading && !referralCode ? (
                <ActivityIndicator style={{ marginVertical: 20 }} color={colors.forestPrimary} />
              ) : data.referrals.length === 0 ? (
                <View style={styles.emptyBox}>
                  <View style={styles.emptyCoinRing}>
                    <OshudCoinIcon size={32} />
                  </View>
                  <Text style={styles.emptyTitle}>Start Inviting & Earning</Text>
                  <Text style={styles.emptyDesc}>
                    Share your code{' '}
                    <Text style={{ fontWeight: '800', color: colors.forestDark }}>
                      {referralCode || ''}
                    </Text>{' '}
                    with friends. Once they place an order above ₹499, you earn 5,000 Coins!
                  </Text>
                </View>
              ) : (
                <View style={styles.listStack}>
                  {data.referrals.map((item) => {
                    const isRewarded = item.status === 'REWARDED';
                    const friendName = item.referredUser?.fullName || 'New Patient';
                    const initial = friendName.charAt(0).toUpperCase();
                    const joinedDate = item.createdAt
                      ? new Date(item.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Recent';
                    return (
                      <View key={item.id} style={styles.historyRow}>
                        <View style={styles.friendAvatar}>
                          <Text style={styles.friendAvatarTxt}>{initial}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.historyName}>{friendName}</Text>
                          <Text style={styles.historyDate}>Joined {joinedDate}</Text>
                        </View>
                        <View style={styles.historyRight}>
                          <View
                            style={[
                              styles.rewardPill,
                              { backgroundColor: isRewarded ? '#DCFCE7' : '#FEF3C7' },
                            ]}
                          >
                            {isRewarded ? (
                              <OshudCoinIcon size={13} />
                            ) : (
                              <View
                                style={[styles.statusDot, { backgroundColor: '#F59E0B' }]}
                              />
                            )}
                            <Text
                              style={[
                                styles.rewardPillText,
                                { color: isRewarded ? '#15803D' : '#B45309' },
                              ]}
                            >
                              {isRewarded ? '+5,000 Coins' : 'Pending > ₹499'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* ============================================================ */}
            {/* 6. OSHUD COINS TRANSACTION LEDGER                            */}
            {/* ============================================================ */}
            {data.entries && data.entries.length > 0 && (
              <View style={styles.card}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionIconTitle}>
                    <OshudCoinIcon size={18} />
                    <Text style={styles.cardTitle}>Coins Ledger</Text>
                  </View>
                  <Text style={styles.countText}>Recent {Math.min(10, data.entries.length)}</Text>
                </View>

                <View style={styles.listStack}>
                  {data.entries.slice(0, 10).map((entry) => {
                    const isCredit = Number(entry.amount) > 0;
                    const dateStr = entry.createdAt
                      ? new Date(entry.createdAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Recent';

                    let label = 'Coin Transaction';
                    if (entry.type === 'REFERRAL_REWARD') {
                      label =
                        Number(entry.amount) === 2000
                          ? 'Welcome Referral Bonus'
                          : 'Friend Referral Reward';
                    } else if (
                      entry.type === 'ADJUSTMENT' &&
                      entry.referenceType === 'ORDER_BONUS_ABOVE_299'
                    ) {
                      label = 'Order Above ₹299 Bonus';
                    } else if (entry.type === 'REDEEMED') {
                      label = 'Redeemed at Checkout';
                    }

                    return (
                      <View key={entry.id} style={styles.historyRow}>
                        <View
                          style={[
                            styles.txDirectionIcon,
                            { backgroundColor: isCredit ? '#ECFDF5' : '#FEF2F2' },
                          ]}
                        >
                          {isCredit ? (
                            <ArrowDownLeft size={15} color="#15803D" />
                          ) : (
                            <ArrowUpRight size={15} color="#DC2626" />
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.historyName}>{label}</Text>
                          <Text style={styles.historyDate}>{dateStr}</Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <View style={styles.ledgerDeltaRow}>
                            <OshudCoinIcon size={13} />
                            <Text
                              style={[
                                styles.ledgerAmount,
                                { color: isCredit ? '#15803D' : '#DC2626' },
                              ]}
                            >
                              {isCredit ? `+${entry.amount}` : entry.amount}
                            </Text>
                          </View>
                          {entry.balanceAfter != null && (
                            <Text style={styles.ledgerBal}>
                              Bal: {Number(entry.balanceAfter).toLocaleString('en-IN')}
                            </Text>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surfaceBg,
  },
  scroll: {
    flex: 1,
  },
  scrollPad: {
    padding: 16,
    paddingBottom: 40,
  },
  stack: {
    gap: 16,
  },

  /* Guest Hero */
  guestHeroCard: {
    overflow: 'hidden',
    backgroundColor: colors.forestDark,
    borderRadius: 26,
    padding: 26,
    alignItems: 'center',
    gap: 12,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 7,
  },
  guestProgramBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  guestProgramBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.6,
  },
  guestTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  guestSub: {
    fontSize: 12.5,
    color: '#D1FAE5',
    textAlign: 'center',
    lineHeight: 19,
  },
  guestCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FCD34D',
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 6,
  },
  guestCtaText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: colors.forestDark,
  },

  /* Hero Showcase Banner */
  topHeroBanner: {
    overflow: 'hidden',
    backgroundColor: colors.forestDark,
    borderRadius: 26,
    padding: 18,
    gap: 14,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  heroAmbientTop: {
    position: 'absolute',
    top: -45,
    right: -35,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(251, 191, 36, 0.09)',
  },
  heroAmbientBottom: {
    position: 'absolute',
    left: -50,
    bottom: -60,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  programPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.3)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  programPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.5,
  },
  heroRefreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContentSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroLeftCopy: {
    flex: 1,
    gap: 6,
  },
  heroRightArtwork: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  heroMainTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 29,
    letterSpacing: -0.3,
  },
  heroGoldText: {
    color: '#FCD34D',
  },
  heroSubCopy: {
    fontSize: 12,
    color: '#D1FAE5',
    lineHeight: 17,
  },
  heroWhiteBold: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  splitRewardGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  rewardGlassBox: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.25)',
    borderRadius: 16,
    padding: 11,
    gap: 6,
  },
  rewardGlassMint: {
    borderColor: 'rgba(110, 231, 183, 0.28)',
  },
  rewardGlassTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rewardGlassLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.5,
  },
  rewardGlassLabelMint: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#6EE7B7',
    letterSpacing: 0.5,
  },
  rewardGlassCoins: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  rewardGlassWorth: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FEF3C7',
  },
  rewardGlassWorthMint: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#A7F3D0',
  },
  heroChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#ECFDF5',
  },

  /* Error Banner */
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 16,
    padding: 12,
  },
  errorTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#991B1B',
  },
  errorDesc: {
    fontSize: 11.5,
    color: '#DC2626',
    marginTop: 1,
  },
  retryBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  retryBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Cards */
  card: {
    backgroundColor: colors.surfacePure,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 14,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  cardSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 2,
  },

  /* Wallet Vault */
  walletHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  walletIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveSyncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveSyncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  liveSyncText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#065F46',
  },
  vaultBanner: {
    overflow: 'hidden',
    backgroundColor: colors.forestDeep,
    borderRadius: 18,
    padding: 16,
    paddingLeft: 20,
    gap: 6,
  },
  vaultGoldStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
    backgroundColor: '#FBBF24',
  },
  vaultTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  vaultOverline: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.8,
  },
  vaultBalanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  vaultNumber: {
    fontSize: 31,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  vaultRupeeBadge: {
    backgroundColor: 'rgba(110, 231, 183, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  vaultRupeeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6EE7B7',
  },
  vaultHint: {
    fontSize: 11,
    color: '#D1FAE5',
    lineHeight: 16,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#F8FBF9',
    borderRadius: 15,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2EFE7',
    gap: 6,
  },
  statBoxGold: {
    backgroundColor: '#FFFDF5',
    borderColor: '#FDE68A',
  },
  statHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statMiniIcon: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '700',
    flex: 1,
  },
  statVal: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.forestDark,
  },
  statEarnRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  statSubVal: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#15803D',
  },
  bonusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 15,
    padding: 12,
  },
  bonusCoinWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bonusTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bonusTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#92400E',
  },
  bonusText: {
    fontSize: 11.5,
    color: '#B45309',
    lineHeight: 16,
    marginTop: 2,
  },

  /* VIP Ticket Code Card */
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedChipText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  ticketOuter: {
    position: 'relative',
    backgroundColor: '#F1F9F4',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#4BA67E',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  ticketNotch: {
    position: 'absolute',
    top: '50%',
    marginTop: -9,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surfacePure,
    borderWidth: 1,
    borderColor: '#4BA67E',
  },
  ticketNotchLeft: {
    left: -10,
  },
  ticketNotchRight: {
    right: -10,
  },
  ticketInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  codeOverline: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.forestPrimary,
    letterSpacing: 0.9,
  },
  codeLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  codeLoadingText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  codeText: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.8,
    color: colors.forestDark,
    marginTop: 2,
  },
  copyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    shadowColor: colors.forestPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  copyChipDone: {
    backgroundColor: '#15803D',
  },
  copyChipText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* QR Invite Box */
  qrBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FBF9',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    borderRadius: 16,
    padding: 12,
  },
  qrFrame: {
    backgroundColor: '#FFFFFF',
    padding: 8,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    alignItems: 'center',
    gap: 4,
  },
  qrImage: {
    width: 84,
    height: 84,
  },
  qrCaptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  qrCaption: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.forestPrimary,
    letterSpacing: 0.5,
  },
  qrInfoCol: {
    flex: 1,
    gap: 6,
  },
  qrTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  qrDesc: {
    fontSize: 11.5,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  qrActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  qrDownloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  qrDownloadText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  qrShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C5E4D0',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  qrShareText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestDark,
  },
  shareButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  whatsappBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#16A34A',
    paddingVertical: 12,
    borderRadius: 13,
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 5,
    elevation: 2,
  },
  whatsappBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  copyLinkBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    paddingVertical: 12,
    borderRadius: 13,
  },
  copyLinkBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestDark,
  },

  /* Apply Referral */
  applySection: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: 14,
  },
  appliedBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    padding: 12,
  },
  appliedTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#065F46',
  },
  appliedDesc: {
    fontSize: 11.5,
    color: '#047857',
    lineHeight: 17,
    marginTop: 2,
  },
  applyForm: {
    gap: 8,
  },
  applyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  applyLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  applyInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  codeInput: {
    flex: 1,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: colors.textMain,
  },
  applyBtn: {
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  applyBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  applyHint: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 16,
  },

  /* 3-Step Visual Timeline */
  timelineWrap: {
    marginTop: 2,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineLeftCol: {
    alignItems: 'center',
    width: 32,
  },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.mintLight,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineConnector: {
    width: 2,
    flex: 1,
    backgroundColor: '#DCEBE1',
    marginVertical: 4,
  },
  timelineBody: {
    flex: 1,
    backgroundColor: '#F8FBF9',
    borderWidth: 1,
    borderColor: '#E5F1EA',
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  timelineBodySpaced: {
    marginBottom: 10,
  },
  stepTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDark,
  },
  stepDesc: {
    fontSize: 11.5,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  stepPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 3,
  },
  stepPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.forestPrimary,
  },

  /* Activity & Ledger */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionIconTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  countBadge: {
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  countText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  emptyBox: {
    backgroundColor: '#F8FBF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2EFE7',
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyCoinRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  emptyDesc: {
    fontSize: 11.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  listStack: {
    gap: 2,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  friendAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mintLight,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendAvatarTxt: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  txDirectionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
  },
  historyDate: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  historyRight: {
    alignItems: 'flex-end',
  },
  rewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  rewardPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  ledgerDeltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ledgerAmount: {
    fontSize: 13,
    fontWeight: '900',
  },
  ledgerBal: {
    fontSize: 10.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
