export function normalizePhoneDigits(rawPhone: string): string {
  return String(rawPhone || '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function cleanPhoneNumber(rawPhone: string): string {
  return normalizePhoneDigits(rawPhone).replace(/\D/g, '');
}

export function formatPhoneForWhatsApp(rawPhone: string): string {
  let digits = cleanPhoneNumber(rawPhone);
  if (!digits) return '';

  // إزالة بادئة الاتصال الدولي 00 (مثال: 009665... تصبح 9665...)
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // الأرقام المزودة مسبقاً بمفتاح الدولة المعتمد (السعودية، اليمن، الخليج، مصر وغيرها)
  const knownPrefixes = ['966', '967', '971', '965', '974', '973', '968', '20', '962', '961'];
  for (const prefix of knownPrefixes) {
    if (digits.startsWith(prefix)) {
      return digits;
    }
  }

  // الأرقام السعودية المحلية (05xxxxxxxx أو 5xxxxxxxx)
  if (digits.startsWith('05') && digits.length === 10) {
    return '966' + digits.slice(1);
  }
  if (digits.startsWith('5') && digits.length === 9) {
    return '966' + digits;
  }

  // الأرقام اليمنية الجوالة (07xxxxxxxx أو 7xxxxxxxx)
  if (digits.startsWith('07') && digits.length === 10) {
    return '967' + digits.slice(1);
  }
  if (digits.startsWith('7') && digits.length === 9) {
    return '967' + digits;
  }

  // الهاتف الثابت اليمني
  if (digits.startsWith('0') && (digits.startsWith('01') || digits.startsWith('02') || digits.startsWith('03') || digits.startsWith('04') || digits.startsWith('06'))) {
    if (digits.length >= 8 && digits.length <= 9) {
      return '967' + digits.slice(1);
    }
  }

  if (digits.startsWith('0')) {
    return '967' + digits.slice(1);
  }
  
  if (digits.length === 9) {
    return '967' + digits;
  }

  return digits;
}

export function getWhatsAppDirectUrl(rawPhone: string, message: string): string {
  const formatted = formatPhoneForWhatsApp(rawPhone);
  if (!formatted) return '';
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}

/**
 * Direct native application URI scheme (whatsapp://send?phone=...&text=...).
 * When completely offline or on poor network, this bypasses the web proxy wa.me and launches the installed WhatsApp directly.
 * The message will be queued directly inside the WhatsApp app even without immediate internet.
 */
export function getWhatsAppAppProtocolUrl(rawPhone: string, message: string): string {
  const formatted = formatPhoneForWhatsApp(rawPhone);
  if (!formatted) return '';
  return `whatsapp://send?phone=${formatted}&text=${encodeURIComponent(message)}`;
}

/**
 * Cellular SMS URI (sms:...?body=...).
 * Works on cellular network (SIM card) completely independent of internet connection.
 */
export function getSmsDirectUrl(rawPhone: string, message: string): string {
  const formatted = cleanPhoneNumber(rawPhone);
  if (!formatted) return '';
  return `sms:${formatted}?body=${encodeURIComponent(message)}`;
}


export function formatDisplayPhone(rawPhone: string): string {
  const digits = cleanPhoneNumber(rawPhone);
  if (!digits) return rawPhone || '';
  if (digits.length === 9 && digits.startsWith('7')) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  if (digits.length === 10 && digits.startsWith('07')) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return rawPhone;
}
