import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import apiClient from './client';

export const getLocalDateIso = (d = new Date()) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const getTodayIso = () => getLocalDateIso(new Date());

export const formatMinutes = (mins) => {
  if (mins == null || Number.isNaN(Number(mins))) return '';
  const total = Number(mins);
  const h24 = Math.floor(total / 60);
  const m = total % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
};

export const parseTimeToMinutes = (str) => {
  if (!str) return null;
  const trimmed = String(str).trim();
  const ampm = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = parseInt(ampm[2], 10);
    const mer = ampm[3].toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  }
  const hm = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (hm) {
    return parseInt(hm[1], 10) * 60 + parseInt(hm[2], 10);
  }
  return null;
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const formatScheduleRow = (s) => {
  const startStr = s.startMinute != null ? formatMinutes(s.startMinute) : s.startTime || '09:00 AM';
  const endStr = s.endMinute != null ? formatMinutes(s.endMinute) : s.endTime || '01:00 PM';
  const rec = s.recurrenceType || 'WEEKLY';
  let dayLabel = 'Daily';
  if (rec === 'WEEKLY' && s.dayOfWeek != null) {
    dayLabel = DAY_NAMES[Number(s.dayOfWeek)] || `Day ${s.dayOfWeek}`;
  } else if (rec === 'MONTHLY_WEEK_DAY' && s.weekOfMonth != null && s.dayOfWeek != null) {
    dayLabel = `Wk ${s.weekOfMonth} ${DAY_NAMES[Number(s.dayOfWeek)] || ''}`.trim();
  } else if (rec === 'SPECIFIC_DATE' && s.specificDate) {
    dayLabel = String(s.specificDate).slice(0, 10);
  }
  return {
    ...s,
    dayName: dayLabel,
    dayFullName: s.dayOfWeek != null ? DAY_FULL[Number(s.dayOfWeek)] : dayLabel,
    startTime: startStr,
    endTime: endStr,
    capacity: Number(s.slotCapacity || 1),
  };
};

const normalizeDoctorAssignment = (entry, fallbackPharmacyName = '') => {
  const pd = entry?.pharmacyDoctor || entry;
  const doc = pd?.doctor || entry?.doctor || entry;
  const pharmacy = pd?.pharmacy || entry?.pharmacy || null;

  const specObjs = Array.isArray(doc?.specializations) ? doc.specializations : [];
  const specs = specObjs
    .map((s) => s?.specialization?.name || s?.name)
    .filter(Boolean);
  const specIds = specObjs
    .map((s) => s?.specialization?.id || s?.specializationId)
    .filter(Boolean);

  const feeRupees =
    pd?.consultationFeePaise != null
      ? Math.round(Number(pd.consultationFeePaise) / 100)
      : doc?.consultationFeePaise != null
      ? Math.round(Number(doc.consultationFeePaise) / 100)
      : Number(entry?.consultationFee || 0);

  const rawSchedules = Array.isArray(entry?.schedules)
    ? entry.schedules
    : Array.isArray(pd?.schedules)
    ? pd.schedules
    : [];

  return {
    id: pd?.id || entry?.pharmacyDoctorId || entry?.id,
    assignmentId: pd?.id || entry?.pharmacyDoctorId || entry?.id,
    pharmacyDoctorId: entry?.pharmacyDoctorId || pd?.id || entry?.id,
    doctorId: doc?.id || pd?.doctorId,
    pharmacyId: pd?.pharmacyId || pharmacy?.id,
    pharmacyName: pharmacy?.name || fallbackPharmacyName || '',
    name: doc?.fullName || doc?.name || 'Doctor',
    fullName: doc?.fullName || doc?.name || 'Doctor',
    specialization: specs.join(', ') || doc?.specialization || 'General Medicine',
    specialty: specs.join(', ') || doc?.specialization || 'General Medicine',
    specializations: specs.length > 0 ? specs : [doc?.specialization || 'General Medicine'],
    specializationIds: specIds,
    qualifications: doc?.qualifications || '',
    registrationNumber: doc?.registrationNumber || '',
    experienceYears: Number(doc?.experienceYears || 0),
    consultationFee: feeRupees,
    fee: feeRupees,
    isActive: pd?.isActive !== false && entry?.isActive !== false,
    status: pd?.isActive === false || entry?.isActive === false ? 'INACTIVE' : doc?.dutyStatus || 'AVAILABLE',
    phone: doc?.user?.phone || doc?.phone || '',
    email: doc?.user?.email || doc?.email || '',
    imageUrl: doc?.user?.avatarUrl || doc?.avatarUrl || '',
    schedules: rawSchedules.map(formatScheduleRow),
  };
};

