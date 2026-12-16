import axios from 'axios';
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

const cleanPhoneDigits = (v) => String(v || '').replace(/[^0-9]/g, '');

const safeSettingMap = (settingsList, key) => {
  const row = Array.isArray(settingsList) ? settingsList.find((s) => s.key === key) : null;
  return row?.value && typeof row.value === 'object' && !Array.isArray(row.value) ? row.value : {};
};

const persistSettingImage = async (settingKey, ids = [], imageUrl) => {
  if (imageUrl === undefined) return;
  const cleanIds = ids.map((x) => (x ? String(x).trim() : '')).filter(Boolean);
  if (cleanIds.length === 0) return;
  try {
    const res = await apiClient.get('/admin/settings');
    const settings = res.data?.data ?? res.data ?? [];
    const nextMap = { ...safeSettingMap(settings, settingKey) };
    if (imageUrl && String(imageUrl).trim()) {
      const cleanUrl = String(imageUrl).trim();
      cleanIds.forEach((id) => {
        nextMap[id] = cleanUrl;
      });
    } else {
      cleanIds.forEach((id) => {
        delete nextMap[id];
      });
    }
    await apiClient.post('/admin/settings', { key: settingKey, value: nextMap });
  } catch (err) {
    console.warn(`Persist ${settingKey} notice:`, err?.message);
  }
};

