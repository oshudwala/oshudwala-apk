import apiClient from './client';

const unwrapList = (res) => {
  const raw = res?.data?.data ?? res?.data ?? [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(raw?.users)) return raw.users;
  if (Array.isArray(raw?.orders)) return raw.orders;
  if (Array.isArray(raw?.doctors)) return raw.doctors;
  if (Array.isArray(raw?.riders)) return raw.riders;
  if (Array.isArray(raw?.pharmacies)) return raw.pharmacies;
  return [];
};

const normalizeOrder = (o) => {
  const subtotal = Number(
    o.subtotal ?? (o.subtotalPaise != null ? Number(o.subtotalPaise) / 100 : 0)
  );
  const discount = Number(
    o.discount ?? (o.couponDiscountPaise != null ? Number(o.couponDiscountPaise) / 100 : o.discountPaise != null ? Number(o.discountPaise) / 100 : 0)
  );
  const packagingFee = Number(
    o.packagingFee ?? (o.packagingFeePaise != null ? Number(o.packagingFeePaise) / 100 : 0)
  );
  const platformFee = Number(
    o.platformFee ?? (o.platformFeePaise != null ? Number(o.platformFeePaise) / 100 : 0)
  );
  const deliveryFee = Number(
    o.deliveryFee ?? (o.deliveryFeePaise != null ? Number(o.deliveryFeePaise) / 100 : 0)
  );
  const total = Number(
    o.total ??
      (o.totalPaise != null
        ? Number(o.totalPaise) / 100
        : Math.max(0, subtotal - discount) + packagingFee + platformFee + deliveryFee)
  );

  const riderObj = o.delivery?.rider || o.rider || o.assignedRider || null;
  const assignedRider = riderObj
    ? {
        id: riderObj.userId || riderObj.id,
        name:
          riderObj.user?.fullName ||
          riderObj.fullName ||
          riderObj.name ||
          'Assigned Rider',
        phone: riderObj.user?.phone || riderObj.phone || '',
      }
    : null;

  return {
    id: o.id,
    orderNumber: o.orderNumber || o.id?.slice(0, 8),
    status: o.status || 'PENDING_PHARMACY_REVIEW',
    createdAt: o.placedAt || o.createdAt || new Date().toISOString(),
    placedAt: o.placedAt || o.createdAt || new Date().toISOString(),
    deliveredAt: o.deliveredAt || o.delivery?.deliveredAt || null,
    customerName:
      o.customerName ||
      o.deliveryAddress?.fullName ||
      o.patient?.fullName ||
      'Patient',
    customerPhone:
      o.customerPhone || o.deliveryAddress?.phone || o.patient?.phone || '',
    pharmacyId: o.pharmacyId || o.pharmacy?.id || null,
    pharmacyName: o.pharmacy?.name || o.pharmacyName || 'Partner Pharmacy',
    address:
      o.deliveryAddress?.line1 ||
      [o.line1, o.area, o.city].filter(Boolean).join(', ') ||
      o.address ||
      '',
    area: o.deliveryAddress?.area || o.area || o.deliveryAddress?.city || '',
    deliveryType: o.deliveryType || 'DELIVERY',
    subtotal,
    discount,
    coinsUsed: Number(o.coinsUsed || 0),
    packagingFee,
    platformFee,
    deliveryFee,
    total,
    paymentMethod: String(
      o.deliveryAddress?.paymentMethod || o.paymentMethod || 'COD'
    ).toUpperCase(),
    paymentStatus: o.paymentStatus || 'PENDING',
    assignedRider,
    assignedRiderId: assignedRider?.id || o.delivery?.riderId || null,
    assignedRiderName: assignedRider?.name || null,
    assignedRiderPhone: assignedRider?.phone || null,
    riderId: o.riderId || o.delivery?.riderId || assignedRider?.id || null,
    rider: o.rider || assignedRider || null,
    delivery: o.delivery || null,
    prescriptionId: o.prescriptionId || o.prescription?.id || null,
    prescriptionStatus: o.prescription?.status || null,
    prescriptionFiles: o.prescription?.files || [],
    cancelReason: o.cancelReason || '',
    notes: o.notes || '',
    items: (o.items || []).map((it) => ({
      id: it.id || it.productId,
      productId: it.productId || null,
      name: it.nameSnapshot || it.name || 'Medicine',
      qty: Number(it.quantity || it.qty || 1),
      price:
        it.unitPricePaise != null
          ? Number(it.unitPricePaise) / 100
          : it.mrpPaise != null
          ? Number(it.mrpPaise) / 100
          : Number(it.price || 0),
    })),
  };
};

