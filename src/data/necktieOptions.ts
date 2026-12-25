import { InventoryFabric, NecktiePattern, NecktieType, Order } from '../types';
import necktieClassicImg from '../assets/images/necktie_classic_1796988115119.jpg';
import necktieSlimImg from '../assets/images/necktie_slim_1796988060486.jpg';
import necktieWideImg from '../assets/images/necktie_wide_1796987861605.jpg';
import necktieBowTieImg from '../assets/images/necktie_bow_tie_1796987861597.jpg';
import necktieKnittedImg from '../assets/images/necktie_knitted_1796988075985.jpg';

export interface NecktieCategoryMeta {
  id: NecktieType;
  label: string;
  shortLabel: string;
  widthNote: string;
  description: string;
  defaultImage: string;
  presetKey: string;
}

export const NECKTIE_CATEGORIES: readonly NecktieCategoryMeta[] = [
  {
    id: 'classic',
    label: 'الكرفتة الكلاسيكية',
    shortLabel: 'كلاسيكية',
    widthNote: 'عرض 8 سم',
    description: 'القصة الرسمية المتوازنة المناسبة للبدلات والاجتماعات',
    defaultImage: necktieClassicImg,
    presetKey: 'preset:classic',
  },
  {
    id: 'slim',
    label: 'الكرفتة النحيفة (Slim)',
    shortLabel: 'نحيفة Slim',
    widthNote: 'عرض 6 سم',
    description: 'قصة عصرية رفيعة تلائم البدلات والقمصان الضيقة',
    defaultImage: necktieSlimImg,
    presetKey: 'preset:slim',
  },
  {
    id: 'wide',
    label: 'الكرفتة العريضة',
    shortLabel: 'عريضة',
    widthNote: 'عرض 9.5 سم',
    description: 'تصميم فاخر بحضور كلاسيكي بارز وعقدة ممتلئة',
    defaultImage: necktieWideImg,
    presetKey: 'preset:wide',
  },
  {
    id: 'bow_tie',
    label: 'كرفتة الفراشة (Bow Tie)',
    shortLabel: 'فراشة Bow Tie',
    widthNote: 'مقاس قابل للتعديل',
    description: 'ربطة عنق فراشة رسمية للمناسبات الخاصة والسهرات',
    defaultImage: necktieBowTieImg,
    presetKey: 'preset:bow_tie',
  },
  {
    id: 'knitted',
    label: 'الكرفتة المحبوكة (Knitted)',
    shortLabel: 'محبوكة Knitted',
    widthNote: 'حافة مربعة محبوكة',
    description: 'نسيج محبوك بارز الملمس يضفي أناقة دافئة وعملية',
    defaultImage: necktieKnittedImg,
    presetKey: 'preset:knitted',
  },
] as const;

export interface NecktiePatternMeta {
  id: NecktiePattern;
  label: string;
}

export const NECKTIE_PATTERNS: readonly NecktiePatternMeta[] = [
  { id: 'solid', label: 'سادة' },
  { id: 'striped', label: 'مقلّم' },
  { id: 'dotted', label: 'منقّط' },
  { id: 'paisley', label: 'بيزلي / نقشة شرقية' },
  { id: 'plaid', label: 'كاروهات' },
  { id: 'knitted_weave', label: 'نسيج محبوك' },
] as const;

export const NECKTIE_MATERIALS: readonly string[] = [
  'حرير طبيعي',
  'قطن',
  'بوليستر',
  'صوف',
  'كتان',
  'حرير مخلوط',
] as const;

export const NECKTIE_COLOR_PRESETS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: 'كحلي ملكي', hex: '#18345E' },
  { name: 'عنابي داكن', hex: '#6E1E2B' },
  { name: 'أسود فاحم', hex: '#171A1F' },
  { name: 'برونزي ذهبي', hex: '#B47644' },
  { name: 'أخضر زمردي', hex: '#144D3D' },
  { name: 'رمادي فحمي', hex: '#4B5563' },
  { name: 'أزرق سماوي', hex: '#3B7EA1' },
  { name: 'بيج رملي', hex: '#C6AC8F' },
  { name: 'عاجي كلاسيك', hex: '#EDE6D6' },
];

