import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Download, Printer, Receipt } from 'lucide-react-native';
import colors from '../../theme/colors';
import {
  computePatientOrderInvoiceData,
  downloadPatientOrderInvoicePdf,
  printPatientOrderInvoicePdf,
} from '../../utils/patientOrderInvoice';

/**
 * Exact replica of WebApp `orderInvoicePdf.js` Tax Invoice layout + PDF generator.
 */
export default function OrderInvoiceModal({ visible, order, currentUser, onClose }) {
  const insets = useSafeAreaInsets();
  const [downloading, setDownloading] = useState(false);
  const [printing, setPrinting] = useState(false);

  const inv = useMemo(
    () => computePatientOrderInvoiceData(order, currentUser),
    [order, currentUser]
  );

  const handleDownloadPdf = async () => {
    if (!order || downloading) return;
    setDownloading(true);
    try {
      await downloadPatientOrderInvoicePdf(order, currentUser);
    } catch (err) {
      Alert.alert(
        'PDF Export Notice',
        err?.message || 'Unable to export PDF file. Try Save / Print PDF instead.'
      );
    } finally {
      setDownloading(false);
    }
  };

  const handlePrintPdf = async () => {
    if (!order || printing) return;
    setPrinting(true);
    try {
      await printPatientOrderInvoicePdf(order, currentUser);
    } catch (err) {
      Alert.alert(
        'Print Notice',
        err?.message || 'Unable to open print preview on this device.'
      );
    } finally {
      setPrinting(false);
    }
  };

  if (!visible || !inv) return null;

  const topPad =
    Math.max(insets.top, Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 12) + 6;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        {/* Top Action Bar */}
        <View style={[styles.topBar, { paddingTop: topPad }]}>
          <View style={styles.topTitleRow}>
            <Receipt size={18} color={colors.forestPrimary} />
            <Text style={styles.topTitle} numberOfLines={1}>
              Invoice #{inv.orderId}
            </Text>
          </View>
          <View style={styles.topActions}>
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={printing}
              onPress={handlePrintPdf}
              style={[styles.printBtn, printing && { opacity: 0.65 }]}
            >
              {printing ? (
                <ActivityIndicator size="small" color={colors.forestDark} />
              ) : (
                <>
                  <Printer size={13} color={colors.forestDark} />
                  <Text style={styles.printBtnTxt}>Save PDF</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={downloading}
              onPress={handleDownloadPdf}
              style={[styles.pdfBtn, downloading && { opacity: 0.65 }]}
            >
              {downloading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Download size={13} color="#FFFFFF" />
                  <Text style={styles.pdfBtnTxt}>Share PDF</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={19} color="#475569" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollBody, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* WebApp Sheet Replica */}
          <View style={styles.sheet}>
            {/* 1. Forest Gradient-Tone Header Banner (Side-by-Side like WebApp) */}
            <View style={styles.invHeader}>
              <View style={styles.invHeaderLeft}>
                <View style={styles.logoWrap}>
                  <Image
                    source={require('../../../assets/images/logo-light.png')}
                    style={styles.logoImg}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.brandSub}>
                  Trusted Online Pharmacy &amp; Healthcare Delivery • oshudwala.in
                </Text>
              </View>

              <View style={styles.invHeaderRight}>
                <Text style={styles.invTitle}>ORDER INVOICE</Text>
                <Text style={styles.invId}>#{inv.orderId}</Text>
                <Text style={styles.invDate}>Date: {inv.placedDate}</Text>
              </View>
            </View>

            <View style={styles.sheetBody}>
              {/* 2. Mint Green Meta Strip */}
              <View style={styles.metaStrip}>
                <Text style={styles.metaStripTxt}>
                  <Text style={styles.metaStripStrong}>Order Status: </Text>
                  {inv.orderStatus}
                </Text>
                <Text style={styles.metaStripTxt}>
                  <Text style={styles.metaStripStrong}>Payment Mode: </Text>
                  {inv.paymentMethod}
                </Text>
                <Text style={styles.metaStripTxt}>
                  <Text style={styles.metaStripStrong}>Payment Status: </Text>
                  {inv.paymentStatus}
                </Text>
              </View>

              {/* 3. Side-by-Side 2-Column Cards matching WebApp `.grid-2` */}
              <View style={styles.cardsGridRow}>
                <View style={[styles.infoCard, { flex: 1 }]}>
                  <Text style={styles.cardLabel}>BILLED &amp; DELIVERED TO</Text>
                  <Text style={styles.cardTitle}>{inv.customerName}</Text>
                  {!!inv.customerPhone && (
                    <Text style={styles.cardText}>Phone: {inv.customerPhone}</Text>
                  )}
                  {!!inv.deliveryAddress && (
                    <Text style={styles.cardText}>{inv.deliveryAddress}</Text>
                  )}
                </View>

                <View style={[styles.infoCard, { flex: 1 }]}>
                  <Text style={styles.cardLabel}>FULFILLED BY PARTNER PHARMACY</Text>
                  <Text style={styles.cardTitle}>{inv.pharmacyName}</Text>
                  {!!inv.pharmacyAddress && (
                    <Text style={styles.cardText}>{inv.pharmacyAddress}</Text>
                  )}
                  {!!inv.pharmacyPhone && (
                    <Text style={styles.cardText}>Phone: {inv.pharmacyPhone}</Text>
                  )}
                  <Text style={styles.cardText}>Pharmacy ID: {inv.pharmacyCode}</Text>
                  <Text style={styles.cardText}>GSTIN: {inv.pharmacyGstin}</Text>
                  <Text style={styles.cardText}>Drug License: {inv.pharmacyLicense}</Text>
                </View>
              </View>

              {/* 4. Itemized Table matching WebApp Columns (#, Medicine, Batch, Qty, Unit Price, Amount) */}
              <View style={styles.tableWrap}>
                <View style={styles.tableHead}>
                  <Text style={[styles.th, { width: 18, textAlign: 'right' }]}>#</Text>
                  <Text style={[styles.th, { flex: 1, paddingLeft: 6 }]}>
                    MEDICINE / PRODUCT DESCRIPTION
                  </Text>
                  <Text style={[styles.th, { width: 48 }]}>BATCH</Text>
                  <Text style={[styles.th, { width: 28, textAlign: 'right' }]}>QTY</Text>
                  <Text style={[styles.th, { width: 52, textAlign: 'right' }]}>UNIT</Text>
                  <Text style={[styles.th, { width: 58, textAlign: 'right' }]}>AMOUNT</Text>
                </View>

                {inv.items.length > 0 ? (
                  inv.items.map((item, idx) => (
                    <View
                      key={item.key}
                      style={[styles.tr, idx % 2 === 1 && styles.trAlt]}
                    >
                      <Text style={[styles.td, { width: 18, textAlign: 'right' }]}>{idx + 1}</Text>
                      <View style={{ flex: 1, paddingLeft: 6, paddingRight: 4 }}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
                          <Text style={styles.itemName}>{item.name}</Text>
                          <View style={styles.rxTagBadge}>
                            <Text style={styles.rxTagTxt}>{item.typeTag}</Text>
                          </View>
                        </View>
                        {!!item.dosage && <Text style={styles.itemSub}>{item.dosage}</Text>}
                      </View>
                      <Text style={[styles.tdMonoSmall, { width: 48 }]} numberOfLines={1}>
                        {item.batch}
                      </Text>
                      <Text style={[styles.td, { width: 28, textAlign: 'right' }]}>{item.qty}</Text>
                      <Text style={[styles.tdMono, { width: 52, textAlign: 'right' }]}>
                        ₹{item.unitPrice.toFixed(2)}
                      </Text>
                      <Text style={[styles.tdBold, { width: 58, textAlign: 'right' }]}>
                        ₹{item.lineTotal.toFixed(2)}
                      </Text>
                    </View>
                  ))
                ) : (
                  <View style={{ padding: 14, alignItems: 'center' }}>
                    <Text style={styles.itemSub}>
                      Verified Medicine Package ({inv.orderId})
                    </Text>
                  </View>
                )}
              </View>

              {/* 5. Right-Aligned Totals Breakdown Box matching WebApp `.totals-wrap` */}
              <View style={styles.totalsWrap}>
                <View style={styles.totalsBox}>
                  <View style={styles.totRow}>
                    <Text style={styles.totLabel}>Item Subtotal</Text>
                    <Text style={styles.totMono}>₹{inv.subtotal.toFixed(2)}</Text>
                  </View>

                  {inv.discount > 0 && (
                    <View style={styles.totRow}>
                      <Text style={[styles.totLabel, { color: '#047857' }]}>Discount Applied</Text>
                      <Text style={[styles.totMono, { color: '#047857' }]}>
                        -₹{inv.discount.toFixed(2)}
                      </Text>
                    </View>
                  )}

                  {inv.coinDiscount > 0 && (
                    <View style={styles.totRow}>
                      <Text style={[styles.totLabel, { color: '#047857' }]}>
                        Oshud Coins ({inv.coinsUsed} Coins)
                      </Text>
                      <Text style={[styles.totMono, { color: '#047857' }]}>
                        -₹{inv.coinDiscount.toFixed(2)}
                      </Text>
                    </View>
                  )}

                  <View style={styles.totRow}>
                    <Text style={styles.totLabel}>Package Fee</Text>
                    <Text style={styles.totMono}>₹{inv.packageFee.toFixed(2)}</Text>
                  </View>

                  <View style={styles.totRow}>
                    <Text style={styles.totLabel}>Platform Fee</Text>
                    <Text style={styles.totMono}>₹{inv.platformFee.toFixed(2)}</Text>
                  </View>

                  <View style={styles.totRow}>
                    <Text style={styles.totLabel}>Delivery Charges</Text>
                    <Text style={styles.totMono}>
                      {inv.deliveryFee > 0 ? `₹${inv.deliveryFee.toFixed(2)}` : 'FREE'}
                    </Text>
                  </View>

                  <View style={styles.totGrand}>
                    <Text style={styles.totGrandLabel}>Grand Total</Text>
                    <Text style={styles.totGrandVal}>₹{inv.grandTotal.toFixed(2)}</Text>
                  </View>
                </View>
              </View>

              {/* 6. Dashed Declaration Footer matching WebApp `.footer` */}
              <View style={styles.footer}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.footerTxt}>
                    <Text style={{ fontWeight: '800', color: '#334155' }}>Declaration: </Text>
                    Medicines dispensed against valid prescription where applicable. This is a
                    computer-generated invoice from Oshud Wala and does not require a physical
                    signature.
                  </Text>
                </View>
                <View style={styles.signRow}>
                  <Text style={styles.signBrand}>Oshud Wala Healthcare</Text>
                  <Text style={styles.signNote}>Thank you for trusting us with your health!</Text>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  topBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  topTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forestDark,
    flex: 1,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  printBtnTxt: {
    color: colors.forestDark,
    fontSize: 11.5,
    fontWeight: '800',
  },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  pdfBtnTxt: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    padding: 10,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    overflow: 'hidden',
  },
  invHeader: {
    backgroundColor: '#064E3B',
    paddingHorizontal: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  invHeaderLeft: {
    flex: 1,
    gap: 5,
  },
  logoWrap: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  logoImg: {
    width: 118,
    height: 28,
  },
  brandSub: {
    fontSize: 9.5,
    color: '#A7F3D0',
    lineHeight: 13,
  },
  invHeaderRight: {
    alignItems: 'flex-end',
  },
  invTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#ECFDF5',
    letterSpacing: 0.5,
  },
  invId: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#6EE7B7',
    marginTop: 2,
  },
  invDate: {
    fontSize: 9.5,
    color: '#D1FAE5',
    marginTop: 2,
    textAlign: 'right',
  },
  sheetBody: {
    padding: 12,
    gap: 12,
  },
  metaStrip: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metaStripTxt: {
    fontSize: 10.5,
    color: '#0F172A',
  },
  metaStripStrong: {
    fontWeight: '800',
    color: '#064E3B',
  },
  cardsGridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  infoCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    gap: 2,
  },
  cardLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  cardTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 1,
  },
  cardText: {
    fontSize: 10,
    color: '#475569',
    lineHeight: 14,
  },
  tableWrap: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    overflow: 'hidden',
  },
  tableHead: {
    backgroundColor: '#064E3B',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 7,
  },
  th: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  tr: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  trAlt: {
    backgroundColor: '#F8FAFC',
  },
  td: {
    fontSize: 10,
    color: '#334155',
  },
  tdMonoSmall: {
    fontSize: 9.5,
    color: '#475569',
  },
  tdMono: {
    fontSize: 10,
    color: '#334155',
    fontWeight: '600',
  },
  tdBold: {
    fontSize: 10.5,
    color: '#064E3B',
    fontWeight: '800',
  },
  itemName: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  rxTagBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  rxTagTxt: {
    fontSize: 8,
    fontWeight: '800',
    color: '#065F46',
  },
  itemSub: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  totalsWrap: {
    alignItems: 'flex-end',
  },
  totalsBox: {
    width: '78%',
    maxWidth: 270,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    overflow: 'hidden',
  },
  totRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6.5,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  totLabel: {
    fontSize: 10.5,
    color: '#334155',
    fontWeight: '600',
  },
  totMono: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  totGrand: {
    backgroundColor: '#064E3B',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  totGrandLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  totGrandVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    borderStyle: 'dashed',
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 10,
  },
  footerTxt: {
    fontSize: 9.5,
    color: '#64748B',
    lineHeight: 13.5,
  },
  signRow: {
    alignItems: 'flex-end',
  },
  signBrand: {
    fontSize: 10,
    fontWeight: '800',
    color: '#064E3B',
  },
  signNote: {
    fontSize: 9,
    color: '#64748B',
    textAlign: 'right',
  },
});
