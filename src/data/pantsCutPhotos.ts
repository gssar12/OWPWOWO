import { CanonicalPantsCutId } from './pantsOptions';
import slimFitTrousersImg from '../assets/images/slim_fit_trousers_1796738405676.jpg';
import classicFitTrousersImg from '../assets/images/classic_fit_trousers_1796738405147.jpg';
import straightFitTrousersImg from '../assets/images/straight_fit_trousers_1796738405967.jpg';
import taperedFitTrousersImg from '../assets/images/tapered_fit_trousers_1796738407142.jpg';
import relaxedFitTrousersImg from '../assets/images/relaxed_fit_trousers_1796738405794.jpg';

export interface PantsCutStudioPhoto {
  src: string;
  alt: string;
  caption: string;
}

export const PANTS_CUT_STUDIO_PHOTOS: Partial<Record<CanonicalPantsCutId, PantsCutStudioPhoto>> = {
  slim_fit: {
    src: slimFitTrousersImg,
    alt: 'نموذج Slim Fit - ضيق نسبيًا لتفصيل البنطلون الرجالي',
    caption: 'قصة ضيقة نسبيًا تُبرز تناسق الساق مع انسياب قماش التفصيل',
  },
  regular_fit: {
    src: classicFitTrousersImg,
    alt: 'نموذج Regular Fit - متوسط لتفصيل البنطلون الرجالي',
    caption: 'مساحة مريحة متوازنة في الفخذ والساق بوقفة رسمية ومريحة',
  },
  straight_fit: {
    src: straightFitTrousersImg,
    alt: 'نموذج Straight Fit - مستقيم لتفصيل البنطلون الرجالي',
    caption: 'عرض متقارب ومستقيم من الفخذ والركبة حتى أسفل البنطلون',
  },
  tapered_fit: {
    src: taperedFitTrousersImg,
    alt: 'نموذج Tapered Fit - واسع من الأعلى ويضيق تدريجيًا للأسفل',
    caption: 'راحة واضحة في الأعلى مع تضييق تدريجي محسوب نحو الكاحل',
  },
  wide_fit: {
    src: relaxedFitTrousersImg,
    alt: 'نموذج Wide Fit - واسع لتفصيل البنطلون الرجالي',
    caption: 'سعة واضحة عند الحوض والفخذ والساق لحركة مريحة وانسياب كامل',
  },
};