const normalizeAppointment = (a, docInfo = null) => {
  const pd = a.pharmacyDoctor;
  const doc = pd?.doctor;
  const specs = (doc?.specializations || [])
    .map((s) => s?.specialization?.name || s?.name)
    .filter(Boolean);

  const slotDateRaw = a.slotDate || a.appointmentDate || a.date || getTodayIso();
  const slotDate = String(slotDateRaw).slice(0, 10);
  const startMin = a.startMinute ?? a.slot?.startMinute ?? null;
  const endMin = a.endMinute ?? a.slot?.endMinute ?? null;
  const timeRange =
    a.slotTime ||
    (startMin != null && endMin != null
      ? `${formatMinutes(startMin)} - ${formatMinutes(endMin)}`
      : startMin != null
      ? formatMinutes(startMin)
      : '');

  return {
    id: a.id,
    pharmacyDoctorId: a.pharmacyDoctorId || docInfo?.pharmacyDoctorId || pd?.id,
    doctorId: docInfo?.doctorId || doc?.id || pd?.doctorId,
    doctorName: docInfo?.name || doc?.fullName || a.doctorName || 'Doctor',
    specialty: docInfo?.specialization || specs.join(', ') || a.specialty || '',
    clinicName: pd?.pharmacy?.name || docInfo?.pharmacyName || a.clinicName || '',
    clinicCity: pd?.pharmacy?.city || '',
    patientId: a.patientId || a.patient?.id,
    patientName: a.patient?.fullName || a.patientName || 'Patient',
    patientPhone: a.patient?.phone || a.patientPhone || '',
    patientEmail: a.patient?.email || '',
    tokenNumber: a.tokenNumber ?? null,
    status: a.status || 'BOOKED',
    slotDate,
    appointmentDate: slotDate,
    startMinute: startMin,
    endMinute: endMin,
    slotTime: timeRange,
    timeSlot: timeRange,
    type: a.bookingSource || a.type || (a.patient?.phone ? 'WALK_IN' : 'ONLINE'),
    reason: a.reason || a.symptoms || '',
    doctorNotes: a.doctorNotes || '',
    cancelReason: a.cancelReason || '',
    fee:
      a.consultationFeePaise != null
        ? Math.round(Number(a.consultationFeePaise) / 100)
        : pd?.consultationFeePaise != null
        ? Math.round(Number(pd.consultationFeePaise) / 100)
        : docInfo?.fee || 0,
    createdAt: a.createdAt || new Date().toISOString(),
  };
};

