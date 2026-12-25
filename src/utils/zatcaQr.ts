import QRCode from 'qrcode';

export interface ZatcaPhase1Input {
  sellerName: string;
  vatNumber: string;
  timestampIso?: string;
  totalWithVat: number;
  vatAmount?: number;
}

function encodeTlvTag(tag: number, value: string): Uint8Array {
  const encoder = new TextEncoder();
  const valueBytes = encoder.encode(value);
  const length = Math.min(255, valueBytes.length);
  const out = new Uint8Array(2 + length);
  out[0] = tag & 0xff;
  out[1] = length & 0xff;
  out.set(valueBytes.slice(0, length), 2);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Generates a ZATCA Phase 1 compliant Base64 TLV payload:
 * Tag 1: Seller Name
 * Tag 2: VAT Registration Number (15 digits in SA, fallback safe string)
 * Tag 3: Timestamp (ISO 8601 UTC)
 * Tag 4: Invoice Total (with VAT) formatted to 2 decimals
 * Tag 5: VAT Amount formatted to 2 decimals
 */
export function buildZatcaPhase1TlvBase64(input: ZatcaPhase1Input): string {
  const safeSeller = (input.sellerName || 'غُرزة للخياطة').trim().slice(0, 120);
  const safeVat = (input.vatNumber || '300000000000003').trim().slice(0, 30);
  const safeTimestamp = (input.timestampIso || new Date().toISOString()).trim();
  const totalNum = Math.max(0, Number(input.totalWithVat) || 0);
  const computedVat =
    input.vatAmount !== undefined
      ? Math.max(0, Number(input.vatAmount) || 0)
      : Number((totalNum - totalNum / 1.15).toFixed(2));

  const chunks = [
    encodeTlvTag(1, safeSeller),
    encodeTlvTag(2, safeVat),
    encodeTlvTag(3, safeTimestamp),
    encodeTlvTag(4, totalNum.toFixed(2)),
    encodeTlvTag(5, computedVat.toFixed(2)),
  ];

  const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.length;
  }

  return bytesToBase64(combined);
}

/**
 * Splits a VAT-inclusive total at standard 15% KSA VAT rate.
 */
export function calculateVatBreakdown(totalInclusive: number, vatRate = 0.15) {
  const safeTotal = Math.max(0, Number(totalInclusive) || 0);
  const subtotal = Number((safeTotal / (1 + vatRate)).toFixed(2));
  const vatAmount = Number((safeTotal - subtotal).toFixed(2));
  return {
    totalInclusive: Number(safeTotal.toFixed(2)),
    subtotal,
    vatAmount,
    vatPercent: Math.round(vatRate * 100),
  };
}

/**
 * Renders a crisp high-contrast PNG data URL QR code for ZATCA Phase 1.
 */
export async function generateZatcaQrDataUrl(input: ZatcaPhase1Input): Promise<string> {
  const tlv = buildZatcaPhase1TlvBase64(input);
  return QRCode.toDataURL(tlv, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 140,
    color: {
      dark: '#0F1E36',
      light: '#FFFFFF',
    },
  });
}