const registerStaffUser = async ({ fullName, phone, email, password, roleName }) => {
  const cleanPhone = cleanPhoneDigits(phone);
  if (cleanPhone.length < 10) return null;
  const cleanEmail =
    email && String(email).includes('@')
      ? String(email).trim().toLowerCase()
      : `${String(roleName || 'staff').toLowerCase()}.${cleanPhone}@oshudwala.local`;
  const cleanPassword = password && String(password).length >= 6 ? String(password) : 'Doctor123';

  const regUrl = `${apiClient.defaults.baseURL || ''}/auth/register`;
  const regRes = await axios.post(
    regUrl,
    {
      fullName: String(fullName || 'Staff').trim(),
      phone: cleanPhone,
      email: cleanEmail,
      password: cleanPassword,
    },
    { headers: { 'Content-Type': 'application/json' }, timeout: 30000 }
  );
  const regData = regRes.data?.data ?? regRes.data;
  const userId = regData?.user?.id || null;
  if (userId && roleName) {
    try {
      await apiClient.put(`/admin/users/${userId}/access`, {
        roleName,
        status: 'ACTIVE',
      });
    } catch (e) {
      console.warn(`Role promotion (${roleName}) notice:`, e?.message);
    }
  }
  return userId ? { userId, phone: cleanPhone, email: cleanEmail } : null;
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

  async getImageMaps() {
    const settings = await this.getSettings();
    return {
      doctorImages: safeSettingMap(settings, 'doctor_images'),
      facilityImages: safeSettingMap(settings, 'facility_images'),
      riderImages: safeSettingMap(settings, 'rider_images'),
    };
  },

  // ---- Entities: Pharmacies & Clinics ----
  async getPharmacies(facilityImagesOverride) {
    const res = await apiClient.get('/pharmacies', { params: { limit: 200 } });
    const list = unwrapList(res);
    let imgMap = facilityImagesOverride;
    if (!imgMap) {
      try {
        const maps = await this.getImageMaps();
        imgMap = maps.facilityImages;
      } catch {
        imgMap = {};
      }
    }
    return list.map((p) => ({
      ...p,
      imageUrl: p.logoUrl || imgMap?.[p.id] || p.coverUrl || '',
      logoUrl: p.logoUrl || imgMap?.[p.id] || '',
      pharmacyCode: p.pharmacyCode || '',
    }));
  },

  async createPharmacyOrClinic(payload) {
    const imgUrl = payload.imageUrl || payload.logoUrl || null;
    const body = {
      name: String(payload.name || '').trim(),
      ownerName: String(payload.ownerName || payload.name || 'Owner').trim(),
      ownerEmail: String(payload.ownerEmail || '').trim().toLowerCase(),
      ownerPassword: String(payload.ownerPassword || ''),
      phone: cleanPhoneDigits(payload.phone),
      locationId: payload.locationId,
      line1: String(payload.line1 || 'Main Road').trim(),
      ...(payload.line2 ? { line2: String(payload.line2).trim() } : {}),
      ...(payload.licenseNumber && String(payload.licenseNumber).trim()
        ? { licenseNumber: String(payload.licenseNumber).trim() }
        : {}),
      ...(payload.gstin && String(payload.gstin).trim()
        ? { gstin: String(payload.gstin).trim().toUpperCase() }
        : {}),
      ...(payload.pharmacyCode && String(payload.pharmacyCode).trim()
        ? { pharmacyCode: String(payload.pharmacyCode).trim() }
        : {}),
      hasMedicineService: Boolean(payload.hasMedicineService),
      hasClinicService: Boolean(payload.hasClinicService),
      ...(imgUrl ? { logoUrl: imgUrl } : {}),
      ...(payload.isFeatured !== undefined ? { isFeatured: Boolean(payload.isFeatured) } : {}),
      ...(payload.isPrimary !== undefined ? { isPrimary: Boolean(payload.isPrimary) } : {}),
    };
    const res = await apiClient.post('/pharmacies/admin-create', body);
    const created = res.data?.data ?? res.data;
    if (created?.id && imgUrl) {
      await persistSettingImage('facility_images', [created.id], imgUrl);
    }
    return created;
  },

  async updatePharmacyAdmin(id, payload) {
    const res = await apiClient.put(`/pharmacies/admin-update/${id}`, payload);
    return res.data?.data ?? res.data;
  },

  async updatePharmacy(id, payload) {
    const cleanEmail = payload.email && String(payload.email).includes('@')
      ? String(payload.email).trim().toLowerCase()
      : null;
    const cleanPhone = cleanPhoneDigits(payload.phone);
    const hasClinicService = Boolean(payload.hasClinicService);
    const hasMedicineService = payload.hasMedicineService !== false;
    const imgUrl = payload.imageUrl !== undefined ? (payload.imageUrl || null) : payload.logoUrl;

    const updateBody = {
      name: String(payload.name || '').trim(),
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      ...(cleanEmail !== undefined ? { email: cleanEmail } : {}),
      ...(payload.line1 && String(payload.line1).trim() ? { line1: String(payload.line1).trim() } : {}),
      ...(payload.locationId ? { locationId: payload.locationId } : {}),
      ...(payload.licenseNumber !== undefined
        ? { licenseNumber: payload.licenseNumber ? String(payload.licenseNumber).trim() : null }
        : {}),
      ...(payload.gstin !== undefined
        ? { gstin: payload.gstin ? String(payload.gstin).trim().toUpperCase() : null }
        : {}),
      ...(payload.pharmacyCode !== undefined
        ? { pharmacyCode: payload.pharmacyCode ? String(payload.pharmacyCode).trim() : null }
        : {}),
      hasClinicService,
      hasMedicineService,
      ...(imgUrl !== undefined ? { logoUrl: imgUrl } : {}),
    };

    const tasks = [
      apiClient.put(`/pharmacies/${id}`, updateBody),
      apiClient.put(`/pharmacies/${id}/services`, { hasClinicService, hasMedicineService }),
    ];
    if (imgUrl && /^https?:\/\//i.test(String(imgUrl))) {
      tasks.push(apiClient.put(`/pharmacies/${id}/media`, { logoUrl: String(imgUrl).trim() }));
    }

    const results = await Promise.allSettled(tasks);
    const mainResult = results[0];
    if (mainResult.status === 'rejected') {
      throw mainResult.reason;
    }
    if (payload.userId && payload.userId !== id && (cleanPhone || cleanEmail || payload.name)) {
      try {
        await apiClient.put(`/admin/users/${payload.userId}`, {
          fullName: String(payload.name || '').trim(),
          ...(cleanPhone ? { phone: cleanPhone } : {}),
          ...(cleanEmail ? { email: cleanEmail } : {}),
        });
      } catch {}
    }
    if (imgUrl !== undefined) {
      await persistSettingImage('facility_images', [id], imgUrl || '');
    }
    return mainResult.value?.data?.data ?? mainResult.value?.data;
  },

  async makePrimaryPharmacy(id) {
    const res = await apiClient.patch(`/pharmacies/${id}/primary`);
    return res.data?.data ?? res.data;
  },

  async deletePharmacy(id) {
    const res = await apiClient.delete(`/pharmacies/${id}`);
    await persistSettingImage('facility_images', [id], '');
    return res.data?.data ?? res.data;
  },

  // ---- Entities: Doctors & Specializations & Assignments ----
  async getDoctors(doctorImagesOverride) {
    const res = await apiClient.get('/doctors', { params: { limit: 200 } });
    const list = unwrapList(res);
    let imgMap = doctorImagesOverride;
    if (!imgMap) {
      try {
        const maps = await this.getImageMaps();
        imgMap = maps.doctorImages;
      } catch {
        imgMap = {};
      }
    }
    return list.map((d) => ({
      ...d,
      imageUrl: d.imageUrl || imgMap?.[d.id] || (d.userId ? imgMap?.[d.userId] : '') || d.user?.avatarUrl || '',
    }));
  },

  async getSpecializations() {
    const res = await apiClient.get('/specializations');
    return unwrapList(res);
  },

  async resolveOrCreateSpecializationIds(selectedNames = [], existingSpecs = []) {
    const cleanNames = Array.from(
      new Set(
        (selectedNames || [])
          .map((n) => String(n || '').trim())
          .filter(Boolean)
      )
    );
    if (cleanNames.length === 0) return { specializationIds: [], allSpecializations: existingSpecs };

    let pool = Array.isArray(existingSpecs) ? [...existingSpecs] : [];
    try {
      const fresh = await this.getSpecializations();
      if (Array.isArray(fresh) && fresh.length > 0) pool = fresh;
    } catch {}

    const resolvedIds = [];
    for (const name of cleanNames) {
      const match = pool.find((s) => String(s.name || '').trim().toLowerCase() === name.toLowerCase());
      if (match?.id) {
        resolvedIds.push(match.id);
      } else {
        const created = await this.createSpecialization(name);
        if (created?.id) {
          resolvedIds.push(created.id);
          pool.push(created);
        }
      }
    }
    return { specializationIds: resolvedIds, allSpecializations: pool };
  },

  async createDoctor(payload, existingSpecs = []) {
    const cleanPhone = cleanPhoneDigits(payload.phone);
    const cleanEmail =
      payload.email && String(payload.email).includes('@')
        ? String(payload.email).trim().toLowerCase()
        : undefined;

    let specializationIds = Array.isArray(payload.specializationIds)
      ? payload.specializationIds.filter(Boolean)
      : [];
    if (specializationIds.length === 0 && Array.isArray(payload.specializations) && payload.specializations.length > 0) {
      const resolved = await this.resolveOrCreateSpecializationIds(payload.specializations, existingSpecs);
      specializationIds = resolved.specializationIds;
    }

    let registeredUser = null;
    if (cleanPhone.length >= 10) {
      try {
        registeredUser = await registerStaffUser({
          fullName: payload.fullName,
          phone: cleanPhone,
          email: cleanEmail,
          password: payload.password,
          roleName: 'DOCTOR',
        });
      } catch (regErr) {
        const msg = regErr?.response?.data?.message || regErr?.message || '';
        if (regErr?.response?.status === 409 || /already/i.test(msg)) {
          throw new Error('This phone number or email is already registered to another account.');
        }
        console.warn('Doctor login account registration notice:', msg);
      }
    }

    const createBody = {
      fullName: String(payload.fullName || '').trim(),
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      ...(cleanEmail ? { email: cleanEmail } : {}),
      ...(payload.registrationNumber && String(payload.registrationNumber).trim()
        ? { registrationNumber: String(payload.registrationNumber).trim() }
        : {}),
      qualifications:
        payload.qualifications && String(payload.qualifications).trim()
          ? String(payload.qualifications).trim()
          : 'MBBS',
      ...(payload.experienceYears !== '' && payload.experienceYears != null
        ? { experienceYears: Number(payload.experienceYears) }
        : {}),
      specializationIds,
      isVerified: payload.isVerified !== undefined ? Boolean(payload.isVerified) : true,
    };

    const res = await apiClient.post('/doctors', createBody);
    const created = res.data?.data ?? res.data;

    const feeRupees = Number(payload.consultationFee || 0);
    const consultationFeePaise = feeRupees > 0 ? Math.round(feeRupees * 100) : undefined;
    const imgUrl = payload.imageUrl && String(payload.imageUrl).trim() ? String(payload.imageUrl).trim() : null;

    if (created?.id && (imgUrl || consultationFeePaise !== undefined)) {
      try {
        await apiClient.put(`/doctors/${created.id}`, {
          ...(imgUrl ? { imageUrl: imgUrl } : {}),
          ...(consultationFeePaise !== undefined ? { consultationFeePaise } : {}),
        });
      } catch {}
    }
    if (created?.id && imgUrl) {
      await persistSettingImage(
        'doctor_images',
        [created.id, created.userId, registeredUser?.userId],
        imgUrl
      );
    }
    return created;
  },

  async createSpecialization(name) {
    const res = await apiClient.post('/specializations', { name: String(name || '').trim() });
    return res.data?.data ?? res.data;
  },

  async updateDoctor(id, payload, existingSpecs = []) {
    const cleanPhone = payload.phone !== undefined ? cleanPhoneDigits(payload.phone) : undefined;
    const cleanEmail =
      payload.email !== undefined
        ? payload.email && String(payload.email).includes('@')
          ? String(payload.email).trim().toLowerCase()
          : null
        : undefined;

    let specializationIds = payload.specializationIds;
    if (Array.isArray(payload.specializations) && payload.specializations.length > 0) {
      const resolved = await this.resolveOrCreateSpecializationIds(payload.specializations, existingSpecs);
      if (resolved.specializationIds.length > 0) {
        specializationIds = resolved.specializationIds;
      }
    }

    const body = {
      ...(payload.fullName !== undefined ? { fullName: String(payload.fullName).trim() } : {}),
      ...(cleanPhone !== undefined ? { phone: cleanPhone || null } : {}),
      ...(cleanEmail !== undefined ? { email: cleanEmail } : {}),
      ...(payload.registrationNumber !== undefined
        ? {
            registrationNumber: payload.registrationNumber
              ? String(payload.registrationNumber).trim()
              : null,
          }
        : {}),
      ...(payload.qualifications !== undefined
        ? {
            qualifications: payload.qualifications ? String(payload.qualifications).trim() : null,
          }
        : {}),
      ...(payload.experienceYears !== undefined
        ? {
            experienceYears:
              payload.experienceYears !== '' && payload.experienceYears != null
                ? Number(payload.experienceYears)
                : null,
          }
        : {}),
      ...(payload.consultationFee !== undefined
        ? {
            consultationFeePaise:
              payload.consultationFee !== '' && payload.consultationFee != null
                ? Math.round(Number(payload.consultationFee) * 100)
                : 0,
          }
        : payload.consultationFeePaise !== undefined
        ? { consultationFeePaise: Number(payload.consultationFeePaise || 0) }
        : {}),
      ...(payload.isVerified !== undefined ? { isVerified: Boolean(payload.isVerified) } : {}),
      ...(payload.imageUrl !== undefined ? { imageUrl: payload.imageUrl || null } : {}),
      ...(Array.isArray(specializationIds) && specializationIds.length > 0
        ? { specializationIds }
        : {}),
    };

    const res = await apiClient.put(`/doctors/${id}`, body);
    if (payload.userId && payload.userId !== id && (payload.fullName || cleanPhone || cleanEmail)) {
      try {
        await apiClient.put(`/admin/users/${payload.userId}`, {
          ...(payload.fullName ? { fullName: String(payload.fullName).trim() } : {}),
          ...(cleanPhone ? { phone: cleanPhone } : {}),
          ...(cleanEmail ? { email: cleanEmail } : {}),
        });
      } catch {}
    }
    if (payload.imageUrl !== undefined) {
      await persistSettingImage('doctor_images', [id, payload.userId], payload.imageUrl || '');
    }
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
  async getRiders(riderImagesOverride) {
    const res = await apiClient.get('/riders');
    const list = unwrapList(res);
    let imgMap = riderImagesOverride;
    if (!imgMap) {
      try {
        const maps = await this.getImageMaps();
        imgMap = maps.riderImages;
      } catch {
        imgMap = {};
      }
    }
    return list.map((r) => {
      const uid = r.userId || r.user?.id || r.id;
      return {
        id: r.id,
        userId: uid,
        fullName: r.user?.fullName || r.fullName || 'Rider',
        phone: r.user?.phone || r.phone || '',
        email: r.user?.email || r.email || '',
        vehicleType: r.vehicleType || 'Motorcycle',
        vehicleNumber: r.vehicleNumber || '',
        licenseNumber: r.licenseNumber || '',
        status: r.status || 'OFFLINE',
        kycStatus: r.kycStatus || 'PENDING',
        imageUrl: imgMap?.[r.id] || imgMap?.[uid] || r.user?.avatarUrl || r.imageUrl || '',
      };
    });
  },

  async createRider(payload) {
    const cleanPhone = cleanPhoneDigits(payload.phone);
    const cleanEmail =
      payload.email && String(payload.email).includes('@')
        ? String(payload.email).trim().toLowerCase()
        : `rider.${cleanPhone || Date.now()}@oshudwala.local`;

    const body = {
      fullName: String(payload.fullName || '').trim(),
      phone: cleanPhone,
      email: cleanEmail,
      password: String(payload.password || 'Rider123'),
      ...(payload.vehicleType && String(payload.vehicleType).trim()
        ? { vehicleType: String(payload.vehicleType).trim() }
        : {}),
      ...(payload.vehicleNumber && String(payload.vehicleNumber).trim()
        ? { vehicleNumber: String(payload.vehicleNumber).trim().toUpperCase() }
        : {}),
      ...(payload.licenseNumber && String(payload.licenseNumber).trim()
        ? { licenseNumber: String(payload.licenseNumber).trim().toUpperCase() }
        : {}),
    };
    const res = await apiClient.post('/riders/admin-create', body);
    const created = res.data?.data ?? res.data;
    const imgUrl = payload.imageUrl && String(payload.imageUrl).trim() ? String(payload.imageUrl).trim() : null;
    if (imgUrl && (created?.id || created?.userId)) {
      await persistSettingImage('rider_images', [created.id, created.userId], imgUrl);
    }
    return created;
  },

  async updateRiderStatus(userId, body) {
    const res = await apiClient.patch(`/riders/${userId}/status`, body);
    return res.data?.data ?? res.data;
  },

  async updateRider(id, payload) {
    const cleanPhone = payload.phone !== undefined ? cleanPhoneDigits(payload.phone) : undefined;
    const cleanEmail =
      payload.email !== undefined
        ? payload.email && String(payload.email).includes('@')
          ? String(payload.email).trim().toLowerCase()
          : null
        : undefined;
    const body = {
      ...(payload.fullName ? { fullName: String(payload.fullName).trim() } : {}),
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      ...(cleanEmail !== undefined ? { email: cleanEmail } : {}),
      ...(payload.vehicleType ? { vehicleType: String(payload.vehicleType).trim() } : {}),
      ...(payload.vehicleNumber
        ? { vehicleNumber: String(payload.vehicleNumber).trim().toUpperCase() }
        : {}),
      ...(payload.licenseNumber !== undefined
        ? {
            licenseNumber:
              payload.licenseNumber && String(payload.licenseNumber).trim().length >= 2
                ? String(payload.licenseNumber).trim().toUpperCase()
                : null,
          }
        : {}),
    };
    const res = await apiClient.put(`/riders/${id}`, body);
    if (payload.imageUrl !== undefined) {
      await persistSettingImage('rider_images', [id, payload.userId], payload.imageUrl || '');
    }
    return res.data?.data ?? res.data;
  },

  async deleteRider(id, userId) {
    const targetId = userId || id;
    const res = await apiClient.delete(`/admin/users/${targetId}`);
    await persistSettingImage('rider_images', [id, userId], '');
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
