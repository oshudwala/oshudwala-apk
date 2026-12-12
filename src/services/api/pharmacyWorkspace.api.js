import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import apiClient, { storage, STORAGE_KEYS } from './client';
import APP_CONFIG from '../../constants/config';
import { reviewPrescription } from './prescriptionService';

const PHARMACY_STATUS_PREFIX = 'oshud_pharmacy_status_';

export const PACKAGING_FEE = 6;

export function calculatePlatformFee(finalMedicineAmount) {
  const amount = Number(finalMedicineAmount) || 0;
  if (amount <= 0) return 0;
  if (amount < 1000) return 9;
  if (amount < 2000) return 12;
  if (amount < 3000) return 15;
  if (amount < 4000) return 20;
  if (amount < 5000) return 25;
  return 30;
}

export function calculateDeliveryFee(finalMedicineAmount, isPickup = false) {
  if (isPickup) return 0;
  const amount = Number(finalMedicineAmount) || 0;
  if (amount <= 0) return 0;
  return amount <= 499 ? 30 : 0;
}

const CLOUDINARY_CLOUD_NAME =
  process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || 'hnqmsca4';

const getApiOrigin = () => {
  const base = String(APP_CONFIG.API_BASE_URL || '');
  return base.replace(/\/api\/v\d+\/?$/i, '').replace(/\/+$/, '');
};

