import fs from "node:fs";

// Create a minimal 1x1 or abstract gradient WebP buffer or SVG poster
// For robust local poster frames without external dependencies:
const darkSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
  <defs>
    <radialGradient id="g1" cx="30%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#181512" />
      <stop offset="60%" stop-color="#080808" />
      <stop offset="100%" stop-color="#000000" />
    </radialGradient>
    <radialGradient id="glint" cx="70%" cy="30%" r="20%">
      <stop offset="0%" stop-color="#f64302" stop-opacity="0.15" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>
    <filter id="noise">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
      <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.04 0" />
    </filter>
  </defs>
  <rect width="1920" height="1080" fill="url(#g1)" />
  <rect width="1920" height="1080" fill="url(#glint)" />
  <path d="M-100,600 C400,300 900,800 1500,400 C1800,200 2000,500 2100,450" fill="none" stroke="#222" stroke-width="2" opacity="0.6"/>
  <path d="M-50,750 C450,450 950,950 1550,550 C1850,350 2050,650 2150,600" fill="none" stroke="#f64302" stroke-width="1" opacity="0.25"/>
  <rect width="1920" height="1080" filter="url(#noise)" />
</svg>`;

const lightSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
  <defs>
    <linearGradient id="g2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f5f2f2" />
      <stop offset="50%" stop-color="#ebe7e7" />
      <stop offset="100%" stop-color="#dfdbdf" />
    </linearGradient>
    <filter id="noise2">
      <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="3" stitchTiles="stitch" />
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.03 0" />
    </filter>
  </defs>
  <rect width="1920" height="1080" fill="url(#g2)" />
  <circle cx="80%" cy="20%" r="500" fill="#fcf9f9" opacity="0.6" filter="blur(60px)"/>
  <circle cx="20%" cy="80%" r="400" fill="#e0dcde" opacity="0.8" filter="blur(50px)"/>
  <rect width="1920" height="1080" filter="url(#noise2)" />
</svg>`;

const textureSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#e8e5e8" />
      <stop offset="100%" stop-color="#dedade" />
    </linearGradient>
    <pattern id="contour" width="80" height="80" patternUnits="userSpaceOnUse">
      <path d="M0 40 Q 20 20, 40 40 T 80 40" fill="none" stroke="#cfcacf" stroke-width="1.5"/>
      <path d="M0 80 Q 20 60, 40 80 T 80 80" fill="none" stroke="#cfcacf" stroke-width="1.5"/>
    </pattern>
    <filter id="stipple">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="4" stitchTiles="stitch" />
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.06 0" />
    </filter>
  </defs>
  <rect width="800" height="800" fill="url(#bg)" />
  <rect width="800" height="800" fill="url(#contour)" opacity="0.7"/>
  <rect width="800" height="800" filter="url(#stipple)" />
</svg>`;

fs.writeFileSync("public/media/hero-poster.svg", darkSvg);
fs.writeFileSync("public/media/light-poster.svg", lightSvg);
fs.writeFileSync("public/media/texture-card.svg", textureSvg);
console.log("SVG local background assets created successfully.");