export const NECKTIE_STUDIO_PRESETS: ReadonlyArray<{
  key: string;
  label: string;
  tieType: NecktieType;
  src: string;
}> = [
  { key: 'preset:classic', label: 'استوديو كلاسيكي', tieType: 'classic', src: necktieClassicImg },
  { key: 'preset:slim', label: 'استوديو نحيفة', tieType: 'slim', src: necktieSlimImg },
  { key: 'preset:wide', label: 'استوديو عريضة', tieType: 'wide', src: necktieWideImg },
  { key: 'preset:bow_tie', label: 'استوديو فراشة', tieType: 'bow_tie', src: necktieBowTieImg },
  { key: 'preset:knitted', label: 'استوديو محبوكة', tieType: 'knitted', src: necktieKnittedImg },
];

export const NECKTIE_CATEGORY_PREFIX = 'necktie:';

export function getNecktieCategoryMeta(tieType?: string | null): NecktieCategoryMeta {
  return (
    NECKTIE_CATEGORIES.find((c) => c.id === tieType) ||
    NECKTIE_CATEGORIES[0]
  );
}

export function getNecktiePatternLabel(patternId?: string | null): string {
  const found = NECKTIE_PATTERNS.find((p) => p.id === patternId);
  if (found) return found.label;
  return patternId?.trim() || 'سادة';
}

export function resolveNecktieImageSrc(imageUrl?: string | null, tieType?: NecktieType): string {
  const raw = (imageUrl || '').trim();
  if (raw) {
    const preset = NECKTIE_STUDIO_PRESETS.find((p) => p.key === raw);
    if (preset) return preset.src;
    if (
      raw.startsWith('data:image/') ||
      raw.startsWith('http://') ||
      raw.startsWith('https://') ||
      raw.startsWith('/') ||
      raw.startsWith('blob:')
    ) {
      return raw;
    }
  }
  return getNecktieCategoryMeta(tieType).defaultImage;
}

export function isNecktieFabric(fabric?: Partial<InventoryFabric> | null): boolean {
  if (!fabric) return false;
  const cat = (fabric.category || '').trim().toLowerCase();
  return cat === 'necktie' || cat.startsWith(NECKTIE_CATEGORY_PREFIX);
}

export { isNecktieOrder } from '../utils/necktieHelpers';

export interface NecktieStudioDesign {
  tieType: NecktieType;
  colorName: string;
  colorHex: string;
  pattern: NecktiePattern;
  material: string;
  price: number;
  notes?: string;
}

export const DEFAULT_NECKTIE_STUDIO_DESIGN: NecktieStudioDesign = {
  tieType: 'classic',
  colorName: 'كحلي ملكي',
  colorHex: '#18345E',
  pattern: 'striped',
  material: 'حرير طبيعي',
  price: 95,
  notes: '',
};

export function normalizeNecktieStudioDesign(
  raw?: Partial<NecktieStudioDesign> | null
): NecktieStudioDesign {
  const validType = NECKTIE_CATEGORIES.find((c) => c.id === raw?.tieType)?.id || 'classic';
  const validPattern =
    NECKTIE_PATTERNS.find((p) => p.id === raw?.pattern)?.id ||
    (validType === 'knitted' ? 'knitted_weave' : 'solid');
  const colorName = (raw?.colorName || '').trim() || DEFAULT_NECKTIE_STUDIO_DESIGN.colorName;
  const colorHex = (raw?.colorHex || '').trim() || DEFAULT_NECKTIE_STUDIO_DESIGN.colorHex;
  const material = (raw?.material || '').trim() || (validType === 'knitted' ? 'صوف' : 'حرير طبيعي');
  const price = Math.max(0, Number(raw?.price ?? DEFAULT_NECKTIE_STUDIO_DESIGN.price) || 0);
  return {
    tieType: validType,
    colorName,
    colorHex,
    pattern: validPattern,
    material,
    price,
    notes: raw?.notes ? String(raw.notes) : '',
  };
}

export interface NecktieProductView {
  id: string;
  workshopId?: string;
  name: string;
  tieType: NecktieType;
  tieTypeLabel: string;
  color: string;
  colorHex: string;
  pattern: string;
  patternLabel: string;
  material: string;
  price: number;
  quantity: number;
  minAlertThreshold: number;
  description: string;
  imageUrl: string;
  resolvedImageSrc: string;
  isLowStock: boolean;
  isOutOfStock: boolean;
  createdAt: string;
  updatedAt: string;
  rawFabric: InventoryFabric;
}

