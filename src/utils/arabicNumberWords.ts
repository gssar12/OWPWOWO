/**
 * تفقيط المبالغ المالية باللغة العربية (تحويل الأرقام إلى كلمات معتمدة للسندات)
 */

const ONES = [
  '',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر'
];

const TENS = [
  '',
  'عشرة',
  'عشرون',
  'ثلاثون',
  'أربعون',
  'خمسون',
  'ستون',
  'سبعون',
  'ثمانون',
  'تسعون'
];

const HUNDREDS = [
  '',
  'مئة',
  'مئتان',
  'ثلاثمائة',
  'أربعمائة',
  'خمسمائة',
  'ستمائة',
  'سبعمائة',
  'ثمانمائة',
  'تسعمائة'
];

/**
 * تحويل المبالغ التي دون الألف إلى كلمات عربية فصيحة
 */
export function convertBelowThousand(n: number): string {
  if (n <= 0) return '';
  const h = Math.floor(n / 100);
  const remainder = n % 100;

  const parts: string[] = [];
  if (h > 0 && h < HUNDREDS.length) {
    parts.push(HUNDREDS[h]);
  }

  if (remainder > 0) {
    if (remainder < 20) {
      parts.push(ONES[remainder]);
    } else {
      const u = remainder % 10;
      const t = Math.floor(remainder / 10);
      if (u > 0) {
        parts.push(`${ONES[u]} و${TENS[t]}`);
      } else {
        parts.push(TENS[t]);
      }
    }
  }

  return parts.join(' و');
}

/**
 * تحويل المبلغ المالي إلى كلمات عربية فصيحة مع اسم العملة (تدعم الملايين والآلاف والهللات)
 */
export function amountToArabicWords(
  amount: number, 
  currencyName: string = 'ريال سعودي',
  subCurrencyName: string = 'هللة'
): string {
  if (isNaN(amount) || amount === 0) {
    return `صفر ${currencyName} فقط لا غير`;
  }

  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  const integerPart = Math.floor(absAmount);
  const decimalPart = Math.round((absAmount - integerPart) * 100);

  if (integerPart === 0 && decimalPart === 0) {
    return `صفر ${currencyName} فقط لا غير`;
  }

  // تقسيم العدد إلى مجموعات ثلاثية قياسية
  const billions = Math.floor(integerPart / 1_000_000_000);
  const millions = Math.floor((integerPart % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((integerPart % 1_000_000) / 1000);
  const remainingInteger = integerPart % 1000;

  const textParts: string[] = [];

  // 1. المليارات
  if (billions > 0) {
    if (billions === 1) {
      textParts.push('مليار');
    } else if (billions === 2) {
      textParts.push('ملياران');
    } else if (billions >= 3 && billions <= 10) {
      textParts.push(`${convertBelowThousand(billions)} مليارات`);
    } else {
      textParts.push(`${convertBelowThousand(billions)} مليار`);
    }
  }

  // 2. الملايين
  if (millions > 0) {
    if (millions === 1) {
      textParts.push('مليون');
    } else if (millions === 2) {
      textParts.push('مليونان');
    } else if (millions >= 3 && millions <= 10) {
      textParts.push(`${convertBelowThousand(millions)} ملايين`);
    } else {
      textParts.push(`${convertBelowThousand(millions)} مليون`);
    }
  }

  // 3. الآلاف
  if (thousands > 0) {
    if (thousands === 1) {
      textParts.push('ألف');
    } else if (thousands === 2) {
      textParts.push('ألفان');
    } else if (thousands >= 3 && thousands <= 10) {
      textParts.push(`${convertBelowThousand(thousands)} آلاف`);
    } else {
      textParts.push(`${convertBelowThousand(thousands)} ألف`);
    }
  }

  // 4. ما دون الألف
  if (remainingInteger > 0) {
    textParts.push(convertBelowThousand(remainingInteger));
  }

  let result = textParts.join(' و') || 'صفر';
  result = `${result} ${currencyName}`;

  if (decimalPart > 0) {
    result += ` و${convertBelowThousand(decimalPart)} ${subCurrencyName}`;
  }

  return `${isNegative ? 'سالب ' : ''}${result} فقط لا غير`;
}
