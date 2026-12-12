import apiClient from './client';

export const normalizeDelivery = (del) => {
  if (!del) return null;
  const o = del.order || {};
  const addr = o.deliveryAddress || {};
  const fullAddress =
    [addr.line1, addr.area, addr.city, addr.pincode].filter(Boolean).join(', ') ||
    'Customer Delivery Address';
  const qrToken =
    del.pickupQr?.qrToken ||
    del.batch?.pickupQrs?.[0]?.qrToken ||
    del.qrToken ||
    o.pickupQrCode ||
    o.id;

  const orderStatus = String(o.status || del.status || 'ASSIGNED').toUpperCase();
  const delStatus = String(del.status || 'ASSIGNED').toUpperCase();

  let uiStage = 'ASSIGNED';
  if (orderStatus === 'DELIVERED' || delStatus === 'DELIVERED') {
    uiStage = 'DELIVERED';
  } else if (
    ['OUT_FOR_DELIVERY', 'SHIPPED', 'PICKED_UP', 'ARRIVED'].includes(orderStatus) ||
    ['PICKED_UP', 'ARRIVED'].includes(delStatus)
  ) {
    uiStage = 'IN_TRANSIT';
  }

  return {
    id: del.id,
    deliveryId: del.id,
    orderId: o.id || del.orderId,
    orderNumber: o.orderNumber || o.id || del.id,
    status: orderStatus,
    deliveryStatus: uiStage,
    rawDeliveryStatus: delStatus,
    pickupStatus: uiStage === 'ASSIGNED' ? 'PENDING_PICKUP' : 'PICKED_UP',
    orderAmount: Number(((o.totalPaise || 0) / 100).toFixed(2)),
    riderEarnings: Number(((del.earningPaise || 3000) / 100).toFixed(0)),
    paymentMethod: o.paymentMethod || 'COD',
    paymentStatus: o.paymentStatus || 'PENDING',
    customerName: addr.fullName || o.patient?.fullName || 'Customer',
    customerPhone: addr.phone || o.patient?.phone || '',
    dropoffAddress: fullAddress,
    area: addr.area || addr.city || '',
    deliveryInstructions: addr.instructions || addr.landmark || '',
    pickupPharmacy: o.pharmacy?.name || 'Partner Pharmacy',
    pickupAddress: [o.pharmacy?.line1, o.pharmacy?.city].filter(Boolean).join(', ') || '',
    pickupPhone: o.pharmacy?.phone || '',
    pickupQrToken: qrToken,
    deliveredAt: del.deliveredAt || o.deliveredAt || o.updatedAt || del.createdAt,
    createdAt: del.createdAt || o.placedAt,
    items: (o.items || []).map((it) => ({
      id: it.id,
      name: it.nameSnapshot || it.name || 'Medicine',
      quantity: it.quantity || 1,
      price: (it.unitPricePaise || it.mrpPaise || 0) / 100,
    })),
  };
};

export const riderService = {
  /**
   * Fetch rider's assigned & completed deliveries
   * GET /api/v1/deliveries/my
   */
  async getDeliveries() {
    const res = await apiClient.get('/deliveries/my');
    const raw = res.data?.data || res.data || [];
    const list = Array.isArray(raw) ? raw : raw?.deliveries || [];
    return list.map(normalizeDelivery).filter(Boolean);
  },

  /**
   * Scan pharmacy pickup QR token
   * POST /api/v1/deliveries/pickup-qr/scan
   */
  async scanPickupQr(qrToken) {
    const res = await apiClient.post('/deliveries/pickup-qr/scan', {
      qrToken: String(qrToken || '').trim(),
    });
    return res.data?.data || res.data;
  },

  /**
   * Mark arrived at customer dropoff location
   * POST /api/v1/deliveries/:deliveryId/arrived
   */
  async markArrived(deliveryId) {
    const res = await apiClient.post(`/deliveries/${deliveryId}/arrived`);
    return res.data?.data || res.data;
  },

  /**
   * Complete delivery with customer OTP & payment mode (COD | UPI)
   * POST /api/v1/deliveries/:deliveryId/complete
   */
  async completeDelivery(deliveryId, otp, paymentMethod = 'COD') {
    const res = await apiClient.post(`/deliveries/${deliveryId}/complete`, {
      otp: String(otp || '').trim(),
      paymentMethod: String(paymentMethod || 'COD').toUpperCase(),
    });
    return res.data?.data || res.data;
  },

  /**
   * Get rider COD cash in hand, collections & deposit slips
   * GET /api/v1/cash/my
   */
  async getCashSummary() {
    const res = await apiClient.get('/cash/my');
    return res.data?.data || res.data || { cashInHand: 0, collections: [], deposits: [] };
  },

  /**
   * Submit COD cash handover remittance deposit
   * POST /api/v1/cash/deposits
   */
  async submitCashDeposit({ amount, method = 'CASH_HANDOVER', referenceNo }) {
    const num = Number(amount);
    const res = await apiClient.post('/cash/deposits', {
      amount: num,
      amountPaise: Math.round(num * 100),
      method,
      referenceNo: referenceNo || 'Hub Cash Depot Remittance',
    });
    return res.data?.data || res.data;
  },

  /**
   * Get rider wallet & ledger transactions
   * GET /api/v1/wallet/my
   */
  async getWallet() {
    const res = await apiClient.get('/wallet/my');
    return res.data?.data || res.data || { balancePaise: 0, heldBalancePaise: 0, transactions: [] };
  },

  /**
   * List rider withdrawal requests
   * GET /api/v1/wallet/withdrawals
   */
  async getWithdrawals() {
    const res = await apiClient.get('/wallet/withdrawals');
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Request payout withdrawal
   * POST /api/v1/wallet/withdrawals
   */
  async requestWithdrawal({ amount, method = 'UPI', upiId, note }) {
    const num = Number(amount);
    const res = await apiClient.post('/wallet/withdrawals', {
      amount: num,
      amountPaise: Math.round(num * 100),
      payoutDetails: {
        method,
        ...(upiId ? { upiId: upiId.trim() } : {}),
        ...(note ? { note: note.trim() } : {}),
      },
    });
    return res.data?.data || res.data;
  },

  async uploadProfileImage(uri, fileName) {
    const cleanUri = String(uri || '').trim();
    if (!cleanUri) throw new Error('Image URI is required');
    const extMatch = cleanUri.match(/\.(png|jpg|jpeg|webp)$/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

    const formData = new FormData();
    formData.append('file', {
      uri: cleanUri,
      name: `${(fileName || `rider-${Date.now()}`).replace(/[^a-z0-9-_]/gi, '-')}.${ext}`,
      type: mimeType,
    });
    formData.append('folder', 'rider');
    if (fileName) formData.append('fileName', fileName);

    const res = await apiClient.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data?.url ?? res.data?.url ?? '';
  },

  async cancelOrder(orderId, cancelReason) {
    const res = await apiClient.patch(`/orders/${orderId}/cancel`, {
      ...(cancelReason ? { cancelReason } : {}),
    });
    return res.data?.data || res.data;
  },
};

export default riderService;
