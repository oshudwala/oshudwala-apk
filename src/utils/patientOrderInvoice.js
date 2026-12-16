import { Platform, Share } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import APP_CONFIG from '../constants/config';
import { INVOICE_LOGO_DATA_URI } from './invoiceLogoBase64';

const toRupees = (val, paiseVal) => {
  if (val !== undefined && val !== null && !Number.isNaN(Number(val))) {
    return Number(val);
  }
  if (paiseVal !== undefined && paiseVal !== null && !Number.isNaN(Number(paiseVal))) {
    return Number(paiseVal) / 100;
  }
  return 0;
};

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const formatInvoiceDateIST = (iso) => {
  if (!iso) return '—';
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

export const formatOrderDeliveryAddress = (order) => {
  if (!order) return '';
  if (typeof order.address === 'string' && order.address.trim()) return order.address.trim();
  const raw =
    order.deliveryAddress && typeof order.deliveryAddress === 'object'
      ? order.deliveryAddress
      : order.prescription?.deliveryAddress && typeof order.prescription.deliveryAddress === 'object'
      ? order.prescription.deliveryAddress
      : null;
  if (typeof order.deliveryAddress === 'string') return order.deliveryAddress;
  if (!raw) return '';
  return [raw.line1 || raw.address, raw.line2, raw.landmark, raw.area, raw.city, raw.state, raw.pincode]
    .filter(Boolean)
    .join(', ');
};

/**
 * Mirrors Web/src/utils/orderInvoicePdf.js field computation 1:1.
 */
export const computePatientOrderInvoiceData = (order, currentUser = null) => {
  if (!order) return null;

  const deliv =
    (order.deliveryAddress && typeof order.deliveryAddress === 'object' && order.deliveryAddress) ||
    (order.prescription?.deliveryAddress &&
      typeof order.prescription.deliveryAddress === 'object' &&
      order.prescription.deliveryAddress) ||
    {};

  const orderId = order.orderNumber || order.id || 'ORD-INVOICE';
  const placedDate = formatInvoiceDateIST(order.placedAt || order.createdAt);

  const customerName =
    order.customerName ||
    order.patientName ||
    deliv.fullName ||
    order.patient?.fullName ||
    order.user?.fullName ||
    currentUser?.fullName ||
    currentUser?.name ||
    'Valued Customer';
  const customerPhone =
    order.customerPhone ||
    order.phone ||
    deliv.phone ||
    order.patient?.phone ||
    order.user?.phone ||
    currentUser?.phone ||
    '';
  const deliveryAddress = formatOrderDeliveryAddress(order);

  const pharmacyName =
    order.pharmacy?.name ||
    order.pharmacyName ||
    'Oshud Wala Licensed Partner Pharmacy';
  const pharmacyAddress =
    order.pharmacy?.address ||
    order.pharmacyAddress ||
    (order.pharmacy?.line1
      ? [order.pharmacy.line1, order.pharmacy.city, order.pharmacy.state, order.pharmacy.pincode]
          .filter(Boolean)
          .join(', ')
      : '');
  const pharmacyPhone = order.pharmacy?.phone || order.pharmacyPhone || '';
  const pharmacyLicense =
    order.pharmacy?.licenseNumber ||
    order.pharmacyLicense ||
    order.pharmacy?.dlNumber ||
    '';
  const pharmacyGstin = order.pharmacy?.gstin || order.pharmacyGstin || '';
  const pharmacyCode = order.pharmacy?.pharmacyCode || order.pharmacyCode || '';

  const rawItems = Array.isArray(order.items) ? order.items : [];
  const items = rawItems.map((it, idx) => {
    const qty = Number(it.qty || it.quantity || 1);
    const unitPrice = toRupees(
      it.price ?? it.unitPrice,
      it.unitPricePaise ?? it.mrpPaise
    );
    const lineTotal =
      it.lineTotal !== undefined && it.lineTotal !== null
        ? Number(it.lineTotal)
        : it.lineTotalPaise !== undefined && it.lineTotalPaise !== null
        ? Number(it.lineTotalPaise) / 100
        : unitPrice * qty;
    return {
      key: it.id || idx,
      name: it.name || it.nameSnapshot || it.productName || it.product?.name || 'Medicine Item',
      dosage: it.dosage || it.strength || it.product?.packaging || '',
      batch: it.batchNumber || it.batch || '—',
      typeTag: it.requiresPrescription || it.product?.requiresPrescription ? 'Rx' : 'OTC',
      qty,
      unitPrice,
      lineTotal,
    };
  });

  const computedSubtotal = items.reduce((acc, it) => acc + it.lineTotal, 0);
  const subtotal = toRupees(order.subtotal, order.subtotalPaise) || computedSubtotal;
  const deliveryFee = toRupees(order.deliveryFee, order.deliveryFeePaise);
  const discount = toRupees(
    order.discount ?? order.discountAmount,
    order.discountPaise ?? order.couponDiscountPaise ?? order.discountAmountPaise
  );
  const coinDiscount = toRupees(order.coinDiscount, order.coinDiscountPaise);
  const coinsUsed = Number(
    order.coinsUsed || order.coinDiscountPaise || Math.round(coinDiscount * 100) || 0
  );

  const packageFee =
    order.packageFee !== undefined && order.packageFee !== null
      ? Number(order.packageFee)
      : order.packagingFee !== undefined && order.packagingFee !== null
      ? Number(order.packagingFee)
      : order.packagingFeePaise !== undefined && order.packagingFeePaise !== null
      ? Number(order.packagingFeePaise) / 100
      : 6;

  const subtotalNum = subtotal;
  const defaultPlatformFee =
    subtotalNum <= 0
      ? 0
      : subtotalNum < 999
      ? 9
      : subtotalNum < 1999
      ? 12
      : subtotalNum < 2999
      ? 15
      : subtotalNum < 3999
      ? 20
      : subtotalNum < 5000
      ? 25
      : 30;

  const platformFee =
    order.platformFee !== undefined && order.platformFee !== null
      ? Number(order.platformFee)
      : order.platformFeePaise !== undefined && order.platformFeePaise !== null
      ? Number(order.platformFeePaise) / 100
      : defaultPlatformFee;

  const calculatedGrandTotal = Math.max(
    0,
    subtotal - discount - coinDiscount + packageFee + platformFee + deliveryFee
  );
  const rawTotal = toRupees(order.total ?? order.totalAmount, order.totalPaise ?? order.totalAmountPaise);
  const grandTotal =
    rawTotal > 0 && Math.abs(rawTotal - (subtotal - discount - coinDiscount + deliveryFee)) > 0.05
      ? rawTotal
      : calculatedGrandTotal;

  const paymentMethod = String(order.paymentMethod || 'COD').toUpperCase();
  const paymentStatus = String(
    order.paymentStatus || (order.status === 'DELIVERED' ? 'PAID' : 'PENDING')
  ).toUpperCase();
  const orderStatus = String(order.status || 'CONFIRMED').replace(/_/g, ' ');

  return {
    orderId,
    backendId: order.backendId || order.id,
    placedDate,
    customerName,
    customerPhone,
    deliveryAddress,
    pharmacyName,
    pharmacyAddress,
    pharmacyPhone,
    pharmacyLicense,
    pharmacyGstin,
    pharmacyCode,
    items,
    subtotal,
    deliveryFee,
    discount,
    coinDiscount,
    coinsUsed,
    packageFee,
    platformFee,
    grandTotal,
    paymentMethod,
    paymentStatus,
    orderStatus,
  };
};

/**
 * Exact A4 HTML template from Web/src/utils/orderInvoicePdf.js with embedded inline logo asset.
 */
export const buildPatientOrderInvoiceHtml = (order, currentUser = null) => {
  const inv = computePatientOrderInvoiceData(order, currentUser);
  if (!inv) return '';

  const logoUrl =
    INVOICE_LOGO_DATA_URI ||
    `${APP_CONFIG.WEB_BASE_URL || 'https://www.oshudwala.in'}/logo-light.png`;

  const rowsHtml =
    inv.items.length > 0
      ? inv.items
          .map(
            (item, index) => `
              <tr>
                <td class="num">${index + 1}</td>
                <td>
                  <div class="item-name">${escapeHtml(item.name)} <span class="tag">${item.typeTag}</span></div>
                  ${item.dosage ? `<div class="item-sub">${escapeHtml(item.dosage)}</div>` : ''}
                </td>
                <td class="mono">${escapeHtml(item.batch)}</td>
                <td class="num">${item.qty}</td>
                <td class="num mono">&#8377;${item.unitPrice.toFixed(2)}</td>
                <td class="num mono bold">&#8377;${item.lineTotal.toFixed(2)}</td>
              </tr>
            `
          )
          .join('')
      : `
        <tr>
          <td colspan="6" style="text-align:center;padding:18px;color:#64748b;">
            Verified Medicine Package (${escapeHtml(inv.orderId)})
          </td>
        </tr>
      `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Oshud Wala Invoice - ${escapeHtml(inv.orderId)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet { max-width: 780px; margin: 0 auto; border: 1px solid #d1fae5; border-radius: 14px; overflow: hidden; }
    .header {
      background: linear-gradient(135deg, #064e3b 0%, #065f46 100%);
      background-color: #064e3b;
      color: #ffffff;
      padding: 22px 26px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .logo-wrap { background: #ffffff; padding: 7px 12px; border-radius: 10px; display: inline-flex; align-items: center; }
    .logo-wrap img { height: 32px; width: auto; display: block; }
    .brand-sub { font-size: 11px; color: #a7f3d0; margin-top: 4px; }
    .invoice-meta { text-align: right; }
    .invoice-title { font-size: 18px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: #ecfdf5; }
    .invoice-id { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; font-weight: 700; color: #6ee7b7; margin-top: 2px; }
    .invoice-date { font-size: 11px; color: #d1fae5; margin-top: 2px; }
    .body { padding: 22px 26px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; }
    .card-label { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #047857; margin-bottom: 5px; }
    .card-title { font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 3px; }
    .card-text { font-size: 11.5px; color: #475569; }
    .meta-strip {
      display: flex; flex-wrap: wrap; gap: 16px;
      background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px;
      padding: 10px 14px; margin-bottom: 18px; font-size: 11.5px;
    }
    .meta-strip div strong { color: #064e3b; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
    thead th {
      background: #064e3b; color: #ffffff; font-size: 10.5px; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.05em; padding: 9px 10px; text-align: left;
    }
    thead th.num { text-align: right; }
    tbody td { padding: 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; font-size: 11.5px; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    td.num { text-align: right; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .bold { font-weight: 700; color: #064e3b; }
    .item-name { font-weight: 700; color: #0f172a; }
    .item-sub { font-size: 10.5px; color: #64748b; }
    .tag {
      display: inline-block; font-size: 9px; font-weight: 800; padding: 1px 5px;
      border-radius: 4px; background: #d1fae5; color: #065f46; margin-left: 4px; vertical-align: middle;
    }
    .totals-wrap { display: flex; justify-content: flex-end; margin-bottom: 20px; }
    .totals-box { width: 270px; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden; }
    .tot-row { display: flex; justify-content: space-between; padding: 7px 12px; font-size: 11.5px; border-bottom: 1px solid #e2e8f0; }
    .tot-row:last-child { border-bottom: none; }
    .tot-grand { background: #064e3b; color: #ffffff; font-size: 13.5px; font-weight: 800; padding: 10px 12px; }
    .footer {
      border-top: 1px dashed #cbd5e1; padding-top: 14px;
      display: flex; justify-content: space-between; align-items: flex-end; gap: 16px;
      font-size: 10.5px; color: #64748b;
    }
    .sign-box { text-align: right; }
    .sign-line { font-weight: 700; color: #064e3b; margin-bottom: 2px; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="logo-wrap"><img src="${logoUrl}" alt="Oshud Wala" /></div>
        <div class="brand-sub">Trusted Online Pharmacy &amp; Healthcare Delivery &#8226; oshudwala.in</div>
      </div>
      <div class="invoice-meta">
        <div class="invoice-title">Order Invoice</div>
        <div class="invoice-id">#${escapeHtml(inv.orderId)}</div>
        <div class="invoice-date">Date: ${escapeHtml(inv.placedDate)}</div>
      </div>
    </div>
    <div class="body">
      <div class="meta-strip">
        <div><strong>Order Status:</strong> ${escapeHtml(inv.orderStatus)}</div>
        <div><strong>Payment Mode:</strong> ${escapeHtml(inv.paymentMethod)}</div>
        <div><strong>Payment Status:</strong> ${escapeHtml(inv.paymentStatus)}</div>
      </div>
      <div class="grid-2">
        <div class="card">
          <div class="card-label">Billed &amp; Delivered To</div>
          <div class="card-title">${escapeHtml(inv.customerName)}</div>
          ${inv.customerPhone ? `<div class="card-text">Phone: ${escapeHtml(inv.customerPhone)}</div>` : ''}
          ${inv.deliveryAddress ? `<div class="card-text">${escapeHtml(inv.deliveryAddress)}</div>` : ''}
        </div>
        <div class="card">
          <div class="card-label">Fulfilled By Partner Pharmacy</div>
          <div class="card-title">${escapeHtml(inv.pharmacyName)}</div>
          ${inv.pharmacyAddress ? `<div class="card-text">${escapeHtml(inv.pharmacyAddress)}</div>` : ''}
          ${inv.pharmacyPhone ? `<div class="card-text">Phone: ${escapeHtml(inv.pharmacyPhone)}</div>` : ''}
          <div class="card-text">Pharmacy ID: ${escapeHtml(inv.pharmacyCode)}</div>
          <div class="card-text">GSTIN: ${escapeHtml(inv.pharmacyGstin)}</div>
          <div class="card-text">Drug License: ${escapeHtml(inv.pharmacyLicense)}</div>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th class="num" style="width:38px;">#</th>
            <th>Medicine / Product Description</th>
            <th style="width:95px;">Batch</th>
            <th class="num" style="width:55px;">Qty</th>
            <th class="num" style="width:90px;">Unit Price</th>
            <th class="num" style="width:95px;">Amount</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="totals-wrap">
        <div class="totals-box">
          <div class="tot-row"><span>Item Subtotal</span><span class="mono">&#8377;${inv.subtotal.toFixed(2)}</span></div>
          ${inv.discount > 0 ? `<div class="tot-row" style="color:#047857;"><span>Discount Applied</span><span class="mono">-&#8377;${inv.discount.toFixed(2)}</span></div>` : ''}
          ${inv.coinDiscount > 0 ? `<div class="tot-row" style="color:#047857;"><span>Oshud Coins (${inv.coinsUsed} Coins)</span><span class="mono">-&#8377;${inv.coinDiscount.toFixed(2)}</span></div>` : ''}
          <div class="tot-row"><span>Package Fee</span><span class="mono">&#8377;${inv.packageFee.toFixed(2)}</span></div>
          <div class="tot-row"><span>Platform Fee</span><span class="mono">&#8377;${inv.platformFee.toFixed(2)}</span></div>
          <div class="tot-row"><span>Delivery Charges</span><span class="mono">${inv.deliveryFee > 0 ? `&#8377;${inv.deliveryFee.toFixed(2)}` : 'FREE'}</span></div>
          <div class="tot-row tot-grand"><span>Grand Total</span><span class="mono">&#8377;${inv.grandTotal.toFixed(2)}</span></div>
        </div>
      </div>
      <div class="footer">
        <div>
          <strong>Declaration:</strong> Medicines dispensed against valid prescription where applicable.<br />
          This is a computer-generated invoice from <strong>Oshud Wala</strong> and does not require a physical signature.
        </div>
        <div class="sign-box">
          <div class="sign-line">Oshud Wala Healthcare</div>
          <div>Thank you for trusting us with your health!</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
};

/**
 * Opens system Print / Save-as-PDF preview using the exact WebApp A4 invoice HTML.
 */
export const printPatientOrderInvoicePdf = async (order, currentUser = null) => {
  if (!order) throw new Error('Order details are unavailable.');
  const html = buildPatientOrderInvoiceHtml(order, currentUser);

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const w = window.open('', '_blank', 'width=900,height=750');
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      setTimeout(() => {
        w.focus();
        w.print();
      }, 300);
      return true;
    }
    return false;
  }

  await Print.printAsync({ html });
  return true;
};

/**
 * Generates an A4 PDF file directly from the exact WebApp HTML (`orderInvoicePdf.js`)
 * using expo-print, saves it cleanly as Invoice-<orderId>.pdf, and opens/shares it.
 */
export const downloadPatientOrderInvoicePdf = async (order, currentUser = null) => {
  if (!order) throw new Error('Order details are unavailable.');

  if (Platform.OS === 'web') {
    return printPatientOrderInvoicePdf(order, currentUser);
  }

  const html = buildPatientOrderInvoiceHtml(order, currentUser);
  const cleanNum = String(order.orderNumber || order.id || 'ORDER').replace(/[^a-zA-Z0-9-_]/g, '');

  const printed = await Print.printToFileAsync({ html, base64: false });
  if (!printed?.uri) {
    throw new Error('Could not generate invoice PDF file.');
  }

  let finalUri = printed.uri;
  try {
    const srcFile = new File(printed.uri);
    const namedFile = new File(Paths.cache, `Invoice-${cleanNum}.pdf`);
    try {
      if (namedFile.exists) namedFile.delete();
    } catch {}
    srcFile.copy(namedFile);
    finalUri = namedFile.uri;
  } catch {
    // Keep printed.uri if rename/copy fails
  }

  try {
    await File.preview(new File(finalUri), {
      title: `Oshud Wala Invoice #${cleanNum}`,
      mimeType: 'application/pdf',
    });
    return finalUri;
  } catch {}

  const canShare = await Sharing.isAvailableAsync().catch(() => false);
  if (canShare) {
    await Sharing.shareAsync(finalUri, {
      mimeType: 'application/pdf',
      dialogTitle: `Oshud Wala Invoice #${cleanNum}`,
      UTI: 'com.adobe.pdf',
    });
    return finalUri;
  }

  await Share.share({
    title: `Oshud Wala Invoice #${cleanNum}`,
    url: finalUri,
    message: `Oshud Wala Invoice #${cleanNum}`,
  });
  return finalUri;
};
