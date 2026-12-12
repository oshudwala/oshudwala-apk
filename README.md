# Oshud Wala — Mobile Application

Enterprise-grade healthcare, medicine delivery, and doctor appointment booking platform built natively with **React Native**, **Expo SDK 52**, and **Expo Router**.

---

## 1. Overview & Dual Experience Architecture

Oshud Wala Mobile provides two distinct role-based experiences within a single unified codebase:

1. **Patient / Customer Experience (`app/(patient)`)**:
   - Approved healthcare design matching official Oshud Wala visual identity.
   - Brand Header with logo, tagline, location selector (*Dhaka, Bangladesh*), unread notifications, and profile avatar.
   - Interactive Promotional Carousel (*"Your Health, Made Simpler."*).
   - Dedicated ordering channels (*"Get your medicines via"*):
     - **Add Prescription**: Multi-page image capture, gallery selection, PDF support, rotation, preview, and submission to pharmacy.
     - **Order on WhatsApp**: Direct official WhatsApp integration.
     - **Order via Call**: 24/7 patient hotline integration.
   - **Featured Doctors**: Verified specialists (General Physician, Cardiologist, Dermatologist, Pediatrician) with ratings, degrees, consultation fees, and appointment booking with **Live Chamber Queue Token Tracking** (*Current serving token, your token, patients ahead, estimated wait*).
   - **Featured Pharmacies**: DGDA-licensed neighborhood pharmacies with delivery availability, ratings, and catalog integration.
   - **Medicine Categories & Full Shop**: Search, OTC vs Rx indicators, composition details, dosage instructions, and Add-to-Cart stepper.
   - **Cart & Checkout**: Promo codes (e.g., `OSHUDWALA10`), Cash on Delivery (COD) workflow, address selection, and real-time order tracking timeline.
   - **Referrals & Wallet**: Unique referral code (`OSHUD2026`), Oshud Coins balance, and rewards redemption.

2. **Rider / Delivery Partner Experience (`app/(rider)`)**:
   - Operationally focused outdoor interface with dedicated rider navigation.
   - **Online / Offline Toggle**: Instant availability switch.
   - **Shift Performance & Earnings**: Today's earnings, weekly earnings, and pending COD cash in hand to deposit.
   - **Pharmacy Pickup Workflow**: Dedicated **Camera QR Scanner** to verify medicine package pickup at the pharmacy dispatch counter.
   - **Turn-by-Turn Delivery Navigation**: Route overview, remaining distance/ETA, customer delivery instructions, and one-tap calling.
   - **Delivery Confirmation (OTP)**: Customer 4-digit code verification and Cash on Delivery collection confirmation.
   - **Earnings & Payouts**: Bank and MFS (bKash/Nagad) withdrawal request modal.

---

## 2. Technology Stack

- **Framework**: React Native 0.76 & Expo SDK 52
- **Routing**: Expo Router v4 (file-based navigation with separate `(patient)` and `(rider)` layouts)
- **State Management**: Zustand lightweight store (`useAuthStore`, `useCartStore`, `useLocationStore`, `useRiderStore`)
- **Networking**: Centralized Axios client with Bearer JWT interceptors and session storage
- **Adapters**: Isolated Development Mock Adapters (`src/services/adapters/mockAdapter.js`) matching the backend schema
- **Device Capabilities**:
  - `expo-camera`: QR code scanning & pickup verification
  - `expo-image-picker`: Prescription photo capture & gallery selection
  - `expo-document-picker`: Electronic PDF prescription upload
  - `expo-secure-store`: Encrypted token & session storage
  - `expo-location`: Neighborhood detection in Dhaka
- **Icons**: `lucide-react-native`
- **UI & Animations**: `react-native-reanimated`, `react-native-gesture-handler`, `react-native-safe-area-context`

---

## 3. Brand Identity & Design System

- **Forest Green (Primary)**: `#075C40`
- **Deep Forest Green**: `#06432F`
- **Dark Green**: `#092F25`
- **Secondary Green**: `#16875B`
- **Mint Light**: `#E7F4EB`
- **Soft Mint**: `#F0F8F2`
- **Surface Warm / Canvas**: `#FAFCFA` / `#F6F9F6`
- **Typography**: Manrope for headings, Inter for body copy