export const adminWorkspaceApi = {
  // ---- File Upload (Cloudinary / Backend /upload) ----
  async uploadImage(uri, folder = 'general', fileName) {
    const cleanUri = String(uri || '').trim();
    if (!cleanUri) throw new Error('Image URI is required');
    const extMatch = cleanUri.match(/\.(png|jpg|jpeg|webp)$/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

    const formData = new FormData();
    formData.append('file', {
      uri: cleanUri,
      name: `${(fileName || `upload-${Date.now()}`).replace(/[^a-z0-9-_]/gi, '-')}.${ext}`,
      type: mimeType,
    });
    formData.append('folder', folder);
    if (fileName) formData.append('fileName', fileName);

    const res = await apiClient.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data?.url ?? res.data?.url;
  },

  // ---- Telemetry & Settings ----
  async getSmsBalance() {
    const res = await apiClient.get('/sms/balance');
    return res.data?.data ?? res.data;
  },

  async getSettings() {
    const res = await apiClient.get('/admin/settings');
    return res.data?.data ?? res.data ?? [];
  },

  async saveSetting(key, value) {
    const res = await apiClient.post('/admin/settings', { key, value });
    return res.data?.data ?? res.data;
  },

  // ---- Orders & Delivery Dispatch ----
  async getOrders(params = { limit: 250 }) {
    const res = await apiClient.get('/orders', { params });
    return unwrapList(res).map(normalizeOrder);
  },

  async createWalkInOrder(payload) {
    const res = await apiClient.post('/orders/walk-in', payload);
    return res.data?.data ?? res.data;
  },

  async updateOrderStatus(orderId, status, reason) {
    const res = await apiClient.patch(`/orders/${orderId}/status`, {
      status,
      ...(reason ? { reason } : {}),
    });
    return res.data?.data ?? res.data;
  },

  async cancelOrder(orderId, cancelReason) {
    const res = await apiClient.patch(`/orders/${orderId}/cancel`, {
      ...(cancelReason ? { cancelReason } : {}),
    });
    return res.data?.data ?? res.data;
  },

  async assignRiderToOrders(riderId, orderIds) {
    const res = await apiClient.post('/deliveries/assign', { riderId, orderIds });
    return res.data?.data ?? res.data;
  },

  // ---- Prescriptions ----
  async getPrescriptions() {
    const res = await apiClient.get('/prescriptions');
    const list = unwrapList(res);
    return list.map((r) => ({
      id: r.id,
      prescriptionNumber: r.prescriptionNumber || r.id?.slice(0, 8),
      patientName: r.patient?.fullName || 'Patient',
      patientPhone: r.patient?.phone || '',
      pharmacyName: r.pharmacy?.name || 'Unassigned',
      doctorName: r.doctorName || 'Prescribing Doctor',
      patientNote: r.patientNote || '',
      rejectionReason: r.rejectionReason || '',
      status: r.status || 'SUBMITTED',
      createdAt: r.createdAt || new Date().toISOString(),
      files: (r.files || []).map((f) => ({ ...f, url: f.url || f.storageKey || '' })),
    }));
  },

  async reviewPrescription(id, status, rejectionReason) {
    const res = await apiClient.patch(`/prescriptions/${id}/review`, {
      status,
      ...(rejectionReason ? { rejectionReason } : {}),
    });
    return res.data?.data ?? res.data;
  },

  // ---- Entities: Pharmacies & Clinics ----
  async getPharmacies() {
    const res = await apiClient.get('/pharmacies', { params: { limit: 200 } });
    return unwrapList(res);
  },

  async createPharmacyOrClinic(payload) {
    const res = await apiClient.post('/pharmacies/admin-create', payload);
    return res.data?.data ?? res.data;
  },

  async updatePharmacyAdmin(id, payload) {
    const res = await apiClient.put(`/pharmacies/admin-update/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async updatePharmacy(id, payload) {
    const res = await apiClient.put(`/pharmacies/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async makePrimaryPharmacy(id) {
    const res = await apiClient.patch(`/pharmacies/${id}/primary`);
    return res.data?.data ?? res.data;
  },

  async deletePharmacy(id) {
    const res = await apiClient.delete(`/pharmacies/${id}`);
    return res.data?.data ?? res.data;
  },

  // ---- Entities: Doctors & Specializations & Assignments ----
  async getDoctors() {
    const res = await apiClient.get('/doctors', { params: { limit: 200 } });
    return unwrapList(res);
  },

  async getSpecializations() {
    const res = await apiClient.get('/specializations');
    return unwrapList(res);
  },

  async createDoctor(payload) {
    const res = await apiClient.post('/doctors', payload);
    return res.data?.data ?? res.data;
  },

  async createSpecialization(name) {
    const res = await apiClient.post('/specializations', { name });
    return res.data?.data ?? res.data;
  },

  async updateDoctor(id, payload) {
    const res = await apiClient.put(`/doctors/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async assignDoctor({ pharmacyId, doctorId, consultationFeePaise }) {
    const res = await apiClient.post('/doctors/assign', {
      pharmacyId,
      doctorId,
      consultationFeePaise: Number(consultationFeePaise || 0),
    });
    return res.data?.data ?? res.data;
  },

  async unassignDoctor(assignmentId) {
    const res = await apiClient.delete(`/doctors/assign/${assignmentId}`);
    return res.data?.data ?? res.data;
  },

  async toggleDoctorAssignment(assignmentId, isActive) {
    const res = await apiClient.patch(`/doctors/assign/${assignmentId}/status`, {
      isActive: Boolean(isActive),
    });
    return res.data?.data ?? res.data;
  },

  async getDoctorSchedules(pharmacyDoctorId) {
    const res = await apiClient.get(`/schedules/pharmacy-doctor/${pharmacyDoctorId}`);
    return unwrapList(res);
  },

  async createDoctorSchedule(payload) {
    const res = await apiClient.post('/schedules', payload);
    return res.data?.data ?? res.data;
  },

  async deleteDoctorSchedule(scheduleId) {
    const res = await apiClient.delete(`/schedules/${scheduleId}`);
    return res.data?.data ?? res.data;
  },

  // ---- Appointments ----
  async getAllAppointments(params = { limit: 200 }) {
    const res = await apiClient.get('/appointments', { params });
    return unwrapList(res).map((a) => ({
      id: a.id,
      tokenNumber: a.tokenNumber,
      status: a.status || 'BOOKED',
      slotDate: a.slotDate || '',
      startMinute: a.startMinute,
      endMinute: a.endMinute,
      consultationFeePaise: Number(a.consultationFeePaise || a.pharmacyDoctor?.consultationFeePaise || 0),
      patientName: a.patient?.fullName || a.walkInName || a.patientName || 'Patient',
      patientPhone: a.patient?.phone || a.walkInPhone || a.patientPhone || '',
      doctorId: a.pharmacyDoctor?.doctorId || a.doctorId || null,
      doctorName: a.pharmacyDoctor?.doctor?.fullName || a.doctorName || 'Doctor',
      pharmacyId: a.pharmacyDoctor?.pharmacyId || a.pharmacyId || null,
      clinicName: a.pharmacyDoctor?.pharmacy?.name || a.clinicName || 'Clinic',
      pharmacyDoctorId: a.pharmacyDoctorId || a.pharmacyDoctor?.id || null,
      bookingType: a.bookingType || 'ONLINE',
      notes: a.notes || '',
    }));
  },

  async updateAppointmentStatus(id, status) {
    const res = await apiClient.patch(`/appointments/${id}/status`, { status });
    return res.data?.data ?? res.data;
  },

  async cancelAppointment(id, cancelReason) {
    const res = await apiClient.patch(`/appointments/${id}/cancel`, { cancelReason });
    return res.data?.data ?? res.data;
  },

  // ---- Entities: Riders ----
  async getRiders() {
    const res = await apiClient.get('/riders');
    return unwrapList(res).map((r) => ({
      id: r.id,
      userId: r.userId || r.user?.id || r.id,
      fullName: r.user?.fullName || r.fullName || 'Rider',
      phone: r.user?.phone || r.phone || '',
      email: r.user?.email || r.email || '',
      vehicleType: r.vehicleType || 'Bike',
      vehicleNumber: r.vehicleNumber || '',
      licenseNumber: r.licenseNumber || '',
      status: r.status || 'OFFLINE',
      kycStatus: r.kycStatus || 'PENDING',
    }));
  },

  async createRider(payload) {
    const res = await apiClient.post('/riders/admin-create', payload);
    return res.data?.data ?? res.data;
  },

  async updateRiderStatus(userId, body) {
    const res = await apiClient.patch(`/riders/${userId}/status`, body);
    return res.data?.data ?? res.data;
  },

  async updateRider(id, payload) {
    const res = await apiClient.put(`/riders/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async deleteRider(id, userId) {
    const targetId = userId || id;
    const res = await apiClient.delete(`/admin/users/${targetId}`);
    return res.data?.data ?? res.data;
  },

  // ---- Entities: Locations ----
  async getLocations() {
    const res = await apiClient.get('/locations/admin/all', { params: { limit: 100 } });
    return unwrapList(res);
  },

  async createLocation(payload) {
    const res = await apiClient.post('/locations', payload);
    return res.data?.data ?? res.data;
  },

  async updateLocation(id, payload) {
    const res = await apiClient.put(`/locations/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async deleteLocation(id) {
    const res = await apiClient.delete(`/locations/${id}`);
    return res.data?.data ?? res.data;
  },

  async toggleLocationStatus(id, isActive) {
    const res = await apiClient.patch(`/locations/${id}/status`, { isActive });
    return res.data?.data ?? res.data;
  },

  // ---- Entities: Users ----
  async getUsers() {
    const res = await apiClient.get('/admin/users', { params: { limit: 500 } });
    return unwrapList(res);
  },

  async updateUserProfile(id, payload) {
    const res = await apiClient.put(`/admin/users/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async updateUserAccess(id, roleName, status) {
    const res = await apiClient.put(`/admin/users/${id}/access`, {
      roleName,
      ...(status ? { status } : {}),
    });
    return res.data?.data ?? res.data;
  },

  async deleteUser(id) {
    const res = await apiClient.delete(`/admin/users/${id}`);
    return res.data?.data ?? res.data;
  },

  // ---- Homepage Controls & Catalog ----
  async getPromotionsAdmin() {
    const res = await apiClient.get('/promotions/admin');
    return unwrapList(res);
  },

  async createPromotion(payload) {
    const res = await apiClient.post('/promotions', payload);
    return res.data?.data ?? res.data;
  },

  async updatePromotion(id, payload) {
    const res = await apiClient.put(`/promotions/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async deletePromotion(id) {
    const res = await apiClient.delete(`/promotions/${id}`);
    return res.data?.data ?? res.data;
  },

  async getCoupons() {
    const res = await apiClient.get('/coupons');
    return unwrapList(res);
  },

  async createCoupon(payload) {
    const res = await apiClient.post('/coupons', payload);
    return res.data?.data ?? res.data;
  },

  async toggleCouponStatus(id, isActive) {
    const res = await apiClient.patch(`/coupons/${id}/status`, { isActive });
    return res.data?.data ?? res.data;
  },

  async updateCoupon(id, payload) {
    const res = await apiClient.put(`/coupons/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async getCategories() {
    const res = await apiClient.get('/categories');
    return unwrapList(res);
  },

  async createCategory(payload) {
    const res = await apiClient.post('/categories', payload);
    return res.data?.data ?? res.data;
  },

  async updateCategory(id, payload) {
    const res = await apiClient.put(`/categories/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async deleteCategory(id) {
    const res = await apiClient.delete(`/categories/${id}`);
    return res.data?.data ?? res.data;
  },

  async getCategoryItems() {
    const res = await apiClient.get('/categories/items');
    return res.data?.data ?? res.data ?? {};
  },

  async saveCategoryItems(itemsMap) {
    const res = await apiClient.post('/categories/items', itemsMap);
    return res.data?.data ?? res.data;
  },

  async getProducts(params = { limit: 100 }) {
    const res = await apiClient.get('/products', { params });
    return unwrapList(res);
  },

  async createProduct(payload) {
    const res = await apiClient.post('/products', payload);
    return res.data?.data ?? res.data;
  },

  async updateProduct(id, payload) {
    const res = await apiClient.put(`/products/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async toggleFeaturedDoctor(id, isFeatured, featuredOrder) {
    const res = await apiClient.patch(`/featured/doctors/${id}`, {
      isFeatured,
      ...(typeof featuredOrder === 'number' ? { featuredOrder } : {}),
    });
    return res.data?.data ?? res.data;
  },

  async toggleFeaturedClinic(id, isFeatured, featuredOrder) {
    const res = await apiClient.patch(`/featured/clinics/${id}`, {
      isFeatured,
      ...(typeof featuredOrder === 'number' ? { featuredOrder } : {}),
    });
    return res.data?.data ?? res.data;
  },

  async saveFeaturedOrdering(type, list) {
    const settingKey =
      type === 'doctors'
        ? 'featured_doctors'
        : type === 'pharmacies'
        ? 'featured_pharmacies'
        : 'featured_clinics';
    const orderKey = `${settingKey}_order`;
    const featuredItems = (list || [])
      .filter((it) => Boolean(it.isFeatured))
      .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));

    const orderedIds = featuredItems.map((it) => it.id);
    const ordersMap = {};
    featuredItems.forEach((it, idx) => {
      ordersMap[it.id] = Number(it.order) || idx + 1;
      if (it.userId) ordersMap[it.userId] = Number(it.order) || idx + 1;
    });

    await Promise.all([
      apiClient.post('/admin/settings', { key: settingKey, value: orderedIds }),
      apiClient.post('/admin/settings', { key: orderKey, value: ordersMap }),
    ]);

    return { orderedIds, ordersMap };
  },

  // ---- Announcements ----
  async getAnnouncementsAdmin() {
    const res = await apiClient.get('/announcements/admin');
    return unwrapList(res);
  },

  async createAnnouncement(payload) {
    const res = await apiClient.post('/announcements', payload);
    return res.data?.data ?? res.data;
  },

  async updateAnnouncement(id, payload) {
    const res = await apiClient.patch(`/announcements/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async deleteAnnouncement(id) {
    const res = await apiClient.delete(`/announcements/${id}`);
    return res.data?.data ?? res.data;
  },

  // ---- Finance, Withdrawals & Cash Control ----
  async getFinanceOverview(month) {
    const res = await apiClient.get('/wallet/admin/overview', {
      params: month ? { month } : {},
    });
    return res.data?.data ?? res.data;
  },

  async getAdminPharmacyWallets() {
    const res = await apiClient.get('/wallet/admin/pharmacies');
    const raw = unwrapList(res);
    return raw.map((pw) => ({
      pharmacyId: pw.pharmacyId,
      pharmacyName: pw.pharmacyName,
      walletId: pw.walletId || null,
      ownerKey: pw.ownerKey || null,
      staffUserIds: Array.isArray(pw.staffUserIds) ? pw.staffUserIds : [],
      availableBalancePaise: Number(pw.availableBalancePaise || 0),
      availableBalance: Number(pw.availableBalance ?? Number(pw.availableBalancePaise || 0) / 100),
      heldBalancePaise: Number(pw.heldBalancePaise || 0),
      heldBalance: Number(pw.heldBalance ?? Number(pw.heldBalancePaise || 0) / 100),
      totalWithdrawnPaise: Number(pw.totalWithdrawnPaise || 0),
      totalWithdrawn: Number(pw.totalWithdrawn ?? Number(pw.totalWithdrawnPaise || 0) / 100),
      pendingWithdrawalPaise: Number(pw.pendingWithdrawalPaise || 0),
      pendingWithdrawal: Number(pw.pendingWithdrawal ?? Number(pw.pendingWithdrawalPaise || 0) / 100),
    }));
  },

  async getWithdrawals() {
    const res = await apiClient.get('/wallet/withdrawals');
    const raw = unwrapList(res);
    return raw.map((w) => {
      const amount = Number(w.amount ?? (w.amountPaise != null ? Number(w.amountPaise) / 100 : 0));
      const rawMethod = w.payoutDetails?.method || w.method || 'UPI';
      const upiId = w.payoutDetails?.upiId || w.upiId || '';
      const rawStatus = w.status || 'REQUESTED';
      const status =
        rawStatus === 'REQUESTED' || rawStatus === 'APPROVED'
          ? 'WAITING_VERIFICATION'
          : rawStatus;
      const isPharmacy =
        w.wallet?.ownerType === 'PHARMACY' ||
        Boolean(w.wallet?.pharmacy) ||
        rawMethod === 'OFFLINE_SETTLEMENT';
      const reqTime = w.requestedAt ? new Date(w.requestedAt) : new Date();
      return {
        ...w,
        amount,
        entityType: isPharmacy ? 'PHARMACY' : 'RIDER',
        method: rawMethod,
        paymentMethod: upiId ? `${rawMethod} (${upiId})` : rawMethod,
        upiId,
        rawStatus,
        status,
        pharmacyId: w.wallet?.pharmacyId || w.wallet?.pharmacy?.id || null,
        pharmacyName: w.wallet?.pharmacy?.name || w.payoutDetails?.pharmacyName || 'Partner Pharmacy',
        pharmacyPhone: w.wallet?.pharmacy?.phone || '',
        rider: w.wallet?.user || null,
        riderName: w.wallet?.user?.fullName || w.payoutDetails?.riderName || 'Delivery Partner',
        riderPhone: w.wallet?.user?.phone || '',
        requestedById: w.requestedById || w.wallet?.user?.id || null,
        date: reqTime.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        time: reqTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        referenceNo: w.settlement?.referenceNo || w.payoutDetails?.referenceNo || w.payoutDetails?.note || '',
      };
    });
  },

  async reviewWithdrawal(id, body) {
    const payload = {
      decision: body.decision,
      method: body.method || 'BANK_TRANSFER',
      ...(body.referenceNo ? { referenceNo: body.referenceNo } : {}),
      ...(body.rejectionReason ? { rejectionReason: body.rejectionReason } : {}),
      ...(body.password ? { password: body.password } : {}),
    };
    const res = await apiClient.patch(`/wallet/withdrawals/${id}/review`, payload);
    return res.data?.data ?? res.data;
  },

  async disburseToRider(body) {
    const res = await apiClient.post('/wallet/admin/disburse', {
      riderId: body.riderId,
      amount: Number(body.amount),
      ...(body.note ? { note: body.note } : {}),
    });
    return res.data?.data ?? res.data;
  },

  async getCashDeposits(riderId) {
    const res = await apiClient.get('/cash/deposits', {
      params: riderId ? { riderId } : {},
    });
    return unwrapList(res).map((d) => ({
      ...d,
      amount: Number(d.amount ?? (d.amountPaise != null ? Number(d.amountPaise) / 100 : 0)),
      rawStatus: d.status || 'SUBMITTED',
      status: d.status === 'SUBMITTED' ? 'WAITING_VERIFICATION' : d.status || 'SUBMITTED',
    }));
  },

  async getRiderCashSummaries() {
    const res = await apiClient.get('/cash/admin/riders');
    return unwrapList(res).map((s) => ({
      ...s,
      id: s.riderId || s.id,
      userId: s.riderId || s.userId || s.id,
      fullName: s.name || s.fullName || 'Rider',
      cashInHand: Number(s.cashInHand ?? Number(s.cashInHandPaise || 0) / 100),
      totalCollectedPaise: Number(s.totalCollectedPaise || 0),
      totalDepositedPaise: Number(s.totalDepositedPaise || 0),
    }));
  },

  async verifyCashDeposit(id, body) {
    const decision = body?.decision === 'APPROVED' ? 'VERIFIED' : body?.decision;
    const payload = {
      decision,
      ...(body?.password ? { password: body.password } : {}),
      ...(body?.rejectionReason ? { rejectionReason: body.rejectionReason } : {}),
    };
    const res = await apiClient.patch(`/cash/deposits/${id}/verify`, payload);
    return res.data?.data ?? res.data;
  },
};

export default adminWorkspaceApi;
