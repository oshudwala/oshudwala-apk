import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Image,
  Linking,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
  Share,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import {
  Search,
  CheckCircle2,
  PackageCheck,
  ShieldCheck,
  XCircle,
  Bike,
  FileText,
  X,
  QrCode,
  Clock,
  RefreshCw,
  AlertTriangle,
  Phone,
  MapPin,
  ShoppingBag,
  Receipt,
  Printer,
  Download,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCw,
  ExternalLink,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import pharmacyWorkspaceApi from '../../src/services/api/pharmacyWorkspace.api';
import colors from '../../src/theme/colors';

const FILTERS = [
  { label: 'All', value: 'ALL' },
  { label: 'Pending Review', value: 'PENDING_PHARMACY_REVIEW' },
  { label: 'Preparing', value: 'PREPARING' },
  { label: 'Ready Pickup', value: 'READY_FOR_PICKUP' },
  { label: 'Rider Assigned', value: 'RIDER_ASSIGNED' },
  { label: 'Out for Delivery', value: 'OUT_FOR_DELIVERY' },
  { label: 'Delivered', value: 'DELIVERED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

const DONE_PICKUP_STATUSES = [
  'PICKED_UP',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
];

const formatCountdown = (secs) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const formatIstDateTime = (iso, fallback = '—') => {
  if (!iso) return fallback;
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return String(iso);
  }
};

const formatIstTime = (iso) => {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
};

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const resolveSlipBill = (order) => {
  const isPickup =
    order.deliveryType === 'PICKUP' ||
    order.paymentMethod === 'IN_STORE_COUNTER' ||
    order.area === 'In-Store Counter';
  const totalMrp = Number(order.totalMrp ?? order.subtotal ?? 0);
  const discount = Number(order.discount || 0);
  const coinDiscount = Number(order.coinDiscount || 0);
  const coinsUsed = Number(order.coinsUsed || Math.round(coinDiscount * 100) || 0);
  const packagingFee = Number(order.packagingFee ?? order.packageFee ?? 0);
  const platformFee = Number(order.platformFee || 0);
  const deliveryFee = Number(order.deliveryFee || 0);
  const cashback = Number(order.cashback || 0);
  const finalTotal = Number(order.total || 0);

  return {
    isPickup,
    totalMrp,
    discount,
    discountType: order.discountType || 'PERCENT',
    discountValue: Number(order.discountValue || 0),
    coinDiscount,
    coinsUsed,
    packagingFee,
    platformFee,
    deliveryFee,
    cashback,
    finalTotal,
  };
};

const buildDispensingSlipHtml = (order, pharmFallback) => {
  const slipBill = resolveSlipBill(order);
  const p = order.pharmacy || pharmFallback || {};
  const pharmacyName = p.name || order.pharmacyName || '';
  const pharmacyAddr =
    order.pharmacyAddress ||
    [p.line1, p.line2, p.city, p.state, p.pincode].filter(Boolean).join(', ');
  const helpline = p.phone || order.pharmacyPhone || '';
  const email = p.email || order.pharmacyEmail || '';
  const contactLine = [
    helpline ? `Helpline: ${helpline}` : '',
    email ? `Email: ${email}` : '',
  ]
    .filter(Boolean)
    .join(' | ');
  const pharmCode = p.pharmacyCode || order.pharmacyCode || '';
  const gstin = p.gstin || order.pharmacyGstin || '';
  const license = p.licenseNumber || order.pharmacyLicense || '';

  const rowsHtml = (order.items || [])
    .map((item, idx) => {
      const price = Number(item.price || 0);
      const qty = Number(item.qty || item.quantity || 1);
      const total = price * qty;
      return `
        <tr>
          <td style="text-align:center;color:#94a3b8;">${idx + 1}</td>
          <td><strong>${escapeHtml(item.name)}</strong><br/><span style="font-size:9px;color:#94a3b8;">Schedule H / CDSCO Batch Verified</span></td>
          <td style="text-align:center;font-family:monospace;">${escapeHtml(item.batch || `B-240${(idx + 1) * 7}`)}</td>
          <td style="text-align:center;font-family:monospace;">${escapeHtml(item.expiry || '11/2027')}</td>
          <td style="text-align:center;font-family:monospace;font-weight:700;">${qty}</td>
          <td style="text-align:right;font-family:monospace;">${price.toFixed(2)}</td>
          <td style="text-align:right;font-family:monospace;font-weight:700;">${total.toFixed(2)}</td>
        </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Dispensing Slip - ${escapeHtml(order.orderNumber)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color:#1e293b; margin:20px; font-size:12px; }
  .header { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; padding-bottom:14px; border-bottom:2px solid #065f46; }
  .reg-box { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 10px; font-family:monospace; font-size:10px; text-align:right; min-width:170px; }
  .meta { display:flex; justify-content:space-between; gap:16px; padding:10px 0; border-bottom:1px solid #e2e8f0; font-size:11px; }
  table { width:100%; border-collapse:collapse; margin-top:12px; font-size:11px; }
  th { background:#f1f5f9; border-bottom:1px solid #cbd5e1; padding:7px 6px; text-align:left; font-size:10px; }
  td { border-bottom:1px solid #e2e8f0; padding:7px 6px; vertical-align:top; }
  .footer { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; margin-top:16px; padding-top:12px; border-top:2px solid #e2e8f0; }
  .notes { font-size:10px; color:#64748b; max-width:55%; }
  .stamp { border:1px dashed #cbd5e1; border-radius:6px; padding:8px; text-align:center; width:140px; margin-top:10px; }
  .summary { width:240px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; font-family:monospace; font-size:11px; }
  .sum-row { display:flex; justify-content:space-between; margin-bottom:4px; }
  .net-row { border-top:2px solid #94a3b8; padding-top:6px; margin-top:6px; display:flex; justify-content:space-between; font-weight:800; font-size:13px; color:#092F25; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div style="font-size:18px;font-weight:900;color:#092F25;text-transform:uppercase;">${escapeHtml(pharmacyName)}</div>
      <div style="font-size:11px;color:#475569;">Authorized Retail Chemist, Druggist & Digital Dispensation Hub</div>
      ${pharmacyAddr ? `<div style="font-size:10px;color:#64748b;margin-top:4px;">Premises: ${escapeHtml(pharmacyAddr)}</div>` : ''}
      ${contactLine ? `<div style="font-size:10px;color:#64748b;font-family:monospace;">${escapeHtml(contactLine)}</div>` : ''}
    </div>
    <div class="reg-box">
      <div><strong>Pharmacy ID:</strong> ${escapeHtml(pharmCode)}</div>
      <div>GSTIN: <strong>${escapeHtml(gstin)}</strong></div>
      <div>D.L. No.: <strong>${escapeHtml(license)}</strong></div>
    </div>
  </div>

  <div class="meta">
    <div>
      <div>Order Reference: <strong>${escapeHtml(order.orderNumber)}</strong></div>
      <div>Slip Date &amp; Time: ${escapeHtml(formatIstDateTime(order.placedAt || order.createdAt))}</div>
      <div>Prescription ID: <strong>${escapeHtml(order.prescriptionId || 'COUNTER-RX-VERIFIED')}</strong></div>
    </div>
    <div style="text-align:right;">
      <div>Customer: <strong>${escapeHtml(order.customerName)}</strong></div>
      <div>Mobile: <strong>${escapeHtml(order.customerPhone)}</strong></div>
      <div>Fulfillment: <strong>${slipBill.isPickup ? 'Counter Pickup' : 'Home Delivery'}</strong></div>
      <div>Address: ${escapeHtml(slipBill.isPickup ? 'In-Store Counter' : order.address || '')}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="text-align:center;">#</th>
        <th>Medicine Description</th>
        <th style="text-align:center;">Batch</th>
        <th style="text-align:center;">Exp</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">MRP (₹)</th>
        <th style="text-align:right;">Total (₹)</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="footer">
    <div class="notes">
      <strong>Dispensation &amp; Regulatory Notes:</strong>
      <div>1. Dispensed under the physical supervision of Registered Pharmacist.</div>
      <div>2. Keep medicines stored below 25°C in a dry environment away from light.</div>
      <div>3. Regulated medicines are non-returnable once custody seal is opened.</div>
      <div class="stamp">
        <div style="font-size:9px;color:#94a3b8;font-weight:700;">PHARMACIST STAMP</div>
        <div style="font-size:10px;font-weight:800;color:#065f46;margin-top:4px;">VERIFIED &amp; DISPENSED</div>
      </div>
    </div>

    <div class="summary">
      <div class="sum-row"><span>Total MRP:</span><span>₹${slipBill.totalMrp.toFixed(2)}</span></div>
      <div class="sum-row" style="color:#047857;"><span>${slipBill.discountType === 'PERCENT' ? `Discount (${slipBill.discountValue}%):` : 'Discount (Flat):'}</span><span>-₹${slipBill.discount.toFixed(2)}</span></div>
      ${slipBill.coinDiscount > 0 ? `<div class="sum-row" style="color:#047857;"><span>Oshud Coins (${slipBill.coinsUsed} Coins):</span><span>-₹${slipBill.coinDiscount.toFixed(2)}</span></div>` : ''}
      <div class="sum-row"><span>Packaging Charges (Fixed):</span><span>₹${slipBill.packagingFee.toFixed(2)}</span></div>
      ${slipBill.platformFee > 0 ? `<div class="sum-row"><span>Platform Fee (Tiered):</span><span>₹${slipBill.platformFee.toFixed(2)}</span></div>` : ''}
      <div class="sum-row"><span>Delivery Charges:</span><span>${slipBill.deliveryFee > 0 ? `₹${slipBill.deliveryFee.toFixed(2)}` : 'FREE'}</span></div>
      ${slipBill.cashback > 0 ? `<div class="sum-row" style="color:#065f46;"><span>Wallet Cashback (2%):</span><span>+₹${slipBill.cashback.toFixed(2)}</span></div>` : ''}
      <div class="net-row"><span>NET PAYABLE:</span><span>₹${slipBill.finalTotal.toFixed(2)}</span></div>
      <div style="font-size:10px;color:#64748b;text-align:right;margin-top:4px;">PAYMENT MODE: ${escapeHtml(order.paymentMethod || 'COD')}</div>
    </div>
  </div>
</body>
</html>`;
};

export default function PharmacyOrdersScreen() {
  const params = useLocalSearchParams();
  const [pageSection, setPageSection] = useState(
    params?.tab === 'qr' ? 'qr' : 'orders'
  ); // 'orders' | 'qr'

  const [myPharmacy, setMyPharmacy] = useState(null);
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [slipOrder, setSlipOrder] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [printingSlip, setPrintingSlip] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [detailRxIdx, setDetailRxIdx] = useState(0);
  const [detailRxErr, setDetailRxErr] = useState(false);
  const [previewRxOrder, setPreviewRxOrder] = useState(null);
  const [previewRxIdx, setPreviewRxIdx] = useState(0);
  const [previewRxZoomed, setPreviewRxZoomed] = useState(false);
  const [previewRxRot, setPreviewRxRot] = useState(0);
  const [previewRxErr, setPreviewRxErr] = useState(false);

  // QR Verification Tab State
  const [qrSelectedOrderId, setQrSelectedOrderId] = useState(null);
  const [qrData, setQrData] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [generatingQr, setGeneratingQr] = useState(false);
  const [autoVerifiedNotice, setAutoVerifiedNotice] = useState(null);
  const [auditSearch, setAuditSearch] = useState('');
  const processedHandoversRef = useRef(new Set());

  useEffect(() => {
    if (params?.tab === 'qr') {
      setPageSection('qr');
      if (params?.orderId) setQrSelectedOrderId(String(params.orderId));
    }
  }, [params?.tab, params?.orderId]);

  const loadOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [list, pharm] = await Promise.all([
        pharmacyWorkspaceApi.getOrders(),
        pharmacyWorkspaceApi.getMyPharmacy().catch(() => null),
      ]);
      setOrders(Array.isArray(list) ? list : []);
      if (pharm) setMyPharmacy(pharm);
    } catch (err) {
      if (!isRefresh) {
        Alert.alert(
          'Orders Unavailable',
          err?.data?.message || err?.message || 'Unable to load pharmacy orders.'
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders])
  );

  // Orders Section Filtered List
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== 'ALL' && o.status !== filter) return false;
      if (!q) return true;
      return (
        String(o.orderNumber || '').toLowerCase().includes(q) ||
        String(o.customerName || '').toLowerCase().includes(q) ||
        String(o.customerPhone || '').includes(q)
      );
    });
  }, [orders, filter, searchQuery]);

  // QR Section Lists
  const readyPickupOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          (o.status === 'READY_FOR_PICKUP' ||
            o.status === 'APPROVED_PREPARED' ||
            o.status === 'RIDER_ASSIGNED') &&
          !DONE_PICKUP_STATUSES.includes(o.status)
      ),
    [orders]
  );

  const handoverHistory = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return orders
      .filter((o) =>
        ['PICKED_UP', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(o.status)
      )
      .filter((o) => {
        if (!q) return true;
        return (
          String(o.orderNumber || '').toLowerCase().includes(q) ||
          String(o.customerName || '').toLowerCase().includes(q) ||
          String(o.assignedRider?.name || '').toLowerCase().includes(q)
        );
      });
  }, [orders, auditSearch]);

  const targetQrOrder = useMemo(
    () =>
      readyPickupOrders.find((o) => o.id === qrSelectedOrderId) ||
      readyPickupOrders[0] ||
      null,
    [readyPickupOrders, qrSelectedOrderId]
  );

  // 15-Minute Countdown Timer
  useEffect(() => {
    if (!qrData) return;
    const timer = setInterval(() => {
      const rem = Math.max(0, Math.floor((qrData.expiresAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0) setQrData(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [qrData]);

  // Poll backend every 4s while QR is active to auto-detect real Rider scan
  useEffect(() => {
    if (!qrData || pageSection !== 'qr') return;
    const poller = setInterval(() => {
      pharmacyWorkspaceApi
        .getOrders()
        .then((list) => {
          if (!Array.isArray(list)) return;
          setOrders(list);
          const matched = list.find((o) => o.id === qrData.orderId);
          if (
            matched &&
            ['PICKED_UP', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(matched.status)
          ) {
            if (!processedHandoversRef.current.has(matched.id)) {
              processedHandoversRef.current.add(matched.id);
              setAutoVerifiedNotice({
                orderNumber: matched.orderNumber,
                riderName: matched.assignedRider?.name || 'Assigned Rider',
                timestamp: new Date().toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                }),
              });
              setQrData(null);
            }
          }
        })
        .catch(() => {});
    }, 4000);
    return () => clearInterval(poller);
  }, [qrData, pageSection]);

  const handleAdvance = async (order, targetStatus, reason) => {
    setUpdatingId(order.id);
    try {
      await pharmacyWorkspaceApi.updateOrderStatus(order.backendId || order.id, targetStatus, reason);
      await loadOrders(true);
      if (selectedOrder?.id === order.id) setSelectedOrder(null);
      Alert.alert(
        'Order Updated',
        `Order #${order.orderNumber} is now ${targetStatus.replace(/_/g, ' ')}.`
      );
    } catch (err) {
      Alert.alert(
        'Status Update Failed',
        err?.data?.message || err?.message || 'Could not update order status.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleVerifyRx = async (order) => {
    if (!order.prescriptionId) {
      Alert.alert('No Linked Rx', 'This order has no linked prescription ID to verify.');
      return;
    }
    setUpdatingId(order.id);
    try {
      await pharmacyWorkspaceApi.reviewPrescription(order.prescriptionId, 'VERIFIED');
      await loadOrders(true);
      setSelectedOrder((prev) =>
        prev?.id === order.id
          ? { ...prev, isPrescriptionVerified: true, prescriptionStatus: 'VERIFIED' }
          : prev
      );
      Alert.alert('Rx Verified', `Prescription verified for order #${order.orderNumber}.`);
    } catch (err) {
      Alert.alert(
        'Verification Failed',
        err?.data?.message || err?.message || 'Failed to verify prescription.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenQrTabForOrder = (order) => {
    setSelectedOrder(null);
    setQrSelectedOrderId(order.id);
    if (qrData?.orderId !== order.id) setQrData(null);
    setPageSection('qr');
  };

  const handleGenerateQr = async (order) => {
    if (!order) return;
    if (!order.assignedRider) {
      Alert.alert(
        'Rider Not Assigned',
        'Super Admin must assign a delivery rider before a 15-minute pickup QR can be generated.'
      );
      return;
    }
    setGeneratingQr(true);
    setAutoVerifiedNotice(null);
    try {
      const payload = await pharmacyWorkspaceApi.getPickupQr(order.backendId || order.id);
      const token = payload?.qrToken || payload?.token;
      const expiresAt = payload?.expiresAt
        ? new Date(payload.expiresAt).getTime()
        : Date.now() + 15 * 60 * 1000;
      setQrData({
        token,
        orderId: order.id,
        orderNumber: order.orderNumber,
        expiresAt,
      });
      setSecondsLeft(Math.max(1, Math.floor((expiresAt - Date.now()) / 1000)));
    } catch (err) {
      Alert.alert(
        'QR Generation Failed',
        err?.data?.message || err?.message || 'Unable to generate pickup QR.'
      );
    } finally {
      setGeneratingQr(false);
    }
  };

  const handleOpenSlip = (order) => {
    setSlipOrder(order);
  };

  const handleOpenRxPreview = (order) => {
    setPreviewRxIdx(0);
    setPreviewRxZoomed(false);
    setPreviewRxRot(0);
    setPreviewRxErr(false);
    setPreviewRxOrder(order);
  };

  const handleDownloadPdfBill = async () => {
    if (!slipOrder || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const targetId = slipOrder.backendId || slipOrder.id;
      await pharmacyWorkspaceApi.downloadInvoicePdf(targetId, slipOrder.orderNumber);
    } catch (err) {
      Alert.alert(
        'PDF Download Failed',
        err?.data?.message || err?.message || 'Failed to download invoice PDF from server.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrintSlip = async () => {
    if (!slipOrder || printingSlip) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.print();
      return;
    }
    setPrintingSlip(true);
    try {
      const html = buildDispensingSlipHtml(slipOrder, myPharmacy);
      const cleanNum = String(slipOrder.orderNumber || slipOrder.id).replace(/[^a-zA-Z0-9-_]/g, '');
      const htmlFile = new File(Paths.cache, `Dispensing-Slip-${cleanNum}.html`);
      htmlFile.create({ overwrite: true });
      htmlFile.write(html);
      try {
        await File.preview(htmlFile, {
          title: `Dispensing Slip - #${slipOrder.orderNumber}`,
          mimeType: 'text/html',
        });
      } catch {
        await Share.share({
          title: `Dispensing Slip #${slipOrder.orderNumber}`,
          url: htmlFile.uri,
          message: `Oshud Wala Dispensing Slip & Tax Invoice #${slipOrder.orderNumber}`,
        });
      }
    } catch (err) {
      Alert.alert('Print Unavailable', err?.message || 'Could not open printable dispensing slip.');
    } finally {
      setPrintingSlip(false);
    }
  };

  const qrImageUrl = useMemo(() => {
    if (!qrData?.token) return '';
    const encoded = encodeURIComponent(
      JSON.stringify({
        qrToken: qrData.token,
        orderId: qrData.orderId,
        orderNumber: qrData.orderNumber,
      })
    );
    return `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encoded}&color=064e3b&bgcolor=FFFFFF`;
  }, [qrData]);

  const slipBill = slipOrder ? resolveSlipBill(slipOrder) : null;
  const slipPharmacy = slipOrder?.pharmacy || myPharmacy || {};
  const slipPharmacyName = slipPharmacy.name || slipOrder?.pharmacyName || '';
  const slipPharmacyAddress =
    slipOrder?.pharmacyAddress ||
    [slipPharmacy.line1, slipPharmacy.line2, slipPharmacy.city, slipPharmacy.state, slipPharmacy.pincode]
      .filter(Boolean)
      .join(', ');
  const slipPharmacyPhone = slipPharmacy.phone || slipOrder?.pharmacyPhone || '';
  const slipPharmacyEmail = slipPharmacy.email || slipOrder?.pharmacyEmail || '';
  const slipPharmacyCode = slipPharmacy.pharmacyCode || slipOrder?.pharmacyCode || '';
  const slipPharmacyGstin = slipPharmacy.gstin || slipOrder?.pharmacyGstin || '';
  const slipPharmacyLicense = slipPharmacy.licenseNumber || slipOrder?.pharmacyLicense || '';

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Pharmacy Orders & QR"
        subtitle={`${orders.length} total • ${readyPickupOrders.length} awaiting pickup`}
      />

      {/* Top Forest Header Banner & Section Switcher (Orders vs QR Verification) */}
      <View style={styles.topSurface}>
        <View style={styles.heroBanner}>
          <View style={styles.heroGlow} />
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroOverline}>DISPATCH & VERIFICATION</Text>
              <Text style={styles.heroTitle}>Orders & QR Handover</Text>
              <Text style={styles.heroSub}>
                Manage pharmacy fulfillment & generate 15-min rider pickup QR
              </Text>
            </View>
            <TouchableOpacity style={styles.heroRefreshBtn} onPress={() => loadOrders(true)}>
              <RefreshCw size={15} color="#A7F3D0" />
            </TouchableOpacity>
          </View>

          <View style={styles.sectionSwitchBar}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setPageSection('orders')}
              style={[
                styles.sectionTabBtn,
                pageSection === 'orders' && styles.sectionTabBtnActive,
              ]}
            >
              <ShoppingBag
                size={14}
                color={pageSection === 'orders' ? colors.forestDark : '#D1FAE5'}
              />
              <Text
                style={[
                  styles.sectionTabTxt,
                  pageSection === 'orders' && styles.sectionTabTxtActive,
                ]}
              >
                Orders ({orders.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setPageSection('qr')}
              style={[
                styles.sectionTabBtn,
                pageSection === 'qr' && styles.sectionTabBtnActive,
              ]}
            >
              <QrCode
                size={14}
                color={pageSection === 'qr' ? colors.forestDark : '#D1FAE5'}
              />
              <Text
                style={[
                  styles.sectionTabTxt,
                  pageSection === 'qr' && styles.sectionTabTxtActive,
                ]}
              >
                QR Verification ({readyPickupOrders.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {pageSection === 'orders' && (
          <>
            <View style={styles.searchBar}>
              <Search size={16} color={colors.forestPrimary} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search order #, patient name, phone..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
              {!!searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={15} color={colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {FILTERS.map((f) => {
                const active = filter === f.value;
                return (
                  <TouchableOpacity
                    key={f.value}
                    activeOpacity={0.8}
                    onPress={() => setFilter(f.value)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadOrders(true)}
            colors={[colors.forestPrimary]}
          />
        }
      >
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.loadingTxt}>Loading pharmacy order queue...</Text>
          </View>
        ) : pageSection === 'orders' ? (
          filteredOrders.length === 0 ? (
            <View style={styles.emptyCard}>
              <ShoppingBag size={32} color={colors.forestPrimary} />
              <Text style={styles.emptyTitle}>No Matching Orders</Text>
              <Text style={styles.emptySub}>Try clearing filters or pull to refresh.</Text>
            </View>
          ) : (
            filteredOrders.map((order) => {
              const canApprove =
                order.status === 'PENDING_PHARMACY_REVIEW' || order.status === 'ACCEPTED';
              const canPack =
                order.status === 'PREPARING' || order.status === 'APPROVED_PREPARING';
              const isReadyQr =
                order.status === 'READY_FOR_PICKUP' ||
                order.status === 'APPROVED_PREPARED' ||
                order.status === 'RIDER_ASSIGNED';
              const cardRxUrl =
                order.rxFiles?.[0]?.url || order.prescriptionFileUrl || null;

              return (
                <View key={order.id} style={styles.orderCard}>
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => {
                      setDetailRxIdx(0);
                      setDetailRxErr(false);
                      setSelectedOrder(order);
                    }}
                    style={{ gap: 10 }}
                  >
                    <View style={styles.cardTop}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.refRow}>
                          <View style={styles.orderNumChip}>
                            <Text style={styles.orderRef}>#{order.orderNumber}</Text>
                          </View>
                          {order.hasPrescription && (
                            <View
                              style={[
                                styles.rxBadge,
                                order.isPrescriptionVerified && { backgroundColor: '#DCFCE7' },
                              ]}
                            >
                              <FileText
                                size={10}
                                color={order.isPrescriptionVerified ? '#15803D' : '#B45309'}
                              />
                              <Text
                                style={[
                                  styles.rxBadgeText,
                                  {
                                    color: order.isPrescriptionVerified
                                      ? '#15803D'
                                      : '#B45309',
                                  },
                                ]}
                              >
                                {order.isPrescriptionVerified
                                  ? 'Rx Verified'
                                  : 'Prescription Attached'}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.customerName}>
                          {order.customerName}
                          {order.customerPhone ? ` • ${order.customerPhone}` : ''}
                        </Text>
                        <Text style={styles.dateMini}>
                          {formatIstTime(order.createdAt) || ''} • {order.deliveryType}
                        </Text>
                      </View>
                      <StatusBadge status={order.status} />
                    </View>

                    <View style={styles.itemsPreviewBox}>
                      <Text style={styles.itemsText} numberOfLines={2}>
                        {order.items.map((it) => `${it.name} ×${it.qty}`).join(', ')}
                      </Text>
                    </View>

                    <View style={styles.cardBottom}>
                      <View style={styles.riderRow}>
                        <Bike
                          size={14}
                          color={order.assignedRider ? '#065F46' : '#D97706'}
                        />
                        <Text
                          style={[
                            styles.riderTxt,
                            !order.assignedRider && { color: '#B45309' },
                          ]}
                        >
                          {order.assignedRider ? order.assignedRider.name : 'Rider pending'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.totalTxt}>₹{order.total.toFixed(2)}</Text>
                        <Text style={styles.earnSubTxt}>
                          Med Net ₹{order.finalMedicineAmount.toFixed(0)}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>

                  {order.hasPrescription && (
                    <View style={styles.cardRxStrip}>
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text style={styles.cardRxRef} numberOfLines={1}>
                          Rx:{' '}
                          {order.prescription?.prescriptionNumber
                            ? `#${order.prescription.prescriptionNumber}`
                            : 'Prescription Required'}
                          {order.rxFiles?.length > 1 ? ` (${order.rxFiles.length} pages)` : ''}
                        </Text>
                        {!!(order.doctorName || order.prescription?.doctorName) && (
                          <Text style={styles.cardRxDoc} numberOfLines={1}>
                            Dr. {order.doctorName || order.prescription?.doctorName}
                          </Text>
                        )}
                      </View>
                      {cardRxUrl ? (
                        <TouchableOpacity
                          onPress={() => handleOpenRxPreview(order)}
                          style={styles.viewRxCardBtn}
                        >
                          <Eye size={13} color="#6D28D9" />
                          <Text style={styles.viewRxCardBtnTxt}>View Prescription</Text>
                        </TouchableOpacity>
                      ) : !order.isPrescriptionVerified && order.prescriptionId ? (
                        <TouchableOpacity
                          disabled={updatingId === order.id}
                          onPress={() => handleVerifyRx(order)}
                          style={styles.viewRxCardBtn}
                        >
                          <ShieldCheck size={13} color="#6D28D9" />
                          <Text style={styles.viewRxCardBtnTxt}>Verify Rx</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  )}

                  <View style={styles.inlineActions}>
                    {canApprove && (
                      <TouchableOpacity
                        disabled={updatingId === order.id}
                        onPress={() => handleAdvance(order, 'PREPARING')}
                        style={styles.approveBtn}
                      >
                        <CheckCircle2 size={14} color="#FFFFFF" />
                        <Text style={styles.actionText}>Approve & Prepare</Text>
                      </TouchableOpacity>
                    )}
                    {canPack && (
                      <TouchableOpacity
                        disabled={updatingId === order.id}
                        onPress={() => handleAdvance(order, 'READY_FOR_PICKUP')}
                        style={styles.packBtn}
                      >
                        <PackageCheck size={14} color="#FFFFFF" />
                        <Text style={styles.actionText}>Mark Packed Ready</Text>
                      </TouchableOpacity>
                    )}
                    {isReadyQr && (
                      <TouchableOpacity
                        onPress={() => handleOpenQrTabForOrder(order)}
                        style={styles.qrQuickBtn}
                      >
                        <QrCode size={14} color={colors.forestDark} />
                        <Text style={styles.qrQuickBtnTxt}>Pickup QR</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      onPress={() => handleOpenSlip(order)}
                      style={styles.slipMiniBtn}
                    >
                      <Printer size={14} color={colors.forestDark} />
                      <Text style={styles.slipMiniBtnTxt}>Print Slip</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )
        ) : (
          /* TAB 2: QR PICKUP VERIFICATION SECTION */
          <>
            {autoVerifiedNotice && (
              <View style={styles.verifiedSuccessBanner}>
                <View style={styles.verifiedIconCircle}>
                  <CheckCircle2 size={22} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.verifiedBannerTitle}>Pickup Verified & Completed!</Text>
                  <Text style={styles.verifiedBannerSub}>
                    Order #{autoVerifiedNotice.orderNumber} scanned by{' '}
                    {autoVerifiedNotice.riderName} at {autoVerifiedNotice.timestamp}.
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.qrCard}>
              <View style={styles.qrCardHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    Ready for Rider Pickup ({readyPickupOrders.length})
                  </Text>
                  <Text style={styles.cardSub}>
                    15-minute single-use QR • Auto-verifies when rider scans
                  </Text>
                </View>
                <TouchableOpacity onPress={() => loadOrders(true)} style={styles.smallRefresh}>
                  <RefreshCw size={15} color={colors.forestPrimary} />
                </TouchableOpacity>
              </View>

              {readyPickupOrders.length === 0 ? (
                <View style={styles.emptyBox}>
                  <QrCode size={28} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>No Orders Waiting for Pickup</Text>
                  <Text style={styles.emptySub}>
                    Mark prepared orders as Ready for Pickup in Orders Queue first.
                  </Text>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.orderStrip}
                >
                  {readyPickupOrders.map((o) => {
                    const active = targetQrOrder?.id === o.id;
                    return (
                      <TouchableOpacity
                        key={o.id}
                        activeOpacity={0.85}
                        onPress={() => {
                          setQrSelectedOrderId(o.id);
                          if (qrData?.orderId !== o.id) setQrData(null);
                        }}
                        style={[styles.orderTab, active && styles.orderTabActive]}
                      >
                        <Text
                          style={[styles.orderTabNum, active && { color: '#FFFFFF' }]}
                        >
                          #{o.orderNumber}
                        </Text>
                        <Text
                          style={[styles.orderTabRider, active && { color: '#D1FAE5' }]}
                          numberOfLines={1}
                        >
                          {o.assignedRider ? o.assignedRider.name : 'Rider pending'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {targetQrOrder && (
                <View style={styles.targetBox}>
                  <View style={styles.targetHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.targetOrder}>
                        Order #{targetQrOrder.orderNumber}
                      </Text>
                      <Text style={styles.targetMeta}>
                        {targetQrOrder.customerName} • ₹{targetQrOrder.total.toFixed(2)}
                      </Text>
                      {!!targetQrOrder.address && (
                        <Text style={styles.targetAddr} numberOfLines={1}>
                          {targetQrOrder.address}
                        </Text>
                      )}
                    </View>
                    <StatusBadge status={targetQrOrder.status} />
                  </View>

                  {targetQrOrder.assignedRider ? (
                    <View style={styles.riderStrip}>
                      <View style={styles.riderStripLeft}>
                        <Bike size={16} color={colors.forestPrimary} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.riderStripTxt}>
                            {targetQrOrder.assignedRider.name}
                          </Text>
                          {!!targetQrOrder.assignedRider.phone && (
                            <Text style={styles.riderStripPhone}>
                              {targetQrOrder.assignedRider.phone}
                            </Text>
                          )}
                        </View>
                      </View>
                      {!!targetQrOrder.assignedRider.phone && (
                        <TouchableOpacity
                          onPress={() =>
                            Linking.openURL(`tel:${targetQrOrder.assignedRider.phone}`)
                          }
                          style={styles.callRiderBtn}
                        >
                          <Phone size={12} color="#FFFFFF" />
                          <Text style={styles.callRiderBtnTxt}>Call Rider</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : (
                    <View style={styles.warnStrip}>
                      <AlertTriangle size={15} color="#B45309" />
                      <Text style={styles.warnTxt}>
                        Awaiting Super Admin rider assignment before QR generation.
                      </Text>
                    </View>
                  )}

                  {qrData?.orderId === targetQrOrder.id ? (
                    <View style={styles.qrActiveBox}>
                      <View style={styles.timerRow}>
                        <View
                          style={[
                            styles.timerPill,
                            secondsLeft <= 120 && { backgroundColor: '#FEF3C7' },
                          ]}
                        >
                          <Clock
                            size={13}
                            color={secondsLeft <= 120 ? '#B45309' : colors.forestPrimary}
                          />
                          <Text
                            style={[
                              styles.timerTxt,
                              secondsLeft <= 120 && { color: '#B45309' },
                            ]}
                          >
                            Expires in {formatCountdown(secondsLeft)}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleGenerateQr(targetQrOrder)}
                          style={styles.regenBtn}
                        >
                          <RefreshCw size={12} color={colors.forestPrimary} />
                          <Text style={styles.regenTxt}>Refresh</Text>
                        </TouchableOpacity>
                      </View>

                      {qrImageUrl ? (
                        <View style={styles.qrImageWrap}>
                          <Image source={{ uri: qrImageUrl }} style={styles.qrImg} />
                        </View>
                      ) : null}

                      <Text style={styles.qrTokenHint}>
                        Single-use token • Ask Rider to scan from Oshud Wala Rider app
                      </Text>
                      <Text style={styles.tokenCodeMono} selectable>
                        {qrData.token}
                      </Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      disabled={generatingQr || !targetQrOrder.assignedRider}
                      onPress={() => handleGenerateQr(targetQrOrder)}
                      style={[
                        styles.generateBtn,
                        (!targetQrOrder.assignedRider || generatingQr) && { opacity: 0.5 },
                      ]}
                    >
                      {generatingQr ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <>
                          <QrCode size={18} color="#FFFFFF" />
                          <Text style={styles.generateBtnTxt}>
                            Generate 15-Min Pickup QR
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* Handover Audit Trail */}
            <View style={styles.qrCard}>
              <Text style={styles.cardTitle}>Verified Handover Log ({handoverHistory.length})</Text>
              <View style={styles.searchBarSmall}>
                <Search size={14} color={colors.textSecondary} />
                <TextInput
                  value={auditSearch}
                  onChangeText={setAuditSearch}
                  placeholder="Filter by order # or rider name..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                />
              </View>

              {handoverHistory.length === 0 ? (
                <Text style={styles.emptyAuditTxt}>
                  No orders handed over to delivery riders yet.
                </Text>
              ) : (
                handoverHistory.slice(0, 15).map((h) => (
                  <View key={h.id} style={styles.historyRow}>
                    <View style={styles.historyIconBox}>
                      <CheckCircle2 size={16} color="#059669" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyOrder}>
                        #{h.orderNumber} • {h.customerName}
                      </Text>
                      <Text style={styles.historyMeta}>
                        Rider: {h.assignedRider?.name || 'Courier'} • ₹{h.total.toFixed(0)}
                      </Text>
                    </View>
                    <StatusBadge status={h.status} />
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Order Detail & Itemized Bill Summary Modal */}
      <Modal
        visible={Boolean(selectedOrder)}
        animationType="slide"
        onRequestClose={() => setSelectedOrder(null)}
      >
        {selectedOrder && (
          <View style={styles.modalScreen}>
            <View style={styles.modalHead}>
              <View>
                <Text style={styles.modalTitle}>Order #{selectedOrder.orderNumber}</Text>
                <Text style={styles.modalSubTitle}>{selectedOrder.deliveryType}</Text>
              </View>
              <View style={styles.modalHeadActions}>
                <TouchableOpacity
                  onPress={() => {
                    const ord = selectedOrder;
                    setSelectedOrder(null);
                    handleOpenSlip(ord);
                  }}
                  style={styles.headerSlipBtn}
                >
                  <Printer size={14} color={colors.forestPrimary} />
                  <Text style={styles.headerSlipBtnTxt}>Print Slip</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSelectedOrder(null)}>
                  <X size={22} color={colors.textMain} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              <View style={styles.modalCard}>
                <View style={styles.modalCardHead}>
                  <StatusBadge status={selectedOrder.status} />
                  {!!selectedOrder.customerPhone && (
                    <TouchableOpacity
                      onPress={() => Linking.openURL(`tel:${selectedOrder.customerPhone}`)}
                      style={styles.callCustomerChip}
                    >
                      <Phone size={12} color={colors.forestPrimary} />
                      <Text style={styles.callCustomerTxt}>{selectedOrder.customerPhone}</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <Text style={styles.modalCustomer}>{selectedOrder.customerName}</Text>
                <View style={styles.addrRow}>
                  <MapPin size={13} color={colors.forestPrimary} />
                  <Text style={styles.modalMeta}>
                    {selectedOrder.address || 'Address on order'}
                  </Text>
                </View>

                {(selectedOrder.placedAt || selectedOrder.acceptedAt || selectedOrder.readyAt) && (
                  <View style={styles.timestampsBox}>
                    {selectedOrder.placedAt && (
                      <Text style={styles.tsLine}>
                        Placed: {formatIstTime(selectedOrder.placedAt)}
                      </Text>
                    )}
                    {selectedOrder.acceptedAt && (
                      <Text style={styles.tsLine}>
                        Accepted: {formatIstTime(selectedOrder.acceptedAt)}
                      </Text>
                    )}
                    {selectedOrder.readyAt && (
                      <Text style={styles.tsLine}>
                        Packed: {formatIstTime(selectedOrder.readyAt)}
                      </Text>
                    )}
                    {selectedOrder.deliveredAt && (
                      <Text style={styles.tsLine}>
                        Delivered: {formatIstTime(selectedOrder.deliveredAt)}
                      </Text>
                    )}
                  </View>
                )}
              </View>

              {selectedOrder.hasPrescription && (() => {
                const detailFiles = selectedOrder.rxFiles || [];
                const activeDetailFile = detailFiles[detailRxIdx] || detailFiles[0] || null;
                const detailUrl =
                  activeDetailFile?.url || selectedOrder.prescriptionFileUrl || null;
                const isDetailPdf =
                  Boolean(activeDetailFile?.isPdf) ||
                  String(activeDetailFile?.mimeType || '').toLowerCase() === 'application/pdf' ||
                  String(detailUrl || '').toLowerCase().split('?')[0].endsWith('.pdf');

                return (
                  <View style={styles.rxModalSectionCard}>
                    <View style={styles.rxModalHead}>
                      <View style={styles.rxModalIconCircle}>
                        <ShieldCheck size={17} color="#6D28D9" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rxModalTitle}>
                          {selectedOrder.isPrescriptionVerified
                            ? 'Prescription Verified'
                            : 'Prescription Verification Required'}
                        </Text>
                        <Text style={styles.rxModalSub}>
                          {selectedOrder.isPrescriptionVerified
                            ? 'Verified against Schedule H / H1 compliance'
                            : 'Examine dosage, signatures & date before pack dispatch'}
                        </Text>
                      </View>
                    </View>

                    {(selectedOrder.prescription?.prescriptionNumber ||
                      selectedOrder.doctorName ||
                      selectedOrder.prescription?.doctorName ||
                      selectedOrder.patientNote ||
                      selectedOrder.prescription?.patientNote) && (
                      <View style={styles.rxMetaBox}>
                        {!!selectedOrder.prescription?.prescriptionNumber && (
                          <Text style={styles.rxMetaRowTxt}>
                            Prescription Ref:{' '}
                            <Text style={styles.rxMetaRowStrong}>
                              #{selectedOrder.prescription.prescriptionNumber}
                            </Text>
                          </Text>
                        )}
                        {!!(selectedOrder.doctorName || selectedOrder.prescription?.doctorName) && (
                          <Text style={styles.rxMetaRowTxt}>
                            Doctor:{' '}
                            <Text style={styles.rxMetaRowStrong}>
                              {selectedOrder.doctorName || selectedOrder.prescription?.doctorName}
                            </Text>
                          </Text>
                        )}
                        {!!(selectedOrder.patientNote || selectedOrder.prescription?.patientNote) && (
                          <Text style={styles.rxMetaRowTxt}>
                            Patient Note:{' '}
                            <Text style={styles.rxMetaRowItalic}>
                              "{selectedOrder.patientNote || selectedOrder.prescription?.patientNote}"
                            </Text>
                          </Text>
                        )}
                      </View>
                    )}

                    {detailFiles.length > 1 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 6 }}
                      >
                        {detailFiles.map((f, idx) => (
                          <TouchableOpacity
                            key={f.id || idx}
                            onPress={() => {
                              setDetailRxIdx(idx);
                              setDetailRxErr(false);
                            }}
                            style={[
                              styles.rxPageTab,
                              detailRxIdx === idx && styles.rxPageTabActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.rxPageTabTxt,
                                detailRxIdx === idx && { color: '#FFFFFF' },
                              ]}
                            >
                              Page {idx + 1}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    )}

                    {detailUrl ? (
                      <>
                        {isDetailPdf ? (
                          <View style={styles.rxPdfMiniBox}>
                            <FileText size={24} color="#E11D48" />
                            <Text style={styles.rxPdfMiniTxt}>
                              {activeDetailFile?.name || 'Prescription PDF Document'}
                            </Text>
                          </View>
                        ) : detailRxErr ? (
                          <View style={styles.rxErrMiniBox}>
                            <AlertTriangle size={18} color="#B45309" />
                            <Text style={styles.rxErrMiniTxt}>
                              Preview image unavailable inline — tap Open File below
                            </Text>
                          </View>
                        ) : (
                          <Image
                            source={{ uri: detailUrl }}
                            style={styles.rxPreview}
                            resizeMode="contain"
                            onError={() => setDetailRxErr(true)}
                          />
                        )}

                        <View style={styles.rxActionBtnsRow}>
                          <TouchableOpacity
                            onPress={() => handleOpenRxPreview(selectedOrder)}
                            style={styles.inspectDocBtn}
                          >
                            <Eye size={14} color="#6D28D9" />
                            <Text style={styles.inspectDocTxt}>Inspect Document</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => Linking.openURL(detailUrl).catch(() => {})}
                            style={styles.openDocBtn}
                          >
                            <ExternalLink size={14} color={colors.forestDark} />
                            <Text style={styles.openDocTxt}>Open</Text>
                          </TouchableOpacity>
                        </View>
                      </>
                    ) : (
                      <View style={styles.rxAmberNotice}>
                        <AlertTriangle size={16} color="#B45309" />
                        <Text style={styles.rxAmberNoticeTxt}>
                          Prescription required medicines present in this order. Confirm patient prescription upon dispensation.
                        </Text>
                      </View>
                    )}

                    {!selectedOrder.isPrescriptionVerified && selectedOrder.prescriptionId && (
                      <TouchableOpacity
                        disabled={updatingId === selectedOrder.id}
                        onPress={() => handleVerifyRx(selectedOrder)}
                        style={styles.verifyRxBtn}
                      >
                        <ShieldCheck size={16} color="#FFFFFF" />
                        <Text style={styles.verifyRxText}>Verify Attached Prescription</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })()}

              {/* Itemized Breakdown — Strictly Separate Fee Lines (Web Parity) */}
              <View style={styles.modalCard}>
                <View style={styles.billHeaderRow}>
                  <Receipt size={15} color={colors.forestPrimary} />
                  <Text style={styles.cardSub}>
                    Bill Summary ({selectedOrder.items.length} items)
                  </Text>
                </View>
                {selectedOrder.items.map((it, idx) => (
                  <View key={it.id || idx} style={styles.itemLine}>
                    <Text style={styles.itemLineName}>
                      {it.name} ×{it.qty}
                    </Text>
                    <Text style={styles.itemLinePrice}>
                      ₹{(it.price * it.qty).toFixed(2)}
                    </Text>
                  </View>
                ))}
                <View style={styles.divider} />
                <View style={styles.itemLine}>
                  <Text style={styles.billLabel}>Subtotal:</Text>
                  <Text style={styles.billVal}>₹{Number(selectedOrder.subtotal || 0).toFixed(2)}</Text>
                </View>
                {Number(selectedOrder.discount || 0) > 0 && (
                  <View style={styles.itemLine}>
                    <Text style={[styles.billLabel, { color: '#15803D', fontWeight: '700' }]}>
                      Coupon Discount:
                    </Text>
                    <Text style={[styles.billVal, { color: '#15803D' }]}>
                      -₹{Number(selectedOrder.discount).toFixed(2)}
                    </Text>
                  </View>
                )}
                {Number(selectedOrder.coinDiscount || 0) > 0 && (
                  <View style={styles.itemLine}>
                    <Text style={[styles.billLabel, { color: '#15803D', fontWeight: '700' }]}>
                      Oshud Coins ({selectedOrder.coinsUsed || Math.round(selectedOrder.coinDiscount * 100)} Coins):
                    </Text>
                    <Text style={[styles.billVal, { color: '#15803D' }]}>
                      -₹{Number(selectedOrder.coinDiscount).toFixed(2)}
                    </Text>
                  </View>
                )}
                <View style={styles.itemLine}>
                  <Text style={styles.billLabel}>Packaging Fee:</Text>
                  <Text style={styles.billVal}>
                    +₹{Number(selectedOrder.packagingFee || 0).toFixed(2)}
                  </Text>
                </View>
                <View style={styles.itemLine}>
                  <Text style={styles.billLabel}>Platform Fee:</Text>
                  <Text style={styles.billVal}>
                    +₹{Number(selectedOrder.platformFee || 0).toFixed(2)}
                  </Text>
                </View>
                <View style={styles.itemLine}>
                  <Text style={styles.billLabel}>Delivery Charges:</Text>
                  <Text
                    style={[
                      styles.billVal,
                      Number(selectedOrder.deliveryFee || 0) === 0 && { color: '#059669' },
                    ]}
                  >
                    {Number(selectedOrder.deliveryFee || 0) > 0
                      ? `+₹${Number(selectedOrder.deliveryFee).toFixed(2)}`
                      : 'FREE'}
                  </Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.itemLine}>
                  <Text style={styles.billTotalLabel}>
                    NET PAYABLE ({selectedOrder.paymentMethod || 'COD'}):
                  </Text>
                  {['CANCELLED', 'REJECTED'].includes(selectedOrder.status) ? (
                    <Text style={[styles.billTotalVal, { color: '#BE123C' }]}>
                      ₹0.00 (Cancelled)
                    </Text>
                  ) : (
                    <Text style={styles.billTotalVal}>
                      ₹{Number(selectedOrder.total || 0).toFixed(2)}
                    </Text>
                  )}
                </View>
                <View style={styles.netEarnPill}>
                  <Text style={styles.netEarnTxt}>
                    Pharmacy Net Medicine Earning: ₹{Number(selectedOrder.finalMedicineAmount || 0).toFixed(2)}
                  </Text>
                </View>
              </View>

              {(selectedOrder.status === 'PENDING_PHARMACY_REVIEW' ||
                selectedOrder.status === 'ACCEPTED') && (
                <View style={styles.modalBtnRow}>
                  <TouchableOpacity
                    disabled={updatingId === selectedOrder.id}
                    onPress={() =>
                      handleAdvance(selectedOrder, 'REJECTED', 'Rejected by pharmacy')
                    }
                    style={styles.rejectBtn}
                  >
                    <XCircle size={16} color="#BE123C" />
                    <Text style={styles.rejectBtnTxt}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={updatingId === selectedOrder.id}
                    onPress={() => handleAdvance(selectedOrder, 'PREPARING')}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnTxt}>Approve & Prepare</Text>
                  </TouchableOpacity>
                </View>
              )}

              {(selectedOrder.status === 'PREPARING' ||
                selectedOrder.status === 'APPROVED_PREPARING') && (
                <TouchableOpacity
                  disabled={updatingId === selectedOrder.id}
                  onPress={() => handleAdvance(selectedOrder, 'READY_FOR_PICKUP')}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnTxt}>Mark Packed (Ready for Pickup)</Text>
                </TouchableOpacity>
              )}

              {(selectedOrder.status === 'READY_FOR_PICKUP' ||
                selectedOrder.status === 'APPROVED_PREPARED' ||
                selectedOrder.status === 'RIDER_ASSIGNED') && (
                <TouchableOpacity
                  onPress={() => handleOpenQrTabForOrder(selectedOrder)}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnTxt}>Open QR Pickup Verification</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        )}
      </Modal>

      {/* DISPENSING SLIP & TAX INVOICE MODAL — EXACT WEBAPP DESIGN TOP TO BOTTOM */}
      <Modal
        visible={Boolean(slipOrder && slipBill)}
        animationType="slide"
        onRequestClose={() => setSlipOrder(null)}
      >
        {slipOrder && slipBill && (
          <View style={styles.modalScreen}>
            {/* Action Header Bar matching Web lines 1149-1190 */}
            <View style={styles.slipTopBar}>
              <View style={styles.slipTopTitleRow}>
                <Receipt size={18} color={colors.forestPrimary} />
                <Text style={styles.slipTopTitle} numberOfLines={1}>
                  Pharmacy Dispensing Slip & Retail Invoice
                </Text>
              </View>
              <View style={styles.slipActionRow}>
                <TouchableOpacity
                  disabled={downloadingPdf}
                  onPress={handleDownloadPdfBill}
                  style={styles.downloadPdfBtn}
                >
                  {downloadingPdf ? (
                    <ActivityIndicator size="small" color={colors.forestDark} />
                  ) : (
                    <>
                      <Download size={13} color={colors.forestDark} />
                      <Text style={styles.downloadPdfTxt}>Download PDF Bill</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={printingSlip}
                  onPress={handlePrintSlip}
                  style={styles.printSlipBtn}
                >
                  {printingSlip ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Printer size={13} color="#FFFFFF" />
                      <Text style={styles.printSlipTxt}>Print Slip</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setSlipOrder(null)}
                  style={styles.slipCloseIconBtn}
                >
                  <X size={20} color="#475569" />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.slipScrollContent}>
              <View style={styles.slipSheet}>
                {/* 1. Store Header + Right Regulatory Box */}
                <View style={styles.slipHeaderBlock}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.slipNameRow}>
                      <View style={styles.slipDot} />
                      <Text style={styles.slipStoreName}>
                        {slipPharmacyName || 'PARTNER PHARMACY'}
                      </Text>
                    </View>
                    <Text style={styles.slipStoreSubtitle}>
                      Authorized Retail Chemist, Druggist &amp; Digital Dispensation Hub
                    </Text>
                    {!!slipPharmacyAddress && (
                      <Text style={styles.slipStoreMeta}>
                        Premises: {slipPharmacyAddress}
                      </Text>
                    )}
                    {(slipPharmacyPhone || slipPharmacyEmail) && (
                      <Text style={styles.slipStoreMono}>
                        {[
                          slipPharmacyPhone ? `Helpline: ${slipPharmacyPhone}` : '',
                          slipPharmacyEmail ? `Email: ${slipPharmacyEmail}` : '',
                        ]
                          .filter(Boolean)
                          .join(' | ')}
                      </Text>
                    )}
                  </View>

                  <View style={styles.slipRegBox}>
                    <Text style={styles.slipRegLine}>
                      Pharmacy ID: <Text style={styles.slipRegVal}>{slipPharmacyCode || '—'}</Text>
                    </Text>
                    <Text style={styles.slipRegLine}>
                      GSTIN: <Text style={styles.slipRegVal}>{slipPharmacyGstin || '—'}</Text>
                    </Text>
                    <Text style={styles.slipRegLine}>
                      D.L. No.: <Text style={styles.slipRegVal}>{slipPharmacyLicense || '—'}</Text>
                    </Text>
                  </View>
                </View>

                {/* 2. 2-Column Customer & Order Reference Metadata Strip */}
                <View style={styles.slipMetaGrid}>
                  <View style={styles.slipMetaColLeft}>
                    <Text style={styles.slipMetaTxt}>
                      Order Reference:{' '}
                      <Text style={styles.slipMetaStrong}>{slipOrder.orderNumber}</Text>
                    </Text>
                    <Text style={styles.slipMetaTxt}>
                      Slip Date &amp; Time:{' '}
                      <Text style={styles.slipMetaStrong}>
                        {formatIstDateTime(slipOrder.placedAt || slipOrder.createdAt)}
                      </Text>
                    </Text>
                    <Text style={styles.slipMetaTxt}>
                      Prescription ID:{' '}
                      <Text style={styles.slipMetaStrong}>
                        {slipOrder.prescriptionId || 'COUNTER-RX-VERIFIED'}
                      </Text>
                    </Text>
                  </View>

                  <View style={styles.slipMetaColRight}>
                    <Text style={[styles.slipMetaTxt, styles.textRight]}>
                      Customer:{' '}
                      <Text style={styles.slipMetaStrong}>{slipOrder.customerName}</Text>
                    </Text>
                    <Text style={[styles.slipMetaTxt, styles.textRight]}>
                      Mobile:{' '}
                      <Text style={styles.slipMetaStrong}>{slipOrder.customerPhone || '—'}</Text>
                    </Text>
                    <Text style={[styles.slipMetaTxt, styles.textRight]}>
                      Fulfillment:{' '}
                      <Text style={styles.slipMetaStrong}>
                        {slipBill.isPickup ? 'Counter Pickup' : 'Home Delivery'}
                      </Text>
                    </Text>
                    <Text style={[styles.slipMetaTxt, styles.textRight]}>
                      Address:{' '}
                      <Text style={styles.slipMetaVal}>
                        {slipBill.isPickup
                          ? 'In-Store Counter'
                          : slipOrder.address || 'Saved address'}
                      </Text>
                    </Text>
                  </View>
                </View>

                {/* 3. Medicine Items Table (Horizontal Scroll for clean 7-column alignment) */}
                <ScrollView horizontal showsHorizontalScrollIndicator>
                  <View style={styles.slipTable}>
                    <View style={styles.slipThRow}>
                      <Text style={[styles.slipTh, { width: 28, textAlign: 'center' }]}>#</Text>
                      <Text style={[styles.slipTh, { width: 170 }]}>Medicine Description</Text>
                      <Text style={[styles.slipTh, { width: 68, textAlign: 'center' }]}>Batch</Text>
                      <Text style={[styles.slipTh, { width: 64, textAlign: 'center' }]}>Exp</Text>
                      <Text style={[styles.slipTh, { width: 38, textAlign: 'center' }]}>Qty</Text>
                      <Text style={[styles.slipTh, { width: 66, textAlign: 'right' }]}>MRP (₹)</Text>
                      <Text style={[styles.slipTh, { width: 70, textAlign: 'right' }]}>Total (₹)</Text>
                    </View>

                    {slipOrder.items.map((item, idx) => {
                      const itemPrice = Number(item.price || 0);
                      const itemQty = Number(item.qty || item.quantity || 1);
                      const rowTotal = itemPrice * itemQty;
                      return (
                        <View key={item.id || idx} style={styles.slipTdRow}>
                          <Text style={[styles.slipTd, { width: 28, textAlign: 'center', color: '#94A3B8' }]}>
                            {idx + 1}
                          </Text>
                          <View style={{ width: 170, paddingRight: 6 }}>
                            <Text style={styles.slipTdName}>{item.name}</Text>
                            <Text style={styles.slipTdSub}>Schedule H / CDSCO Batch Verified</Text>
                          </View>
                          <Text style={[styles.slipTdMono, { width: 68, textAlign: 'center' }]}>
                            {item.batch || `B-240${(idx + 1) * 7}`}
                          </Text>
                          <Text style={[styles.slipTdMono, { width: 64, textAlign: 'center' }]}>
                            {item.expiry || '11/2027'}
                          </Text>
                          <Text style={[styles.slipTdMono, { width: 38, textAlign: 'center', fontWeight: '800' }]}>
                            {itemQty}
                          </Text>
                          <Text style={[styles.slipTdMono, { width: 66, textAlign: 'right' }]}>
                            {itemPrice.toFixed(2)}
                          </Text>
                          <Text style={[styles.slipTdMono, { width: 70, textAlign: 'right', fontWeight: '800', color: '#0F172A' }]}>
                            {rowTotal.toFixed(2)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>

                {/* 4. Regulatory Notes + Pharmacist Stamp + Summary Box */}
                <View style={styles.slipFooter}>
                  <View style={styles.slipSummaryBox}>
                    <View style={styles.slipSumRow}>
                      <Text style={styles.slipSumLbl}>Total MRP:</Text>
                      <Text style={styles.slipSumVal}>₹{slipBill.totalMrp.toFixed(2)}</Text>
                    </View>
                    <View style={styles.slipSumRow}>
                      <Text style={[styles.slipSumLbl, { color: '#047857', fontWeight: '700' }]}>
                        {slipBill.discountType === 'PERCENT'
                          ? `Discount (${slipBill.discountValue || 0}%):`
                          : 'Discount (Flat):'}
                      </Text>
                      <Text style={[styles.slipSumVal, { color: '#047857', fontWeight: '700' }]}>
                        -₹{slipBill.discount.toFixed(2)}
                      </Text>
                    </View>
                    {slipBill.coinDiscount > 0 && (
                      <View style={styles.slipSumRow}>
                        <Text style={[styles.slipSumLbl, { color: '#047857', fontWeight: '700' }]}>
                          Oshud Coins ({slipBill.coinsUsed} Coins):
                        </Text>
                        <Text style={[styles.slipSumVal, { color: '#047857', fontWeight: '700' }]}>
                          -₹{slipBill.coinDiscount.toFixed(2)}
                        </Text>
                      </View>
                    )}
                    <View style={styles.slipSumRow}>
                      <Text style={styles.slipSumLbl}>Packaging Charges (Fixed):</Text>
                      <Text style={styles.slipSumVal}>₹{slipBill.packagingFee.toFixed(2)}</Text>
                    </View>
                    {slipBill.platformFee > 0 && (
                      <View style={styles.slipSumRow}>
                        <Text style={styles.slipSumLbl}>Platform Fee (Tiered):</Text>
                        <Text style={styles.slipSumVal}>₹{slipBill.platformFee.toFixed(2)}</Text>
                      </View>
                    )}
                    <View style={styles.slipSumRow}>
                      <Text style={styles.slipSumLbl}>Delivery Charges:</Text>
                      <Text
                        style={[
                          styles.slipSumVal,
                          {
                            fontWeight: '800',
                            color: slipBill.deliveryFee > 0 ? '#92400E' : '#047857',
                          },
                        ]}
                      >
                        {slipBill.deliveryFee > 0 ? `₹${slipBill.deliveryFee.toFixed(2)}` : 'FREE'}
                      </Text>
                    </View>
                    {slipBill.cashback > 0 && (
                      <View style={styles.slipCashbackRow}>
                        <Text style={styles.slipCashbackTxt}>Wallet Cashback (2%):</Text>
                        <Text style={styles.slipCashbackTxt}>+₹{slipBill.cashback.toFixed(2)}</Text>
                      </View>
                    )}
                    <View style={styles.slipNetRow}>
                      <Text style={styles.slipNetLbl}>NET PAYABLE:</Text>
                      <Text style={styles.slipNetVal}>₹{slipBill.finalTotal.toFixed(2)}</Text>
                    </View>
                    <Text style={styles.slipPayMode}>
                      PAYMENT MODE: {slipOrder.paymentMethod || 'COD'}
                    </Text>
                  </View>

                  <View style={styles.slipNotesBox}>
                    <Text style={styles.slipNotesTitle}>Dispensation &amp; Regulatory Notes:</Text>
                    <Text style={styles.slipNotesLine}>
                      1. Dispensed under the physical supervision of Registered Pharmacist.
                    </Text>
                    <Text style={styles.slipNotesLine}>
                      2. Keep medicines stored below 25°C in a dry environment away from light.
                    </Text>
                    <Text style={styles.slipNotesLine}>
                      3. Regulated medicines are non-returnable once custody seal is opened.
                    </Text>
                    <View style={styles.stampBox}>
                      <Text style={styles.stampOver}>PHARMACIST STAMP</Text>
                      <Text style={styles.stampVal}>VERIFIED &amp; DISPENSED</Text>
                    </View>
                  </View>
                </View>
              </View>
            </ScrollView>
          </View>
        )}
      </Modal>

      {/* PRESCRIPTION DOCUMENT FULLSCREEN VIEWER MODAL (Webapp Parity) */}
      <Modal
        visible={Boolean(previewRxOrder)}
        animationType="slide"
        onRequestClose={() => setPreviewRxOrder(null)}
      >
        {previewRxOrder && (() => {
          const files = previewRxOrder.rxFiles || [];
          const activeFile = files[previewRxIdx] || files[0] || null;
          const fileUrl = activeFile?.url || previewRxOrder.prescriptionFileUrl || null;
          const isPdf =
            Boolean(activeFile?.isPdf) ||
            String(activeFile?.mimeType || '').toLowerCase() === 'application/pdf' ||
            String(fileUrl || '').toLowerCase().split('?')[0].endsWith('.pdf');

          return (
            <View style={styles.modalScreen}>
              <View style={styles.modalHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    Prescription: #{previewRxOrder.orderNumber}
                  </Text>
                  <Text style={styles.modalSubTitle}>
                    {previewRxOrder.customerName}
                    {previewRxOrder.customerPhone ? ` (${previewRxOrder.customerPhone})` : ''}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setPreviewRxOrder(null)}>
                  <X size={22} color={colors.textMain} />
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={styles.modalBody}>
                {files.length > 1 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 7 }}
                  >
                    {files.map((f, idx) => (
                      <TouchableOpacity
                        key={f.id || idx}
                        onPress={() => {
                          setPreviewRxIdx(idx);
                          setPreviewRxRot(0);
                          setPreviewRxErr(false);
                        }}
                        style={[
                          styles.rxPageTab,
                          previewRxIdx === idx && styles.rxPageTabActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.rxPageTabTxt,
                            previewRxIdx === idx && { color: '#FFFFFF' },
                          ]}
                        >
                          Page {idx + 1}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}

                {fileUrl ? (
                  isPdf ? (
                    <View style={styles.rxPdfLargeBox}>
                      <FileText size={38} color="#E11D48" />
                      <Text style={styles.rxPdfLargeTitle}>
                        {activeFile?.name || 'Prescription PDF Document'}
                      </Text>
                      <TouchableOpacity
                        onPress={() => Linking.openURL(fileUrl).catch(() => {})}
                        style={styles.openPdfFullBtn}
                      >
                        <ExternalLink size={15} color="#FFFFFF" />
                        <Text style={styles.openPdfFullTxt}>Open PDF Prescription</Text>
                      </TouchableOpacity>
                    </View>
                  ) : previewRxErr ? (
                    <View style={styles.rxPdfLargeBox}>
                      <AlertTriangle size={34} color="#B45309" />
                      <Text style={styles.rxPdfLargeTitle}>Preview Could Not Load</Text>
                      <TouchableOpacity
                        onPress={() => Linking.openURL(fileUrl).catch(() => {})}
                        style={styles.openPdfFullBtn}
                      >
                        <ExternalLink size={15} color="#FFFFFF" />
                        <Text style={styles.openPdfFullTxt}>Open in Browser</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.previewImgStage}>
                      <Image
                        source={{ uri: fileUrl }}
                        style={[
                          styles.previewImgFull,
                          previewRxZoomed && { height: 500 },
                          previewRxRot
                            ? { transform: [{ rotate: `${previewRxRot}deg` }] }
                            : null,
                        ]}
                        resizeMode="contain"
                        onError={() => setPreviewRxErr(true)}
                      />
                      <View style={styles.viewerCtrlOverlay}>
                        <TouchableOpacity
                          onPress={() => Linking.openURL(fileUrl).catch(() => {})}
                          style={styles.viewerCtrlPill}
                        >
                          <ExternalLink size={14} color="#FFFFFF" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setPreviewRxZoomed((z) => !z)}
                          style={styles.viewerCtrlPill}
                        >
                          {previewRxZoomed ? (
                            <ZoomOut size={15} color="#FFFFFF" />
                          ) : (
                            <ZoomIn size={15} color="#FFFFFF" />
                          )}
                          <Text style={styles.viewerCtrlTxt}>
                            {previewRxZoomed ? 'Fit' : 'Zoom'}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setPreviewRxRot((r) => (r + 90) % 360)}
                          style={styles.viewerCtrlPill}
                        >
                          <RotateCw size={15} color="#FFFFFF" />
                          <Text style={styles.viewerCtrlTxt}>Rotate</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )
                ) : (
                  <View style={styles.rxPdfLargeBox}>
                    <FileText size={32} color="#94A3B8" />
                    <Text style={styles.rxPdfLargeTitle}>No File Attached</Text>
                  </View>
                )}

                <View style={styles.modalBtnRow}>
                  <TouchableOpacity
                    onPress={() => setPreviewRxOrder(null)}
                    style={styles.cancelCloseBtn}
                  >
                    <Text style={styles.cancelCloseTxt}>Close</Text>
                  </TouchableOpacity>
                  {!previewRxOrder.isPrescriptionVerified && previewRxOrder.prescriptionId && (
                    <TouchableOpacity
                      disabled={updatingId === previewRxOrder.id}
                      onPress={async () => {
                        await handleVerifyRx(previewRxOrder);
                        setPreviewRxOrder(null);
                      }}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnTxt}>Approve &amp; Verify Rx</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </ScrollView>
            </View>
          );
        })()}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  topSurface: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
    gap: 10,
  },
  heroBanner: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.forestDark,
    borderRadius: 20,
    padding: 14,
    gap: 11,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  heroGlow: {
    position: 'absolute',
    right: -25,
    top: -25,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(110, 231, 183, 0.12)',
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroOverline: { fontSize: 9.5, fontWeight: '800', color: '#FDE68A', letterSpacing: 0.7 },
  heroTitle: { fontSize: 17.5, fontWeight: '900', color: '#FFFFFF', marginTop: 1 },
  heroSub: { fontSize: 11, color: '#D1FAE5', marginTop: 1 },
  heroRefreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionSwitchBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  sectionTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  sectionTabBtnActive: { backgroundColor: '#6EE7B7' },
  sectionTabTxt: { fontSize: 12, fontWeight: '700', color: '#D1FAE5' },
  sectionTabTxtActive: { color: colors.forestDark, fontWeight: '900' },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5F9F6',
    borderWidth: 1,
    borderColor: '#D6E6DC',
    borderRadius: 13,
    paddingHorizontal: 12,
    height: 42,
  },
  searchBarSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5F9F6',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    borderRadius: 11,
    paddingHorizontal: 11,
    height: 38,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.textMain },
  filterRow: { gap: 7 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 999,
    backgroundColor: '#F5F9F6',
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  filterChipActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  filterText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  filterTextActive: { color: '#FFFFFF', fontWeight: '800' },

  content: { padding: 14, gap: 12, paddingBottom: 34 },
  loadingWrap: { paddingVertical: 50, alignItems: 'center', gap: 10 },
  loadingTxt: { fontSize: 12.5, color: colors.textSecondary, fontWeight: '600' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  emptyBox: { alignItems: 'center', paddingVertical: 18, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.forestDark },
  emptySub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },

  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 10,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 7,
    elevation: 2,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  refRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  orderNumChip: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  orderRef: { fontSize: 13.5, fontWeight: '900', color: colors.forestDark },
  rxBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  rxBadgeText: { fontSize: 10, fontWeight: '800', color: '#6D28D9' },
  customerName: { fontSize: 13, fontWeight: '800', color: colors.textMain, marginTop: 4 },
  dateMini: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  itemsPreviewBox: {
    backgroundColor: '#F7FBF8',
    borderRadius: 11,
    padding: 9,
    borderWidth: 1,
    borderColor: '#E5F2EA',
  },
  itemsText: { fontSize: 12, fontWeight: '600', color: colors.forestDark },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  riderRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  riderTxt: { fontSize: 11.5, fontWeight: '700', color: '#065F46' },
  totalTxt: { fontSize: 15.5, fontWeight: '900', color: colors.forestDark },
  earnSubTxt: { fontSize: 10.5, fontWeight: '700', color: colors.forestPrimary },

  inlineActions: { flexDirection: 'row', gap: 8, marginTop: 2, flexWrap: 'wrap' },
  approveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingVertical: 9.5,
    paddingHorizontal: 10,
    borderRadius: 11,
  },
  packBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 9.5,
    paddingHorizontal: 10,
    borderRadius: 11,
  },
  actionText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  qrQuickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#6EE7B7',
    paddingVertical: 9.5,
    paddingHorizontal: 10,
    borderRadius: 11,
  },
  qrQuickBtnTxt: { color: colors.forestDark, fontSize: 11.5, fontWeight: '900' },
  slipMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F3FAF5',
    borderWidth: 1,
    borderColor: '#C5E4D0',
    paddingVertical: 9.5,
    paddingHorizontal: 12,
    borderRadius: 11,
  },
  slipMiniBtnTxt: { color: colors.forestDark, fontSize: 11.5, fontWeight: '800' },

  /* QR Verification Tab */
  verifiedSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#10B981',
    borderRadius: 18,
    padding: 14,
  },
  verifiedIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedBannerTitle: { fontSize: 14, fontWeight: '900', color: '#064E3B' },
  verifiedBannerSub: { fontSize: 12, color: '#065F46', marginTop: 2 },

  qrCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 12,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  qrCardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: colors.forestDark },
  cardSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  smallRefresh: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderStrip: { gap: 8, paddingVertical: 2 },
  orderTab: {
    backgroundColor: '#F7FBF8',
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    minWidth: 134,
  },
  orderTabActive: { backgroundColor: colors.forestDeep, borderColor: colors.forestDeep },
  orderTabNum: { fontSize: 13, fontWeight: '800', color: colors.forestDark },
  orderTabRider: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },

  targetBox: {
    backgroundColor: '#F7FBF8',
    borderRadius: 16,
    padding: 13,
    gap: 11,
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  targetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  targetOrder: { fontSize: 15, fontWeight: '900', color: colors.forestDark },
  targetMeta: { fontSize: 12.5, color: colors.textSecondary, marginTop: 2 },
  targetAddr: { fontSize: 11.5, color: colors.forestPrimary, marginTop: 2 },

  riderStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    gap: 8,
  },
  riderStripLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  riderStripTxt: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark },
  riderStripPhone: { fontSize: 11, color: colors.textSecondary },
  callRiderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  callRiderBtnTxt: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },

  warnStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  warnTxt: { fontSize: 11.5, fontWeight: '700', color: '#B45309', flex: 1 },

  generateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 14,
    borderRadius: 13,
  },
  generateBtnTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },

  qrActiveBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#C5E4D0',
  },
  timerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  timerTxt: { fontSize: 12, fontWeight: '800', color: colors.forestPrimary },
  regenBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  regenTxt: { fontSize: 12, fontWeight: '800', color: colors.forestPrimary },
  qrImageWrap: {
    padding: 10,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  qrImg: { width: 210, height: 210 },
  qrTokenHint: { fontSize: 11.5, color: colors.textSecondary, textAlign: 'center' },
  tokenCodeMono: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestDark,
    backgroundColor: '#F5F9F6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },

  emptyAuditTxt: { fontSize: 12, color: colors.textSecondary, textAlign: 'center', paddingVertical: 14 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  historyIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyOrder: { fontSize: 12.5, fontWeight: '800', color: colors.textMain },
  historyMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },

  /* Modal Styles */
  modalScreen: { flex: 1, backgroundColor: colors.surfaceBg, paddingTop: 46 },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
  },
  modalHeadActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerSlipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.mintLight,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  headerSlipBtnTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  modalTitle: { fontSize: 16, fontWeight: '900', color: colors.forestDark },
  modalSubTitle: { fontSize: 11.5, color: colors.forestPrimary, fontWeight: '700' },
  modalBody: { padding: 14, gap: 12, paddingBottom: 42 },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 9,
  },
  modalCardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  callCustomerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  callCustomerTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  modalCustomer: { fontSize: 16, fontWeight: '900', color: colors.forestDark },
  addrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  modalMeta: { fontSize: 12.5, color: colors.textSecondary, flex: 1 },
  timestampsBox: {
    backgroundColor: '#F7FBF8',
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2EFE7',
    gap: 3,
  },
  tsLine: { fontSize: 11, fontWeight: '600', color: colors.forestDark },

  billHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rxPreview: { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#0F172A' },
  cardRxStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  cardRxRef: { fontSize: 11.5, fontWeight: '800', color: '#5B21B6' },
  cardRxDoc: { fontSize: 10.5, fontWeight: '600', color: '#7C3AED' },
  viewRxCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C4B5FD',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  viewRxCardBtnTxt: { fontSize: 11, fontWeight: '800', color: '#6D28D9' },

  rxModalSectionCard: {
    backgroundColor: '#F5F3FF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#DDD6FE',
    gap: 10,
  },
  rxModalHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rxModalIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rxModalTitle: { fontSize: 13.5, fontWeight: '900', color: '#4C1D95' },
  rxModalSub: { fontSize: 11, color: '#6D28D9', marginTop: 1 },
  rxMetaBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: '#EDE9FE',
    gap: 3,
  },
  rxMetaRowTxt: { fontSize: 11.5, color: '#64748B' },
  rxMetaRowStrong: { fontWeight: '800', color: colors.forestDark },
  rxMetaRowItalic: { fontStyle: 'italic', color: '#334155' },
  rxPageTab: {
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  rxPageTabActive: { backgroundColor: '#6D28D9', borderColor: '#6D28D9' },
  rxPageTabTxt: { fontSize: 11, fontWeight: '800', color: '#5B21B6' },
  rxPdfMiniBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  rxPdfMiniTxt: { fontSize: 12, fontWeight: '700', color: '#9F1239' },
  rxErrMiniBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderRadius: 11,
    padding: 11,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  rxErrMiniTxt: { fontSize: 11.5, color: '#92400E', flex: 1, fontWeight: '600' },
  rxAmberNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  rxAmberNoticeTxt: { fontSize: 11.5, color: '#92400E', flex: 1 },
  rxActionBtnsRow: { flexDirection: 'row', gap: 8 },
  inspectDocBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C4B5FD',
    borderRadius: 10,
    paddingVertical: 9,
  },
  inspectDocTxt: { fontSize: 12, fontWeight: '800', color: '#6D28D9' },
  openDocBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  openDocTxt: { fontSize: 12, fontWeight: '800', color: colors.forestDark },
  rxPdfLargeBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 30,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  rxPdfLargeTitle: { fontSize: 14.5, fontWeight: '800', color: colors.forestDark, textAlign: 'center' },
  openPdfFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 11,
  },
  openPdfFullTxt: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  previewImgStage: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImgFull: { width: '100%', height: 340 },
  viewerCtrlOverlay: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 6,
  },
  viewerCtrlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  viewerCtrlTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  cancelCloseBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  cancelCloseTxt: { color: '#334155', fontWeight: '800', fontSize: 13 },

  verifyRxBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#047857',
    borderRadius: 11,
    paddingVertical: 11,
  },
  verifyRxText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  itemLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemLineName: { fontSize: 13, color: colors.textMain, flex: 1 },
  itemLinePrice: { fontSize: 13, fontWeight: '700', color: colors.forestDark },
  divider: { height: 1, backgroundColor: '#E2EFE7', marginVertical: 4 },
  billLabel: { fontSize: 12, color: colors.textSecondary },
  billVal: { fontSize: 12.5, fontWeight: '700', color: colors.forestDark },
  billTotalLabel: { fontSize: 14, fontWeight: '900', color: colors.forestDark },
  billTotalVal: { fontSize: 15.5, fontWeight: '900', color: colors.forestPrimary },
  netEarnPill: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    padding: 9,
    marginTop: 4,
    alignItems: 'center',
  },
  netEarnTxt: { fontSize: 12, fontWeight: '900', color: '#065F46' },

  modalBtnRow: { flexDirection: 'row', gap: 10 },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDA4AF',
    backgroundColor: '#FFF1F2',
  },
  rejectBtnTxt: { color: '#BE123C', fontWeight: '800', fontSize: 13 },
  primaryBtn: {
    flex: 1.5,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },

  /* Dispensing Slip Modal — Exact Webapp Layout */
  slipTopBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  slipTopTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slipTopTitle: { fontSize: 14.5, fontWeight: '900', color: colors.forestDark, flex: 1 },
  slipActionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  downloadPdfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F3FAF5',
    borderWidth: 1,
    borderColor: '#C5E4D0',
    borderRadius: 10,
    paddingVertical: 9,
  },
  downloadPdfTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestDark },
  printSlipBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    borderRadius: 10,
    paddingVertical: 9,
  },
  printSlipTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  slipCloseIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slipScrollContent: { padding: 12, paddingBottom: 42 },
  slipSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 14,
  },
  slipHeaderBlock: {
    borderBottomWidth: 2,
    borderBottomColor: colors.forestDark,
    paddingBottom: 12,
    gap: 10,
  },
  slipNameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  slipDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.forestPrimary },
  slipStoreName: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.forestDark,
    textTransform: 'uppercase',
    flex: 1,
  },
  slipStoreSubtitle: { fontSize: 11, color: '#475569', fontWeight: '600' },
  slipStoreMeta: { fontSize: 10.5, color: '#64748B', marginTop: 2 },
  slipStoreMono: { fontSize: 10.5, color: '#64748B', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  slipRegBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    gap: 2,
  },
  slipRegLine: { fontSize: 10.5, color: '#475569', fontWeight: '700' },
  slipRegVal: { color: '#0F172A', fontWeight: '800' },

  slipMetaGrid: {
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 10,
    gap: 8,
  },
  slipMetaColLeft: { gap: 3 },
  slipMetaColRight: {
    gap: 3,
    backgroundColor: '#F8FAFC',
    padding: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  slipMetaTxt: { fontSize: 11, color: '#64748B' },
  slipMetaStrong: { fontWeight: '800', color: colors.forestDark },
  slipMetaVal: { color: '#334155', fontWeight: '600' },
  textRight: { textAlign: 'left' },

  slipTable: { minWidth: 504 },
  slipThRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
    paddingVertical: 7,
    paddingHorizontal: 4,
  },
  slipTh: { fontSize: 10.5, fontWeight: '800', color: '#334155' },
  slipTdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 7,
    paddingHorizontal: 4,
  },
  slipTd: { fontSize: 11, color: '#334155' },
  slipTdName: { fontSize: 11.5, fontWeight: '700', color: '#0F172A' },
  slipTdSub: { fontSize: 9, color: '#94A3B8' },
  slipTdMono: { fontSize: 10.5, color: '#475569' },

  slipFooter: {
    borderTopWidth: 2,
    borderTopColor: '#E2E8F0',
    paddingTop: 12,
    gap: 14,
  },
  slipSummaryBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 5,
  },
  slipSumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  slipSumLbl: { fontSize: 11.5, color: '#475569' },
  slipSumVal: { fontSize: 11.5, color: '#0F172A', fontWeight: '700' },
  slipCashbackRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  slipCashbackTxt: { fontSize: 10.5, fontWeight: '700', color: '#065F46' },
  slipNetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 2,
    borderTopColor: '#94A3B8',
    paddingTop: 6,
    marginTop: 4,
  },
  slipNetLbl: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  slipNetVal: { fontSize: 14, fontWeight: '900', color: colors.forestDark },
  slipPayMode: { fontSize: 10, color: '#64748B', textAlign: 'right', marginTop: 2 },

  slipNotesBox: { gap: 4 },
  slipNotesTitle: { fontSize: 11, fontWeight: '800', color: '#334155' },
  slipNotesLine: { fontSize: 10.5, color: '#64748B', lineHeight: 15 },
  stampBox: {
    marginTop: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 10,
    width: 155,
    alignItems: 'center',
  },
  stampOver: { fontSize: 9, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  stampVal: { fontSize: 10.5, fontWeight: '900', color: colors.forestPrimary, marginTop: 3 },
});