export function parseNecktieFromFabric(fabric: InventoryFabric): NecktieProductView {
  const rawCat = (fabric.category || '').trim();
  const typePart = rawCat.toLowerCase().startsWith(NECKTIE_CATEGORY_PREFIX)
    ? rawCat.slice(NECKTIE_CATEGORY_PREFIX.length).trim()
    : 'classic';
  const catMeta = getNecktieCategoryMeta(typePart);
  const tieType = catMeta.id;

  const rawSku = (fabric.skuCode || '').trim();
  const patternKey = rawSku.startsWith('pat:') ? rawSku.slice(4).trim() : rawSku || 'solid';
  const patternLabel = getNecktiePatternLabel(patternKey);

  const imageUrl = (fabric.imageUrl || fabric.location || catMeta.presetKey).trim();
  const resolvedImageSrc = resolveNecktieImageSrc(imageUrl, tieType);

  const qty = Math.max(0, Math.round(Number(fabric.quantity) || 0));
  const threshold = Math.max(0, Math.round(Number(fabric.minAlertThreshold ?? 3)));

  return {
    id: fabric.id,
    workshopId: fabric.workshopId,
    name: fabric.name || 'كرفتة أنيقة',
    tieType,
    tieTypeLabel: catMeta.label,
    color: fabric.color || 'كحلي ملكي',
    colorHex: fabric.colorHex || '#18345E',
    pattern: patternKey,
    patternLabel,
    material: fabric.composition || 'حرير طبيعي',
    price: Math.max(0, Number(fabric.sellingPrice ?? 0) || 0),
    quantity: qty,
    minAlertThreshold: threshold,
    description: fabric.notes || '',
    imageUrl,
    resolvedImageSrc,
    isOutOfStock: qty === 0,
    isLowStock: qty > 0 && qty <= threshold,
    createdAt: fabric.createdAt,
    updatedAt: fabric.updatedAt,
    rawFabric: fabric,
  };
}

export interface NecktieDraftInput {
  name: string;
  tieType: NecktieType;
  color: string;
  colorHex: string;
  pattern: string;
  material: string;
  price: number;
  quantity: number;
  minAlertThreshold: number;
  description: string;
  imageUrl: string;
}

export function buildFabricInputFromNecktie(
  draft: NecktieDraftInput,
  workshopId: string
): Omit<InventoryFabric, 'id' | 'createdAt' | 'updatedAt'> {
  const catMeta = getNecktieCategoryMeta(draft.tieType);
  const cleanImage = (draft.imageUrl || catMeta.presetKey).trim();
  const isShortLocation = cleanImage.length <= 100 && !cleanImage.startsWith('data:');

  return {
    workshopId,
    name: draft.name.trim().slice(0, 100),
    category: `${NECKTIE_CATEGORY_PREFIX}${catMeta.id}`,
    skuCode: `pat:${(draft.pattern || 'solid').trim()}`.slice(0, 40),
    composition: (draft.material || 'حرير طبيعي').trim().slice(0, 100),
    color: (draft.color || 'كحلي ملكي').trim().slice(0, 60),
    colorHex: (draft.colorHex || '#18345E').trim().slice(0, 20),
    quantity: Math.max(0, Math.round(Number(draft.quantity) || 0)),
    unit: 'piece',
    sellingPrice: Math.max(0, parseFloat((Number(draft.price) || 0).toFixed(2))),
    minAlertThreshold: Math.max(0, Math.round(Number(draft.minAlertThreshold) || 0)),
    location: isShortLocation ? cleanImage : catMeta.presetKey,
    imageUrl: cleanImage,
    notes: draft.description.trim().slice(0, 500),
  };
}

/**
 * Compresses an uploaded image file to a lightweight Data URL (<= ~35KB)
 * so it displays crisply on cards and stays safely within Firestore limits.
 */
export function compressNecktieImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        const maxWidth = 480;
        const maxHeight = 360;
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / Math.max(1, width), maxHeight / Math.max(1, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة'));
          return;
        }
        ctx.fillStyle = '#F5EFE4';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        if (dataUrl.length > 48000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.62);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
