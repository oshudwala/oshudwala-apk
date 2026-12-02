import { create } from 'zustand';
import { storage } from '../services/api/client';

const LANGUAGE_STORAGE_KEY = 'oshud_app_language';

export const TRANSLATIONS = {
  en: {
    // Header & Navigation
    nav_home: 'Home',
    nav_appointments: 'Appointments',
    nav_shop: 'Shop',
    nav_orders: 'Orders',
    nav_refers: 'Refers',
    brand_tagline: 'Medicines. Care. Closer to You.',
    profile: 'Profile',
    my_profile: 'My Profile',
    notifications: 'Notifications',
    saved_addresses: 'Saved Addresses',
    sign_out: 'Sign Out',
    switch_to_rider: 'Switch to Rider App',
    language: 'Language',
    select_language: 'Select Language',
    english: 'English',
    bengali: 'বাংলা (Bengali)',

    // Search & Channels
    search_placeholder: 'Search medicines, doctors, pharmacies...',
    get_medicines_via: 'Get your medicines via',
    add_prescription: 'Add Prescription',
    upload_prescription: 'Upload prescription',
    order_on_whatsapp: 'Order on WhatsApp',
    place_order_whatsapp: 'Place order via WhatsApp',
    order_via_call: 'Order via Call',
    call_to_place_order: 'Call to place order',
    upload: 'Upload',
    chat_now: 'Chat Now',
    call_now: 'Call Now',

    // Directory Cards
    find_doctors_title: 'Find Doctors',
    find_doctors_subtitle: 'Browse certified specialists across General Medicine, Cardiology, Dermatology & more.',
    specialist_directory: 'Specialist Directory',
    browse_all_doctors: 'Browse All Doctors',
    explore_clinics_title: 'Explore Clinics',
    explore_clinics_subtitle: 'Locate partner polyclinics, diagnostic chambers & live digital queue tokens.',
    chambers_clinics: 'Chambers & Clinics',
    browse_all_clinics: 'Explore All Clinics',

    // Featured Sections
    featured_doctors: 'Featured Doctors',
    featured_doctors_sub: 'Consult experienced doctors for better care',
    featured_clinics: 'Featured Clinics',
    featured_clinics_sub: 'Visit trusted polyclinics and diagnostic chambers near you',
    featured_pharmacies: 'Featured Pharmacies',
    featured_pharmacies_sub: 'Order medicines directly from licensed partner pharmacies',
    categories: 'Categories',
    view_all: 'View All',
    book_appointment: 'Book Appointment',
    view_pharmacy: 'View Pharmacy',
    delivery_available: 'Delivery Available',
    how_it_works: 'How It Works',
    why_choose_us: 'Why Choose Oshud Wala?',
    faq: 'Frequently Asked Questions',

    // All Doctors & All Clinics Pages
    all_doctors_title: 'Find Doctors & Specialists',
    all_doctors_sub: 'Browse certified physicians and book chamber queue tokens',
    all_clinics_title: 'Partner Clinics & Pharmacies',
    all_clinics_sub: 'Explore verified healthcare centres, diagnostic hubs & pharmacies',
    search_doctors_placeholder: 'Search doctor by name, specialty, or clinic...',
    search_clinics_placeholder: 'Search clinic or pharmacy by name, location...',
    no_doctors_found: 'No doctors found matching your criteria',
    no_clinics_found: 'No clinics or pharmacies found matching your criteria',
    filter_all: 'All',
    book_token: 'Book Chamber Token',
    view_details: 'View Chambers',
    chambers_available: 'Doctor Chambers',
  },
  bn: {
    // Header & Navigation
    nav_home: 'হোম',
    nav_appointments: 'অ্যাপয়েন্টমেন্ট',
    nav_shop: 'শপ',
    nav_orders: 'অর্ডার',
    nav_refers: 'রেফার',
    brand_tagline: 'ওষুধ ও সেবা, আপনার নিকটে।',
    profile: 'প্রোফাইল',
    my_profile: 'আমার প্রোফাইল',
    notifications: 'নোটিফিকেশন',
    saved_addresses: 'সংরক্ষিত ঠিকানা',
    sign_out: 'সাইন আউট',
    switch_to_rider: 'রাইডার অ্যাপে যান',
    language: 'ভাষা',
    select_language: 'ভাষা নির্বাচন করুন',
    english: 'English',
    bengali: 'বাংলা (Bengali)',

    // Search & Channels
    search_placeholder: 'ওষুধ, ডাক্তার, ফার্মেসি খুঁজুন...',
    get_medicines_via: 'যেভাবে ওষুধ অর্ডার করবেন',
    add_prescription: 'প্রেসক্রিপশন দিন',
    upload_prescription: 'প্রেসক্রিপশন আপলোড করুন',
    order_on_whatsapp: 'হোয়াটসঅ্যাপে অর্ডার',
    place_order_whatsapp: 'হোয়াটসঅ্যাপের মাধ্যমে অর্ডার দিন',
    order_via_call: 'সরাসরি কলে অর্ডার',
    call_to_place_order: 'কল করে অর্ডার দিন',
    upload: 'আপলোড',
    chat_now: 'চ্যাট করুন',
    call_now: 'কল করুন',

    // Directory Cards
    find_doctors_title: 'ডাক্তার খুঁজুন',
    find_doctors_subtitle: 'জেনারেল মেডিসিন, কার্ডিওলজি, ডার্মাটোলজি ও বিশেষজ্ঞ ডাক্তার ডিরেক্টরি।',
    specialist_directory: 'বিশেষজ্ঞ ডাক্তার ডিরেক্টরি',
    browse_all_doctors: 'সকল ডাক্তার দেখুন',
    explore_clinics_title: 'ক্লিনিক ও চেম্বার',
    explore_clinics_subtitle: 'নিকটস্থ পলিক্লিনিক, ডায়াগনস্টিক চেম্বার এবং লাইভ ডিজিটাল কিউ টোকেন।',
    chambers_clinics: 'চেম্বার ও ক্লিনিক',
    browse_all_clinics: 'সকল ক্লিনিক খুঁজুন',

    // Featured Sections
    featured_doctors: 'বিশেষজ্ঞ ডাক্তারগণ',
    featured_doctors_sub: 'অভিজ্ঞ ডাক্তারদের সাথে পরামর্শ করুন',
    featured_clinics: 'জনপ্রিয় ক্লিনিকসমূহ',
    featured_clinics_sub: 'আপনার কাছের বিশ্বস্ত পলিক্লিনিক ও চেম্বারে যান',
    featured_pharmacies: 'অনুমোদিত ফার্মেসিসমূহ',
    featured_pharmacies_sub: 'লাইসেন্সপ্রাপ্ত ফার্মেসি থেকে আসল ওষুধ নিন',
    categories: 'ক্যাটেগরি',
    view_all: 'সব দেখুন',
    book_appointment: 'অ্যাপয়েন্টমেন্ট নিন',
    view_pharmacy: 'ফার্মেসি দেখুন',
    delivery_available: 'ডেলিভারি সুবিধা আছে',
    how_it_works: 'এটি কিভাবে কাজ করে',
    why_choose_us: 'কেন ওষুধ ওয়ালা বেছে নেবেন?',
    faq: 'সাধারণ প্রশ্নোত্তর',

    // All Doctors & All Clinics Pages
    all_doctors_title: 'ডাক্তার ও বিশেষজ্ঞ তালিকা',
    all_doctors_sub: 'অনুমোদিত ডাক্তার খুঁজুন ও ডিজিটাল চেম্বার টোকেন বুক করুন',
    all_clinics_title: 'পার্টনার ক্লিনিক ও ফার্মেসি',
    all_clinics_sub: 'আপনার এলাকার বিশ্বস্ত স্বাস্থ্যকেন্দ্র ও ওষুধের দোকান',
    search_doctors_placeholder: 'ডাক্তারের নাম বা বিভাগ দিয়ে খুঁজুন...',
    search_clinics_placeholder: 'ক্লিনিক বা ফার্মেসির নাম দিয়ে খুঁজুন...',
    no_doctors_found: 'আপনার অনুসন্ধানের সাথে কোনো ডাক্তার পাওয়া যায়নি',
    no_clinics_found: 'আপনার অনুসন্ধানের সাথে কোনো ক্লিনিক পাওয়া যায়নি',
    filter_all: 'সব',
    book_token: 'চেম্বার টোকেন নিন',
    view_details: 'চেম্বার বিস্তারিত',
    chambers_available: 'ডাক্তার চেম্বার',
  },
};

export const useLanguageStore = create((set, get) => ({
  language: 'en', // 'en' | 'bn'

  initLanguage: async () => {
    try {
      const saved = await storage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved && (saved === 'en' || saved === 'bn')) {
        set({ language: saved });
      }
    } catch {}
  },

  setLanguage: async (lang) => {
    if (lang === 'en' || lang === 'bn') {
      set({ language: lang });
      try {
        await storage.setItem(LANGUAGE_STORAGE_KEY, lang);
      } catch {}
    }
  },

  toggleLanguage: async () => {
    const nextLang = get().language === 'en' ? 'bn' : 'en';
    await get().setLanguage(nextLang);
  },

  t: (key, fallback = '') => {
    const lang = get().language;
    const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
    return dict[key] !== undefined ? dict[key] : fallback;
  },

  isBengali: () => get().language === 'bn',
}));

export default useLanguageStore;