export const buildTokenSlipHtml = ({
  clinicName = 'OshudWala Clinic',
  clinicAddress = '',
  clinicPhone = '',
  tokenNumber,
  patientName = 'Patient',
  patientPhone = '',
  doctorName = 'Doctor',
  specialty = '',
  date = getTodayIso(),
  timeSlot = '',
  fee = 0,
  status = 'BOOKED',
  reason = '',
}) => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>OPD Token #${tokenNumber ?? ''}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; padding: 24px; color: #092F25; background: #F8FAFC; }
  .card { max-width: 420px; margin: 0 auto; background: #fff; border: 2px dashed #075C40; border-radius: 16px; padding: 22px; }
  .hdr { text-align: center; border-bottom: 1px solid #E2E8F0; padding-bottom: 12px; margin-bottom: 14px; }
  .brand { font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #075C40; font-weight: 800; }
  .cname { font-size: 18px; font-weight: 800; margin: 4px 0 2px; }
  .csub { font-size: 11px; color: #475569; }
  .tokBox { background: #ECFDF5; border: 1.5px solid #A7F3D0; border-radius: 14px; padding: 14px; text-align: center; margin-bottom: 16px; }
  .tokLbl { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #065F46; }
  .tokNum { font-size: 38px; font-weight: 900; color: #092F25; line-height: 1.1; margin: 4px 0; }
  .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #F1F5F9; font-size: 13px; }
  .lbl { color: #64748B; font-weight: 600; }
  .val { color: #0F172A; font-weight: 700; text-align: right; max-width: 62%; }
  .foot { text-align: center; font-size: 11px; color: #64748B; margin-top: 16px; }
</style>
</head>
<body>
  <div class="card">
    <div class="hdr">
      <div class="brand">OshudWala OPD Token Slip</div>
      <div class="cname">${clinicName}</div>
      ${clinicAddress ? `<div class="csub">${clinicAddress}</div>` : ''}
      ${clinicPhone ? `<div class="csub">Helpline: ${clinicPhone}</div>` : ''}
    </div>
    <div class="tokBox">
      <div class="tokLbl">OPD Queue Token</div>
      <div class="tokNum">#${tokenNumber ?? '—'}</div>
      <div class="tokLbl">${status}</div>
    </div>
    <div class="row"><span class="lbl">Patient</span><span class="val">${patientName}</span></div>
    ${patientPhone ? `<div class="row"><span class="lbl">Phone</span><span class="val">${patientPhone}</span></div>` : ''}
    <div class="row"><span class="lbl">Consultant</span><span class="val">Dr. ${String(doctorName).replace(/^Dr\.?\s*/i, '')}</span></div>
    ${specialty ? `<div class="row"><span class="lbl">Department</span><span class="val">${specialty}</span></div>` : ''}
    <div class="row"><span class="lbl">Date</span><span class="val">${date}</span></div>
    ${timeSlot ? `<div class="row"><span class="lbl">Session / Slot</span><span class="val">${timeSlot}</span></div>` : ''}
    ${fee ? `<div class="row"><span class="lbl">Consult Fee</span><span class="val">₹${fee}</span></div>` : ''}
    ${reason ? `<div class="row"><span class="lbl">Visit Note</span><span class="val">${reason}</span></div>` : ''}
    <div class="foot">Please keep this slip ready when called to the consultation chamber.</div>
  </div>
</body>
</html>`;

export const shareOrPrintTokenSlip = async (slipData) => {
  const html = buildTokenSlipHtml(slipData);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const win = window.open('', '_blank', 'width=480,height=680');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    }
    return { ok: true, mode: 'web-print' };
  }

  const fileName = `token-${slipData.tokenNumber || 'opd'}-${Date.now()}.html`;
  const file = new File(Paths.cache, fileName);
  try {
    file.write(html);
  } catch {
    // fallback to plain share text
  }

  const summary = [
    `OshudWala OPD Token Slip`,
    `Clinic: ${slipData.clinicName || 'Partner Clinic'}`,
    `Token: #${slipData.tokenNumber ?? '—'} (${slipData.status || 'BOOKED'})`,
    `Patient: ${slipData.patientName}${slipData.patientPhone ? ` (${slipData.patientPhone})` : ''}`,
    `Doctor: Dr. ${String(slipData.doctorName || '').replace(/^Dr\.?\s*/i, '')}`,
    `Date: ${slipData.date}${slipData.timeSlot ? ` | ${slipData.timeSlot}` : ''}`,
    slipData.fee ? `Fee: ₹${slipData.fee}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  await Share.share({
    title: `OPD Token #${slipData.tokenNumber ?? ''}`,
    message: summary,
    ...(file?.uri ? { url: file.uri } : {}),
  });
  return { ok: true, uri: file?.uri };
};

export const clinicWorkspaceApi = {
  async getMyClinic() {
    const res = await apiClient.get('/pharmacies/my');
    const raw = res.data?.data ?? res.data;
    const entry = Array.isArray(raw) ? raw[0] : Array.isArray(raw?.pharmacies) ? raw.pharmacies[0] : raw;
    if (!entry) return null;
    if (entry.pharmacy && typeof entry.pharmacy === 'object') {
      return {
        ...entry.pharmacy,
        staffRole: entry.role || entry.staffRole || null,
        assignedPharmacyDoctorId: entry.licenseNo || entry.assignedPharmacyDoctorId || null,
      };
    }
    return entry;
  },

  async getClinicDetail(pharmacyId) {
    if (!pharmacyId) return null;
    const res = await apiClient.get(`/pharmacies/${pharmacyId}`);
    return res.data?.data ?? res.data ?? null;
  },

  async updateClinicProfile(pharmacyId, payload) {
    const res = await apiClient.put(`/pharmacies/${pharmacyId}`, payload);
    return res.data?.data ?? res.data;
  },

  async getClinicDoctors(pharmacyId, rawRole = '', includeSchedules = true) {
    let list = [];
    let resolvedPharmacyId = pharmacyId;
    let fallbackName = '';

    if (!resolvedPharmacyId) {
      const clinic = await clinicWorkspaceApi.getMyClinic().catch(() => null);
      resolvedPharmacyId = clinic?.id;
      fallbackName = clinic?.name || '';
    }

    if (rawRole === 'RECEPTIONIST') {
      try {
        const res = await apiClient.get('/receptionist-doctors/my-doctors');
        const raw = res.data?.data ?? res.data ?? [];
        if (Array.isArray(raw) && raw.length > 0) {
          list = raw.map((e) => normalizeDoctorAssignment(e, fallbackName));
        }
      } catch {}
    }

    if (list.length === 0 && resolvedPharmacyId) {
      // /pharmacies/:id returns full clinic doctors array (including schedules & inactive status)
      let detailLoaded = false;
      try {
        const detail = await clinicWorkspaceApi.getClinicDetail(resolvedPharmacyId);
        if (detail && Array.isArray(detail.doctors) && detail.doctors.length > 0) {
          list = detail.doctors.map((e) =>
            normalizeDoctorAssignment(e, detail.name || fallbackName)
          );
          detailLoaded = true;
        }
      } catch {}

      if (!detailLoaded) {
        const res = await apiClient.get(`/doctors/pharmacy/${resolvedPharmacyId}`);
        const raw = res.data?.data ?? res.data ?? [];
        const arr = Array.isArray(raw) ? raw : [];
        list = arr.map((e) => normalizeDoctorAssignment(e, fallbackName));
      }
    }

    if (includeSchedules && list.length > 0) {
      const needFetch = list.some((d) => !Array.isArray(d.schedules) || d.schedules.length === 0);
      if (needFetch) {
        const hydrated = await Promise.all(
          list.map(async (d) => {
            if (Array.isArray(d.schedules) && d.schedules.length > 0) return d;
            const sch = await clinicWorkspaceApi
              .getDoctorSchedules(d.pharmacyDoctorId)
              .catch(() => []);
            return { ...d, schedules: sch.map(formatScheduleRow) };
          })
        );
        return hydrated;
      }
    }

    return list;
  },

  async getGlobalDoctors(q = '') {
    const res = await apiClient.get('/doctors', {
      params: q ? { q, limit: 150 } : { limit: 150 },
    });
    const raw = res.data?.data ?? res.data ?? [];
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
    return arr.map((d) => {
      const specObjs = Array.isArray(d.specializations) ? d.specializations : [];
      const specs = specObjs.map((s) => s?.specialization?.name || s?.name).filter(Boolean);
      const specIds = specObjs
        .map((s) => s?.specialization?.id || s?.specializationId)
        .filter(Boolean);
      return {
        id: d.id,
        name: d.fullName || d.name || 'Doctor',
        specialization: specs.join(', ') || 'General Medicine',
        specializations: specs,
        specializationIds: specIds,
        qualifications: d.qualifications || '',
        registrationNumber: d.registrationNumber || '',
        experienceYears: Number(d.experienceYears || 0),
        phone: d.user?.phone || d.phone || '',
        email: d.user?.email || d.email || '',
        imageUrl: d.user?.avatarUrl || d.avatarUrl || '',
        fee:
          d.consultationFeePaise != null
            ? Math.round(Number(d.consultationFeePaise) / 100)
            : 500,
      };
    });
  },

  async getSpecializations() {
    const res = await apiClient.get('/specializations');
    const raw = res.data?.data ?? res.data ?? [];
    return Array.isArray(raw) ? raw : [];
  },

  async createSpecialization(name) {
    const res = await apiClient.post('/specializations', { name: String(name || '').trim() });
    return res.data?.data ?? res.data;
  },

  async onboardDoctor(payload) {
    const res = await apiClient.post('/doctors/onboard', payload);
    return res.data?.data ?? res.data;
  },

  async updateDoctor(doctorId, payload) {
    const res = await apiClient.put(`/doctors/${doctorId}`, payload);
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

  async toggleAssignmentStatus(assignmentId, isActive) {
    const res = await apiClient.patch(`/doctors/assign/${assignmentId}/status`, {
      isActive: Boolean(isActive),
    });
    return res.data?.data ?? res.data;
  },

  async removeDoctorAssignment(assignmentId) {
    const res = await apiClient.delete(`/doctors/assign/${assignmentId}`);
    return res.data?.data ?? res.data;
  },

  async getDoctorSchedules(pharmacyDoctorId) {
    const res = await apiClient.get(`/schedules/pharmacy-doctor/${pharmacyDoctorId}`);
    const raw = res.data?.data ?? res.data ?? [];
    return Array.isArray(raw) ? raw.map(formatScheduleRow) : [];
  },

  async deleteSchedule(scheduleId) {
    const res = await apiClient.delete(`/schedules/${scheduleId}`);
    return res.data?.data ?? res.data;
  },

  async createScheduleAndGenerateSlots(schedulePayload) {
    const created = await apiClient.post('/schedules', schedulePayload);
    const fromDate = schedulePayload.validFrom;
    const toDateObj = new Date(fromDate);
    toDateObj.setDate(toDateObj.getDate() + 14);
    const toDate = getLocalDateIso(toDateObj);

    await apiClient
      .post('/schedules/generate-slots', {
        pharmacyDoctorId: schedulePayload.pharmacyDoctorId,
        fromDate,
        toDate,
      })
      .catch(() => {});

    return created.data?.data ?? created.data;
  },

  async getDoctorAppointments(docInfo, date = getTodayIso()) {
    const res = await apiClient.get(
      `/appointments/pharmacy-doctor/${docInfo.pharmacyDoctorId}`,
      { params: date ? { date } : undefined }
    );
    const raw = res.data?.data ?? res.data ?? [];
    const arr = Array.isArray(raw) ? raw : [];
    return arr.map((a) => normalizeAppointment(a, docInfo));
  },

  async getAllClinicAppointments(doctors, date = getTodayIso()) {
    if (!Array.isArray(doctors) || doctors.length === 0) return [];
    const lists = await Promise.all(
      doctors.map((d) =>
        clinicWorkspaceApi.getDoctorAppointments(d, date).catch(() => [])
      )
    );
    return lists.flat().sort((a, b) => (a.tokenNumber || 999) - (b.tokenNumber || 999));
  },

  async listAllAppointments({
    page = 1,
    limit = 20,
    search = '',
    date = '',
    dateFrom = '',
    dateTo = '',
    pharmacyDoctorId = '',
    status = '',
  } = {}) {
    const params = { page, limit };
    if (search) params.search = search;
    if (date) params.date = date;
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    if (pharmacyDoctorId) params.pharmacyDoctorId = pharmacyDoctorId;
    if (status && status !== 'ALL') params.status = status;

    const res = await apiClient.get('/appointments', { params });
    const raw = res.data?.data ?? res.data ?? {};
    const itemsRaw = Array.isArray(raw.items) ? raw.items : Array.isArray(raw) ? raw : [];
    const pagination = raw.pagination || {
      page,
      limit,
      total: itemsRaw.length,
      totalPages: 1,
    };
    return {
      items: itemsRaw.map((item) => normalizeAppointment(item)),
      pagination,
    };
  },

  async exportAppointmentsCsv(filters = {}) {
    const params = {};
    if (filters.search) params.search = filters.search;
    if (filters.date) params.date = filters.date;
    if (filters.dateFrom) params.dateFrom = filters.dateFrom;
    if (filters.dateTo) params.dateTo = filters.dateTo;
    if (filters.pharmacyDoctorId) params.pharmacyDoctorId = filters.pharmacyDoctorId;
    if (filters.status && filters.status !== 'ALL') params.status = filters.status;

    const res = await apiClient.get('/appointments/export', {
      params,
      responseType: 'text',
    });
    const csvText = typeof res.data === 'string' ? res.data : JSON.stringify(res.data || '');

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `clinic-appointments-${getTodayIso()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return { ok: true, count: csvText.split('\n').length - 1 };
    }

    const fileName = `clinic-appointments-${getTodayIso()}-${Date.now()}.csv`;
    const file = new File(Paths.cache, fileName);
    file.write(csvText);
    await Share.share({
      title: 'Clinic Appointments CSV',
      message: csvText.slice(0, 1200),
      ...(file?.uri ? { url: file.uri } : {}),
    });
    return { ok: true, uri: file?.uri };
  },

  async walkInLookup(phone) {
    const res = await apiClient.get('/appointments/walk-in/lookup', {
      params: { phone },
    });
    return res.data?.data ?? res.data;
  },

  async getDoctorSessions(pharmacyDoctorId, from, to) {
    const res = await apiClient.get(`/appointments/sessions/${pharmacyDoctorId}`, {
      params: { from, to },
    });
    return res.data?.data ?? res.data;
  },

  async bookWalkInAppointment(payload) {
    const res = await apiClient.post('/appointments/walk-in/book', payload);
    const raw = res.data?.data ?? res.data;
    return raw ? normalizeAppointment(raw) : raw;
  },

  async startChamberQueue(pharmacyDoctorId, date = getTodayIso()) {
    const res = await apiClient.post(`/appointments/queue/${pharmacyDoctorId}/start`, {
      date,
    });
    return res.data?.data ?? res.data;
  },

  async getLiveQueue(pharmacyDoctorId, date = getTodayIso()) {
    const res = await apiClient.get(`/appointments/queue/${pharmacyDoctorId}`, {
      params: { date },
    });
    return res.data?.data ?? res.data;
  },

  async updateQueueStatus(pharmacyDoctorId, queueDate, status) {
    const res = await apiClient.patch(`/appointments/queue/${pharmacyDoctorId}/status`, {
      queueDate,
      status,
    });
    return res.data?.data ?? res.data;
  },

  async updateAppointmentStatus(appointmentId, status, doctorNotes) {
    const res = await apiClient.patch(`/appointments/${appointmentId}/status`, {
      status,
      ...(doctorNotes ? { doctorNotes } : {}),
    });
    return res.data?.data ?? res.data;
  },

  async cancelAppointment(appointmentId, cancelReason) {
    const res = await apiClient.patch(`/appointments/${appointmentId}/cancel`, {
      ...(cancelReason ? { cancelReason } : {}),
    });
    return res.data?.data ?? res.data;
  },

  async searchPatients(q) {
    const res = await apiClient.get('/patients/search', { params: { q } });
    const raw = res.data?.data ?? res.data ?? [];
    return Array.isArray(raw) ? raw : [];
  },
};

export default clinicWorkspaceApi;
