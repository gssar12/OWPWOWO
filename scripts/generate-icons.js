import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

// 1. High-Precision Master SVG for Atelier Ghorzah
// Features:
// - Deep Royal Midnight Navy gradient background
// - Concentric fine gold embroidery ring and stitched border
// - Vibrant 24K gold gradient stitches (#FFFBEB -> #FBBF24 -> #D97706)
// - Precision surgical-steel needle with metallic bevel highlight & realistic eyelet
// - Golden silk thread passing through the eyelet
function generateSvg({ maskable = false }) {
  // If maskable, full bleed rectangle (no rx) and artwork kept strictly within 80% safe zone (center 410px, padding ~56px)
  const bgRx = maskable ? 0 : 116;
  const scale = maskable ? 0.78 : 0.88;
  const translate = (512 * (1 - scale)) / 2;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <!-- Background Luxury Gradient -->
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#081426" />
      <stop offset="50%" stop-color="#0F2242" />
      <stop offset="100%" stop-color="#060E1B" />
    </linearGradient>

    <!-- 24K Pure Gold Thread Gradient -->
    <linearGradient id="goldThread" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FDE68A" />
      <stop offset="40%" stop-color="#F59E0B" />
      <stop offset="85%" stop-color="#D97706" />
      <stop offset="100%" stop-color="#B45309" />
    </linearGradient>

    <!-- Needle Metallic Gleam -->
    <linearGradient id="needleMetal" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="35%" stop-color="#E2E8F0" />
      <stop offset="70%" stop-color="#CBD5E1" />
      <stop offset="100%" stop-color="#94A3B8" />
    </linearGradient>

    <!-- Needle Eye Hollow Shadow -->
    <linearGradient id="needleEyeDark" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#050B14" />
      <stop offset="100%" stop-color="#0F2242" />
    </linearGradient>

    <!-- Golden Outer Rim Gradient -->
    <linearGradient id="goldRim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FDE68A" stop-opacity="0.9" />
      <stop offset="30%" stop-color="#F59E0B" stop-opacity="0.6" />
      <stop offset="70%" stop-color="#D97706" stop-opacity="0.8" />
      <stop offset="100%" stop-color="#FCD34D" stop-opacity="0.95" />
    </linearGradient>

    <!-- Soft Glow Filter -->
    <filter id="goldGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="6" flood-color="#F59E0B" flood-opacity="0.45" />
    </filter>

    <filter id="medallionShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="8" stdDeviation="16" flood-color="#000000" flood-opacity="0.55" />
    </filter>
  </defs>

  <!-- 1. Luxury Canvas Background -->
  <rect width="512" height="512" rx="${bgRx}" fill="url(#bgGrad)" />

  <!-- Outer Decorative Stitched Border (Only if non-maskable or within safe zone) -->
  ${
    maskable
      ? `<rect x="36" y="36" width="440" height="440" rx="96" fill="none" stroke="url(#goldRim)" stroke-width="3" stroke-dasharray="10 8" stroke-opacity="0.4" />`
      : `<rect x="22" y="22" width="468" height="468" rx="98" fill="none" stroke="url(#goldRim)" stroke-width="4" stroke-dasharray="12 8" stroke-opacity="0.5" />
         <rect x="32" y="32" width="448" height="448" rx="88" fill="none" stroke="url(#goldRim)" stroke-width="1.5" stroke-opacity="0.3" />`
  }

  <!-- 2. Scaled & Centered Emblem Group -->
  <g transform="translate(${translate}, ${translate}) scale(${scale})" filter="url(#medallionShadow)">
    
    <!-- Fine Circular Guilloche Texture -->
    <circle cx="256" cy="256" r="190" fill="none" stroke="#F59E0B" stroke-width="1.2" stroke-opacity="0.15" />
    <circle cx="256" cy="256" r="176" fill="none" stroke="#F59E0B" stroke-width="1" stroke-dasharray="4 6" stroke-opacity="0.25" />
    <circle cx="256" cy="256" r="148" fill="none" stroke="#F59E0B" stroke-width="0.8" stroke-opacity="0.12" />

    <!-- Scaled Tailor Stitch Geometry (Original 32x32 scaled to ~320x320 centered at 256,256) -->
    <!-- Translate: center 256, 256. Scale factor: 10. Origin (16, 16) -> (256, 256) -->
    <g transform="translate(256, 256) scale(10) translate(-16, -16)" filter="url(#goldGlow)">
      
      <!-- 3 Top-Left Embroidered Stitches -->
      <path
        d="M 6.22 18.08 A 10 10 0 0 1 6.39 13.24"
        stroke="url(#goldThread)"
        stroke-width="2.9"
        stroke-linecap="round"
      />
      <path
        d="M 7.43 10.85 A 10 10 0 0 1 10.85 7.43"
        stroke="url(#goldThread)"
        stroke-width="2.9"
        stroke-linecap="round"
      />
      <path
        d="M 13.24 6.39 A 10 10 0 0 1 18.08 6.22"
        stroke="url(#goldThread)"
        stroke-width="2.9"
        stroke-linecap="round"
      />

      <!-- Bottom-Right Flowing Silk Thread Arc -->
      <path
        d="M 25.78 13.92 A 10 10 0 0 1 13.92 25.78"
        stroke="url(#goldThread)"
        stroke-width="2.9"
        stroke-linecap="round"
      />

      <!-- Precision Sculpted Tailor Needle in Center -->
      <g transform="translate(16 16) rotate(45)">
        <!-- Needle Body -->
        <path
          fill-rule="evenodd"
          clip-rule="evenodd"
          d="M 0 -13.2 C 1.75 -13.2, 2.6 -11.8, 2.45 -9.0 L 1.5 2.5 L 0.45 13.0 C 0.2 13.6, -0.2 13.6, -0.45 13.0 L -1.5 2.5 L -2.45 -9.0 C -2.6 -11.8, -1.75 -13.2, 0 -13.2 Z M 0 -10.5 C 0.75 -10.5, 1.05 -9.6, 1.05 -7.8 C 1.05 -6.0, 0.75 -5.1, 0 -5.1 C -0.75 -5.1, -1.05 -6.0, -1.05 -7.8 C -1.05 -9.6, -0.75 -10.5, 0 -10.5 Z"
          fill="url(#needleMetal)"
        />

        <!-- Needle Eye Hollow -->
        <ellipse cx="0" cy="-7.8" rx="0.9" ry="2.6" fill="url(#needleEyeDark)" />

        <!-- Gold Thread passing through needle eye -->
        <path
          d="M -2.2 -6.5 C -0.8 -7.5, 0.8 -8.2, 2.5 -7.2"
          stroke="url(#goldThread)"
          stroke-width="0.8"
          stroke-linecap="round"
          fill="none"
        />
      </g>
    </g>
  </g>
</svg>`;
}

async function run() {
  const publicDir = path.resolve('public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  // 1. Generate Master Standard SVG
  const standardSvg = generateSvg({ maskable: false });
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), standardSvg, 'utf8');
  console.log('✓ Written public/icon.svg');

  // 2. Generate Maskable SVG
  const maskableSvg = generateSvg({ maskable: true });

  // 3. Render 512x512 PWA Icon
  await sharp(Buffer.from(standardSvg))
    .resize(512, 512, { kernel: sharp.kernel.lanczos3 })
    .png({ compressionLevel: 9, adaptiveFiltering: true, quality: 100 })
    .toFile(path.join(publicDir, 'pwa-512x512.png'));
  console.log('✓ Rendered public/pwa-512x512.png (512x512, Lanczos3)');

  // 4. Render 192x192 PWA Icon
  await sharp(Buffer.from(standardSvg))
    .resize(192, 192, { kernel: sharp.kernel.lanczos3 })
    .png({ compressionLevel: 9, adaptiveFiltering: true, quality: 100 })
    .toFile(path.join(publicDir, 'pwa-192x192.png'));
  console.log('✓ Rendered public/pwa-192x192.png (192x192, Lanczos3)');

  // 5. Render Apple Touch Icon (180x180 & 512 compatible)
  await sharp(Buffer.from(standardSvg))
    .resize(180, 180, { kernel: sharp.kernel.lanczos3 })
    .png({ compressionLevel: 9, quality: 100 })
    .toFile(path.join(publicDir, 'apple-touch-icon.png'));
  console.log('✓ Rendered public/apple-touch-icon.png (180x180, Lanczos3)');

  // 6. Render 512x512 Maskable Icon for Android Adaptive Icons
  await sharp(Buffer.from(maskableSvg))
    .resize(512, 512, { kernel: sharp.kernel.lanczos3 })
    .png({ compressionLevel: 9, adaptiveFiltering: true, quality: 100 })
    .toFile(path.join(publicDir, 'pwa-maskable-512x512.png'));
  console.log('✓ Rendered public/pwa-maskable-512x512.png (512x512 Full Bleed Safe Zone)');
}

run().catch(err => {
  console.error('Failed to generate icons:', err);
  process.exit(1);
});