export const resolvePrescriptionFileUrl = (fileOrString) => {
  if (!fileOrString) return '';
  if (typeof fileOrString === 'string') {
    const rawStr = fileOrString.trim();
    if (!rawStr) return '';
    if (
      /^https?:\/\//i.test(rawStr) ||
      rawStr.startsWith('data:') ||
      rawStr.startsWith('blob:') ||
      rawStr.startsWith('file:')
    ) {
      return rawStr;
    }
    if (rawStr.startsWith('/')) {
      return `${getApiOrigin()}${rawStr}`;
    }
    return `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/${rawStr}`;
  }

  const raw = String(
    fileOrString.url || fileOrString.fileUrl || fileOrString.storageKey || ''
  ).trim();
  if (!raw) return '';

  if (
    /^https?:\/\//i.test(raw) ||
    raw.startsWith('data:') ||
    raw.startsWith('blob:') ||
    raw.startsWith('file:')
  ) {
    return raw;
  }
  if (raw.startsWith('/')) {
    return `${getApiOrigin()}${raw}`;
  }
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/${raw}`;
};

export const resolvePrescriptionFiles = (filesInput, fallbackUrl = '') => {
  const list = Array.isArray(filesInput) ? filesInput : [];
  const normalized = list
    .map((f, idx) => {
      const url = resolvePrescriptionFileUrl(f);
      if (!url) return null;
      const mimeType = typeof f === 'object' ? f?.mimeType || '' : '';
      const isPdf =
        mimeType === 'application/pdf' ||
        url.toLowerCase().split('?')[0].endsWith('.pdf') ||
        url.startsWith('data:application/pdf');
      return {
        id: (typeof f === 'object' && f?.id) || `rx-file-${idx}`,
        url,
        mimeType: mimeType || (isPdf ? 'application/pdf' : 'image/jpeg'),
        isPdf,
        name:
          (typeof f === 'object' && (f?.name || f?.fileName)) ||
          `Document ${idx + 1}${isPdf ? '.pdf' : ''}`,
        sizeBytes: typeof f === 'object' ? f?.sizeBytes || null : null,
      };
    })
    .filter(Boolean);

  if (normalized.length === 0 && fallbackUrl) {
    const resolvedFallback = resolvePrescriptionFileUrl(fallbackUrl);
    if (resolvedFallback) {
      const isPdf =
        resolvedFallback.toLowerCase().split('?')[0].endsWith('.pdf') ||
        resolvedFallback.startsWith('data:application/pdf');
      normalized.push({
        id: 'rx-file-0',
        url: resolvedFallback,
        mimeType: isPdf ? 'application/pdf' : 'image/jpeg',
        isPdf,
        name: isPdf ? 'Document 1.pdf' : 'Document 1',
        sizeBytes: null,
      });
    }
  }

  return normalized;
};

const parseDeliveryObject = (val) => {
  if (!val) return {};
  if (typeof val === 'object') return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return parsed && typeof parsed === 'object' ? parsed : { line1: val };
    } catch {
      return { line1: val };
    }
  }
  return {};
};

const formatAddressParts = (deliv = {}) => {
  const parts = [
    deliv.line1 || deliv.address,
    deliv.line2,
    deliv.area,
    deliv.landmark ? `Near ${deliv.landmark}` : '',
    deliv.city,
    deliv.state,
    deliv.pincode,
  ]
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  return parts.join(', ');
};

const normalizeOrder = (bo) => {
  const prescriptionObj = bo.prescription || null;
  const deliv = parseDeliveryObject(bo.deliveryAddress || prescriptionObj?.deliveryAddress);

  const isPickup =
    bo.deliveryType === 'PICKUP' ||
    deliv.deliveryType === 'PICKUP' ||
    bo.paymentMethod === 'IN_STORE_COUNTER' ||
    deliv.area === 'In-Store Counter';

  const deliveryType = bo.deliveryType || deliv.deliveryType || (isPickup ? 'PICKUP' : 'DELIVERY');

  const subtotal = Number(
    bo.subtotal ?? (bo.subtotalPaise != null ? Number(bo.subtotalPaise) / 100 : 0)
  );
  const discount = Number(
    bo.discount ??
      (bo.couponDiscountPaise != null
        ? Number(bo.couponDiscountPaise) / 100
        : bo.discountPaise != null
        ? Number(bo.discountPaise) / 100
        : 0)
  );

  let coinDiscount = Number(
    bo.coinDiscount ??
      (bo.coinDiscountPaise != null
        ? Number(bo.coinDiscountPaise) / 100
        : deliv.coinDiscount != null
        ? Number(deliv.coinDiscount)
        : 0)
  );

  const packagingFee = Number(
    bo.packagingFee ??
      bo.packageFee ??
      deliv.packagingFee ??
      (bo.packagingFeePaise != null
        ? Number(bo.packagingFeePaise) / 100
        : subtotal > 0
        ? PACKAGING_FEE
        : 0)
  );

  const finalMedicineAmount = Number(
    bo.finalMedicineAmount ?? Math.max(0, subtotal - discount)
  );

  const platformFee = Number(
    bo.platformFee ??
      deliv.platformFee ??
      (bo.platformFeePaise != null
        ? Number(bo.platformFeePaise) / 100
        : subtotal > 0
        ? calculatePlatformFee(finalMedicineAmount)
        : 0)
  );

  const deliveryFee = Number(
    bo.deliveryFee ??
      (bo.deliveryFeePaise != null
        ? Number(bo.deliveryFeePaise) / 100
        : isPickup
        ? 0
        : subtotal > 0
        ? calculateDeliveryFee(finalMedicineAmount, false)
        : 0)
  );

  let total = Number(
    bo.total ??
      (bo.totalPaise != null
        ? Number(bo.totalPaise) / 100
        : Math.max(0, finalMedicineAmount + packagingFee + platformFee + deliveryFee - coinDiscount))
  );

  const preCoinTotal = Math.max(0, finalMedicineAmount + packagingFee + platformFee + deliveryFee);
  const rawDiff = Number((preCoinTotal - total).toFixed(2));
  if (coinDiscount <= 0 && total > 0 && rawDiff >= 0.01 && rawDiff <= finalMedicineAmount + 0.01) {
    coinDiscount = rawDiff;
  }

  const coinsUsed = Number(
    bo.coinsUsed || bo.coinDiscountPaise || deliv.coinsUsed || Math.round(coinDiscount * 100) || 0
  );

  const prescriptionId = bo.prescriptionId || prescriptionObj?.id || null;
  const rxFiles = resolvePrescriptionFiles(
    prescriptionObj?.files || bo.rxFiles || bo.prescriptionFiles,
    bo.prescriptionFileUrl || prescriptionObj?.fileUrl || ''
  );
  const prescriptionFileUrl =
    rxFiles[0]?.url || resolvePrescriptionFileUrl(prescriptionObj?.fileUrl) || null;

  const itemsList = (bo.items || []).map((it) => {
    const qty = Number(it.quantity || it.qty || 1);
    const price =
      it.unitPricePaise != null && Number(it.unitPricePaise) > 0
        ? Number(it.unitPricePaise) / 100
        : it.mrpPaise != null && Number(it.mrpPaise) > 0
        ? Number(it.mrpPaise) / 100
        : Number(it.price || it.unitPrice || 0);
    return {
      id: it.id || it.productId,
      productId: it.productId,
      name: it.nameSnapshot || it.name || it.product?.name || 'Prescribed Medicine',
      qty,
      quantity: qty,
      price,
      unitPrice: price,
      lineTotal: Number(it.lineTotal ?? price * qty),
      batch: it.batch || '',
      expiry: it.expiry || '',
      form: it.form || 'Prescribed Pack',
      requiresPrescription: Boolean(it.requiresPrescription),
      prescriptionVerified: Boolean(it.prescriptionVerified),
    };
  });

  const hasPrescription = Boolean(
    bo.hasPrescription ??
      (prescriptionId || prescriptionObj || itemsList.some((it) => it.requiresPrescription))
  );
  const isPrescriptionVerified = Boolean(
    prescriptionObj?.status === 'VERIFIED' ||
      (hasPrescription &&
        itemsList.length > 0 &&
        itemsList.every((it) => !it.requiresPrescription || it.prescriptionVerified))
  );

  const deliveryRider = bo.delivery?.rider || bo.rider || bo.assignedRider || null;
  const assignedRider = deliveryRider
    ? {
        id: deliveryRider.id || deliveryRider.userId,
        name:
          deliveryRider.user?.fullName ||
          deliveryRider.fullName ||
          deliveryRider.name ||
          'Assigned Rider',
        phone: deliveryRider.user?.phone || deliveryRider.phone || '',
      }
    : null;

  const pharm = bo.pharmacy || null;
  const pharmacyAddress =
    bo.pharmacyAddress ||
    [pharm?.line1, pharm?.line2, pharm?.city, pharm?.state, pharm?.pincode]
      .filter(Boolean)
      .join(', ') ||
    '';

  return {
    id: bo.id,
    backendId: bo.id,
    orderNumber: bo.orderNumber || bo.id,
    status: bo.status || 'PENDING_PHARMACY_REVIEW',
    placedAt: bo.placedAt || bo.createdAt || null,
    createdAt: bo.placedAt || bo.createdAt || new Date().toISOString(),
    acceptedAt: bo.acceptedAt || null,
    readyAt: bo.readyAt || null,
    pickedUpAt: bo.pickedUpAt || null,
    deliveredAt: bo.deliveredAt || null,
    customerName:
      bo.customerName || deliv.fullName || bo.patient?.fullName || 'Walk-in Customer',
    customerPhone: bo.customerPhone || deliv.phone || bo.patient?.phone || '',
    deliveryType,
    address: bo.address || formatAddressParts(deliv) || deliv.line1 || '',
    area: bo.area || deliv.area || '',
    landmark: bo.landmark || deliv.landmark || '',
    city: bo.city || deliv.city || '',
    state: bo.state || deliv.state || '',
    pincode: bo.pincode || deliv.pincode || '',
    pharmacy: pharm,
    pharmacyName: bo.pharmacyName || pharm?.name || '',
    pharmacyAddress,
    pharmacyPhone: bo.pharmacyPhone || pharm?.phone || '',
    pharmacyEmail: bo.pharmacyEmail || pharm?.email || '',
    pharmacyGstin: bo.pharmacyGstin || pharm?.gstin || '',
    pharmacyCode: bo.pharmacyCode || pharm?.pharmacyCode || '',
    pharmacyLicense: bo.pharmacyLicense || pharm?.licenseNumber || '',
    subtotal,
    totalMrp: subtotal,
    discount,
    coinDiscount,
    coinsUsed,
    discountType: bo.discountType || deliv.discountType || 'PERCENT',
    discountValue: Number(bo.discountValue || deliv.discountValue || 0),
    packagingFee,
    packageFee: packagingFee,
    platformFee,
    deliveryFee,
    cashback: Number(bo.cashback || 0),
    finalMedicineAmount,
    netEarning: Number(bo.netEarning ?? finalMedicineAmount),
    total,
    paymentMethod: bo.paymentMethod || 'COD',
    deliveryOtp: bo.deliveryOtp || deliv.deliveryOtp || null,
    pickupQrCode: bo.pickupQrCode || null,
    cancelReason: bo.cancelReason || null,
    cancelledAt: bo.cancelledAt || null,
    cancelledByRole: bo.cancelledByRole || bo._cancelledByRole || null,
    cancelledByLabel: bo.cancelledByLabel || null,
    cancelledByName: bo.cancelledByName || bo._cancelledByName || null,
    assignedRider,
    prescriptionId,
    prescription: prescriptionObj,
    doctorName: bo.doctorName || prescriptionObj?.doctorName || null,
    patientNote: bo.patientNote || prescriptionObj?.patientNote || null,
    hasPrescription,
    prescriptionFileUrl,
    prescriptionStatus:
      prescriptionObj?.status ||
      (hasPrescription ? (isPrescriptionVerified ? 'VERIFIED' : 'PENDING_VERIFICATION') : 'NOT_REQUIRED'),
    isPrescriptionVerified,
    rxFiles,
    items: itemsList,
  };
};

const normalizePrescription = (r) => {
  const deliv = parseDeliveryObject(r.deliveryAddress);
  const rawStatus = String(r.status || 'SUBMITTED').toUpperCase();
  const normalizedStatus = rawStatus === 'SUBMITTED' ? 'PENDING_VERIFICATION' : rawStatus;
  const files = resolvePrescriptionFiles(r.files, r.fileUrl || '');

  return {
    id: r.id,
    prescriptionNumber: r.prescriptionNumber || r.id?.slice(0, 8),
    patientName: deliv.fullName || r.patient?.fullName || 'Patient',
    patientPhone: deliv.phone || r.patient?.phone || '',
    doctorName: r.doctorName || 'Prescribing Doctor',
    patientNote: r.patientNote || '',
    rejectionReason: r.rejectionReason || '',
    deliveryAddress: r.deliveryAddress || null,
    address: formatAddressParts(deliv),
    line1: deliv.line1 || '',
    area: deliv.area || '',
    city: deliv.city || '',
    pincode: deliv.pincode || '',
    status: normalizedStatus,
    rawStatus,
    createdAt: r.createdAt || new Date().toISOString(),
    updatedAt: r.updatedAt || r.createdAt || new Date().toISOString(),
    rejectedAt: normalizedStatus === 'REJECTED' ? r.updatedAt || r.createdAt : null,
    files,
    imageUrl: files[0]?.url || '',
    extractedMedicines: (Array.isArray(r.items) ? r.items : []).map((it) => ({
      id: it.id,
      name: it.nameAsWritten || it.name || 'Prescribed Medicine',
      dosage: it.dosage || '',
      qty: Number(it.quantity || it.qty || 1),
    })),
    items: (Array.isArray(r.items) ? r.items : []).map((it) => ({
      id: it.id,
      name: it.nameAsWritten || it.name || 'Prescribed Medicine',
      dosage: it.dosage || '',
      qty: Number(it.quantity || it.qty || 1),
    })),
  };
};

export const pharmacyWorkspaceApi = {
  async getMyPharmacy() {
    const res = await apiClient.get('/pharmacies/my');
    const raw = res.data?.data ?? res.data;
    if (Array.isArray(raw)) return raw[0] || null;
    if (Array.isArray(raw?.pharmacies)) return raw.pharmacies[0] || null;
    return raw || null;
  },

  async updatePharmacy(id, payload) {
    const res = await apiClient.put(`/pharmacies/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async getPharmacyStatus(pharmacyId) {
    try {
      const val = await AsyncStorage.getItem(`${PHARMACY_STATUS_PREFIX}${pharmacyId || 'current'}`);
      if (val === 'OPEN' || val === 'BUSY' || val === 'CLOSED') return val;
    } catch {}
    return 'OPEN';
  },

  async updatePharmacyStatus(pharmacyId, status) {
    try {
      await AsyncStorage.setItem(`${PHARMACY_STATUS_PREFIX}${pharmacyId || 'current'}`, status);
    } catch {}
    return status;
  },

  async getOrders() {
    const res = await apiClient.get('/orders');
    const raw = res.data?.data ?? res.data ?? [];
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
    return list.map(normalizeOrder);
  },

  async updateOrderStatus(orderId, status, reason) {
    const res = await apiClient.patch(`/orders/${orderId}/status`, {
      status,
      ...(reason ? { reason } : {}),
    });
    return res.data?.data ?? res.data;
  },

  async createWalkInOrder(payload) {
    const res = await apiClient.post('/orders/walk-in', payload);
    const data = res.data?.data ?? res.data;
    return data ? normalizeOrder(data) : null;
  },

  async getPrescriptions(pharmacyId) {
    // Primary call matches Web: GET /prescriptions (resolves pharmacy via staff userId on backend)
    let raw = [];
    try {
      const res = await apiClient.get('/prescriptions');
      const body = res.data?.data ?? res.data ?? [];
      raw = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : [];
      if (raw.length === 0 && pharmacyId) {
        const resByPharm = await apiClient.get(`/prescriptions/pharmacy/${pharmacyId}`);
        const body2 = resByPharm.data?.data ?? resByPharm.data ?? [];
        const list2 = Array.isArray(body2) ? body2 : Array.isArray(body2?.items) ? body2.items : [];
        if (list2.length > 0) raw = list2;
      }
    } catch (primaryErr) {
      if (pharmacyId) {
        const resFallback = await apiClient.get(`/prescriptions/pharmacy/${pharmacyId}`);
        const body = resFallback.data?.data ?? resFallback.data ?? [];
        raw = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : [];
      } else {
        throw primaryErr;
      }
    }
    return raw.map(normalizePrescription);
  },

  async reviewPrescription(id, status, rejectionReason) {
    return reviewPrescription(id, {
      status,
      ...(rejectionReason ? { rejectionReason } : {}),
    });
  },

  async getPickupQr(orderId) {
    const res = await apiClient.get(`/deliveries/order/${orderId}/pickup-qr`);
    return res.data?.data ?? res.data;
  },

  async downloadInvoicePdf(orderId, orderNumber = 'invoice') {
    const cleanNum = String(orderNumber || orderId || 'invoice').replace(/[^a-zA-Z0-9-_]/g, '');
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const res = await apiClient.get(`/orders/${orderId}/invoice.pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Invoice-${cleanNum}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      return true;
    }

    const token =
      (await storage.getItem(STORAGE_KEYS.ACCESS_TOKEN)) ||
      (await storage.getItem('oshud_wala_auth_token')) ||
      '';
    const pdfUrl = `${APP_CONFIG.API_BASE_URL}/orders/${orderId}/invoice.pdf`;
    const targetFile = new File(Paths.cache, `Invoice-${cleanNum}.pdf`);
    const downloaded = await File.downloadFileAsync(pdfUrl, targetFile, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      idempotent: true,
    });

    try {
      await File.preview(downloaded, {
        title: `Invoice-${cleanNum}.pdf`,
        mimeType: 'application/pdf',
      });
    } catch {
      await Share.share({
        title: `Oshud Wala Invoice #${cleanNum}`,
        url: downloaded.uri,
        message: `Oshud Wala Tax Invoice #${cleanNum}`,
      });
    }
    return downloaded.uri;
  },

  async getProducts(params = {}) {
    const res = await apiClient.get('/products', { params });
    const raw = res.data?.data ?? res.data ?? [];
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
    return {
      items: list.map((p) => ({
        id: p.id,
        name: p.name,
        genericName: p.genericName || '',
        manufacturer: p.manufacturer || '',
        packSize: p.packSize || '',
        categoryId: p.categoryId,
        categoryName: p.category?.name || p.categoryName || 'Medicines',
        requiresPrescription: Boolean(p.requiresPrescription),
        mrp: p.mrpPaise != null ? Number(p.mrpPaise) / 100 : Number(p.mrp || p.price || 0),
        isActive: p.isActive !== false,
      })),
      meta: res.data?.meta || raw?.meta || null,
    };
  },

  async getCategories() {
    const res = await apiClient.get('/categories');
    const raw = res.data?.data ?? res.data ?? [];
    return Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
  },

  async getWallet() {
    const res = await apiClient.get('/wallet/my');
    const data = res.data?.data ?? res.data ?? {};
    return {
      balance:
        data.balancePaise != null
          ? Number(data.balancePaise) / 100
          : Number(data.balance || 0),
      currency: data.currency || 'INR',
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
    };
  },

  async getWithdrawals() {
    const res = await apiClient.get('/wallet/withdrawals');
    const raw = res.data?.data ?? res.data ?? [];
    return Array.isArray(raw) ? raw : [];
  },

  async requestWithdrawal(payload) {
    const res = await apiClient.post('/wallet/withdrawals', payload);
    return res.data?.data ?? res.data;
  },
};

export default pharmacyWorkspaceApi;