---

## 4. Directory Structure

```text
Mobile/
├── app/
│   ├── _layout.jsx                    # Root layout & providers
│   ├── index.jsx                      # Splash & role-based experience selector
│   ├── (auth)/                        # Authentication routes
│   │   ├── login.jsx                  # Dual Patient / Rider login
│   │   ├── register.jsx               # Registration
│   │   ├── forgot-password.jsx
│   │   └── otp-verification.jsx
│   ├── (patient)/                     # Patient / Customer Experience
│   │   ├── _layout.jsx                # Fixed 5-tab bottom navigation
│   │   ├── home.jsx                   # Visual reference implementation
│   │   ├── appointments.jsx           # Doctor discovery & live queue tokens
│   │   ├── shop.jsx                   # Medicine catalog & search
│   │   ├── orders.jsx                 # Active & completed orders timeline
│   │   ├── refers.jsx                 # Referral code & rewards
│   │   ├── prescriptions/             # Upload (camera, PDF, rotate) & review
│   │   ├── products/[id].jsx          # Medicine details & composition
│   │   ├── doctors/[id].jsx           # Doctor profile & slots
│   │   ├── pharmacies/[id].jsx        # Pharmacy details & inventory
│   │   ├── cart/index.jsx             # Cart & coupons
│   │   ├── checkout/index.jsx         # COD checkout & instructions
│   │   ├── wallet/index.jsx           # Coin & transaction balance
│   │   └── profile/                   # Account settings & addresses
│   └── (rider)/                       # Delivery Rider Experience
│       ├── _layout.jsx                # Dedicated rider tabs
│       ├── home.jsx                   # Rider operational dashboard
│       ├── assigned-orders.jsx        # Assigned delivery queue
│       ├── order-details.jsx          # Pickup & dropoff details
│       ├── qr-scanner.jsx             # Camera QR code pickup scanner
│       ├── navigation.jsx             # Delivery route navigation
│       ├── otp-verification.jsx       # Delivery completion OTP & cash collection
│       ├── delivery-history.jsx       # Past trips & commissions
│       ├── earnings.jsx               # Wallet & withdrawal request
│       └── profile.jsx                # Rider partner details & fleet KYC
├── src/
│   ├── components/
│   │   ├── common/                    # Header, SearchBar, Button, Badge
│   │   ├── patient/                   # PromotionalCarousel, OrderingOptions, etc.
│   │   └── rider/                     # RiderHeader, StatusToggle, AssignedOrderCard
│   ├── constants/                     # Config, Roles, Categories, FAQs
│   ├── services/
│   │   ├── api/                       # Centralized Axios client & resource services
│   │   ├── adapters/                  # Isolated dev mock adapter
│   │   └── mock/                      # Mock data matching schema
│   ├── store/                         # Zustand stores
│   └── theme/                         # Color tokens, typography, shadows, spacing
├── assets/images/                     # High-res Oshud Wala emblem & logos
├── .env.example                       # Documented environment variables
└── package.json
```

---

## 5. Getting Started

### Prerequisites
- Node.js >= 18
- Expo CLI or npm

### Installation
```bash
cd Mobile
npm install
```

### Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Key variables:
- `EXPO_PUBLIC_API_URL`: Backend API base URL (e.g. `http://localhost:5000/api/v1`)
- `EXPO_PUBLIC_USE_MOCK_ADAPTER`: Set to `true` while backend endpoints are under development; switch to `false` when connecting to live backend.
- `EXPO_PUBLIC_WHATSAPP_NUMBER`: Official Oshud Wala WhatsApp number.
- `EXPO_PUBLIC_SUPPORT_PHONE_NUMBER`: Official customer support hotline.

### Running the Application
```bash
# Start Expo development server
npm start

# Run on Android emulator / physical device
npm run android

# Run on iOS simulator
npm run ios

# Run web preview
npm run web
```
