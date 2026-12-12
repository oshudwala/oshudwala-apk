import {
  MOCK_BANNERS,
  MOCK_DOCTORS,
  MOCK_PHARMACIES,
  MOCK_PRODUCTS,
  MOCK_ORDERS,
  MOCK_APPOINTMENTS,
  MOCK_RIDER_DELIVERIES,
  MOCK_RIDER_STATS,
  MOCK_REFERRALS,
} from '../mock/mockData';

// Simulated delay helper
const delay = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));

export const mockAdapter = {
  // Auth
  async login({ email, password, role }) {
    await delay(500);
    const mockUser = {
      id: role === 'RIDER' ? 'usr-rider-001' : 'usr-pat-001',
      name: role === 'RIDER' ? 'Tanvir Hossain' : 'Ayon Paul',
      email: email || (role === 'RIDER' ? 'rider@oshudwala.com' : 'patient@oshudwala.com'),
      role: role || 'PATIENT',
      avatar:
        role === 'RIDER'
          ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80'
          : 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&q=80',
      phone: role === 'RIDER' ? '+91 98000 11111' : '+91 98000 00000',
    };
    return {
      user: mockUser,
      token: 'mock-jwt-token-oshud-wala-dev',
      refreshToken: 'mock-refresh-token-oshud-wala-dev',
    };
  },

  async register(data) {
    await delay(600);
    return {
      user: {
        id: `usr-${Date.now()}`,
        name: data.name,
        email: data.email,
        phone: data.phone,
        role: data.role || 'PATIENT',
      },
      token: 'mock-jwt-token-oshud-wala-dev',
      refreshToken: 'mock-refresh-token-oshud-wala-dev',
    };
  },

  // Home Content
  async getHomeFeed() {
    await delay(300);
    return {
      banners: MOCK_BANNERS,
      featuredDoctors: MOCK_DOCTORS,
      featuredPharmacies: MOCK_PHARMACIES,
    };
  },

  // Products
  async getProducts(params = {}) {
    await delay(300);
    let list = [...MOCK_PRODUCTS];
    if (params.category) {
      list = list.filter((p) => p.category === params.category);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.genericName.toLowerCase().includes(q) ||
          p.manufacturer.toLowerCase().includes(q)
      );
    }
    return {
      products: list,
      pagination: { total: list.length, pages: 1, current: 1 },
    };
  },

  async getProductById(id) {
    await delay(200);
    const prod = MOCK_PRODUCTS.find((p) => p.id === id);
    if (!prod) throw new Error('Product not found');
    return prod;
  },

  // Doctors
  async getDoctors(params = {}) {
    await delay(300);
    let list = [...MOCK_DOCTORS];
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.specialization.toLowerCase().includes(q) ||
          d.clinicName.toLowerCase().includes(q)
      );
    }
    return list;
  },

  async getDoctorById(id) {
    await delay(200);
    const doc = MOCK_DOCTORS.find((d) => d.id === id);
    if (!doc) throw new Error('Doctor not found');
    return doc;
  },

  // Pharmacies
  async getPharmacies(params = {}) {
    await delay(300);
    return MOCK_PHARMACIES;
  },

  async getPharmacyById(id) {
    await delay(200);
    const pharm = MOCK_PHARMACIES.find((p) => p.id === id);
    if (!pharm) throw new Error('Pharmacy not found');
    return pharm;
  },

  // Appointments
  async getAppointments() {
    await delay(300);
    return MOCK_APPOINTMENTS;
  },

  async bookAppointment(data) {
    await delay(700);
    const newAppointment = {
      id: `APT-${Math.floor(1000 + Math.random() * 9000)}`,
      doctorId: data.doctorId,
      doctorName: data.doctorName,
      doctorSpecialty: data.doctorSpecialty,
      doctorAvatar: data.doctorAvatar,
      clinicName: data.clinicName,
      clinicAddress: data.clinicAddress,
      date: data.date,
      timeSlot: data.timeSlot,
      status: 'BOOKED',
      patientName: data.patientName,
      patientPhone: data.patientPhone,
      tokenNumber: `T-${Math.floor(15 + Math.random() * 10)}`,
      currentServingToken: 'T-11',
      patientsAhead: 4,
      estimatedWaitMinutes: 35,
      queueStatus: 'OPEN',
      fee: data.fee || 800,
    };
    return newAppointment;
  },

  // Prescriptions
  async uploadPrescription(formData) {
    await delay(1000);
    return {
      prescriptionId: `RX-${Date.now()}`,
      status: 'SUBMITTED',
      message: 'Prescription uploaded successfully. Registered pharmacists are reviewing your items.',
      createdAt: new Date().toISOString(),
    };
  },

  // Orders
  async getOrders() {
    await delay(400);
    return MOCK_ORDERS;
  },

  async getOrderById(id) {
    await delay(300);
    const order = MOCK_ORDERS.find((o) => o.id === id);
    if (!order) return MOCK_ORDERS[0];
    return order;
  },

  async createOrder(orderPayload) {
    await delay(800);
    const newOrder = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      orderNumber: `OSH-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      status: 'ACCEPTED',
      deliveryStatus: 'ASSIGNED',
      totalAmount: orderPayload.totalAmount,
      items: orderPayload.items,
      deliveryAddress: orderPayload.deliveryAddress,
      paymentMethod: orderPayload.paymentMethod || 'COD',
      paymentStatus: 'PENDING',
      timeline: [
        { title: 'Order Placed', time: 'Just now', completed: true },
        { title: 'Pharmacy Confirmed', time: 'Pending', completed: false },
        { title: 'Prepared & Packed', time: 'Pending', completed: false },
        { title: 'Picked Up by Rider', time: 'Pending', completed: false },
        { title: 'Delivered', time: 'Pending', completed: false },
      ],
    };
    return newOrder;
  },

  // Rider Services
  async getRiderDeliveries() {
    await delay(300);
    return MOCK_RIDER_DELIVERIES;
  },

  async getRiderStats() {
    await delay(300);
    return MOCK_RIDER_STATS;
  },

  async verifyPickupQr(qrCode, deliveryId) {
    await delay(600);
    if (!qrCode || qrCode.length < 5) {
      throw new Error('Invalid QR Code format. Please scan an authentic Oshud Wala pharmacy dispatch code.');
    }
    return {
      verified: true,
      pickupStatus: 'PICKED_UP',
      deliveryStatus: 'IN_TRANSIT',
      message: 'Pickup verified by pharmacy dispatch system.',
    };
  },

  async verifyDeliveryOtp(otp, deliveryId) {
    await delay(600);
    // Authentic check against expected delivery OTP
    if (otp !== '4892' && otp !== '7153' && otp !== '1234') {
      throw new Error('Invalid Customer Verification Code. Please re-check with the recipient.');
    }
    return {
      verified: true,
      deliveryStatus: 'DELIVERED',
      paymentStatus: 'COLLECTED',
      message: 'Order delivered successfully and payment recorded.',
    };
  },

  async requestWithdrawal(amount, accountDetails) {
    await delay(700);
    return {
      requestId: `WTH-${Date.now()}`,
      amount,
      status: 'REQUESTED',
      message: 'Withdrawal payout request submitted to Oshud Wala finance desk.',
    };
  },

  // Referrals
  async getReferrals() {
    await delay(300);
    return MOCK_REFERRALS;
  },
};

export default mockAdapter;
