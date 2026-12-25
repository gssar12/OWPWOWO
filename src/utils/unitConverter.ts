export function cmToInch(cm: number): number {
  return Number((cm / 2.54).toFixed(1));
}

export function inchToCm(inch: number): number {
  return Number((inch * 2.54).toFixed(1));
}

export function formatMeasurement(value: number | undefined, unit: 'cm' | 'inch'): string {
  if (value === undefined || isNaN(value)) return '-';
  return `${value} ${unit === 'cm' ? 'سم' : 'إنش'}`;
}

export function convertMeasurementValue(
  value: number | undefined,
  fromUnit: 'cm' | 'inch',
  toUnit: 'cm' | 'inch'
): number | undefined {
  if (value === undefined || isNaN(value)) return undefined;
  if (fromUnit === toUnit) return value;
  return fromUnit === 'cm' ? cmToInch(value) : inchToCm(value);
}
