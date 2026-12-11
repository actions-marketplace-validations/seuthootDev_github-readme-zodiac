import { drawCharacter, INK } from "./characters.js";
import {
  escapeXml,
  renderConfetti,
  sparklePath,
  textWidth,
  wrapText,
} from "./card.js";
import { EMBEDDED_FONT_CSS } from "../data/embedded-fonts.js";
import constellationIcons from "../data/constellation-bg-icons.js";
import signIcons from "../data/sign-icons.js";

/** Same design space as the single card, so the two sit nicely together. */
const WIDTH = 600;
const HEIGHT = 320;
/** Default on-page size: a bit wider than the card, it holds two people. */
const DEFAULT_DISPLAY_WIDTH = 480;
const MUTED = "#7a6a80";

const KIND_LABEL = {
  harmonious: "harmonious",
  tension: "creative tension",
  attraction: "opposites attract",
  neutral: "neutral",
};

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function truncate(str, max) {
  const s = String(str ?? "");
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function capitalize(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : "";
}

/** Small line-drawn aspect glyph (the fonts have no astrology symbols), centered at (x, y). */
function aspectGlyph(id, x, y, color) {
  const attrs = `fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
  const shapes = {
    conjunction: `<circle cx="-1.5" cy="2" r="4.5"/><path d="M1.8 -1.3 L6.5 -6.5"/>`,
    "semi-sextile": `<path d="M-6 -5 L0 5 L6 -5 M-6 6.5 H6"/>`,
    sextile: `<path d="M0 -7 V7 M-6 -3.5 L6 3.5 M-6 3.5 L6 -3.5"/>`,
    square: `<rect x="-6" y="-6" width="12" height="12" rx="1"/>`,
    trine: `<path d="M0 -7 L7 5.5 H-7 Z"/>`,
    quincunx: `<path d="M-6 5 L0 -5 L6 5 M-6 -6.5 H6"/>`,
    opposition: `<circle cx="-4" cy="4" r="3"/><circle cx="4" cy="-4" r="3"/><path d="M-1.8 1.8 L1.8 -1.8"/>`,
  };
  return `<g transform="translate(${x} ${y})" ${attrs}>${shapes[id] || ""}</g>`;
}

/** One developer: constellation + chibi sticker, name, sign pill and element tag. */
function renderPerson({ person, zodiac, cx, uid, bobDelay }) {
  const colors = zodiac.colors;
  const cy = 98;
  const art = drawCharacter(zodiac.id);
  const icon = constellationIcons[zodiac.id];
  const glyph = signIcons[zodiac.id];
  const cw = 200;
  const ch = 172;
  const cxLeft = cx - cw / 2;
  const constellation = icon
    ? `<mask id="${uid}" maskUnits="userSpaceOnUse" x="${cxLeft}" y="12" width="${cw}" height="${ch}">
      <image href="${icon}" x="${cxLeft}" y="12" width="${cw}" height="${ch}" preserveAspectRatio="xMidYMid meet"/>
    </mask>
    <rect x="${cxLeft}" y="12" width="${cw}" height="${ch}" fill="${colors.accent}" opacity="0.5" mask="url(#${uid})">
      <animate attributeName="opacity" values="0.35;0.6;0.35" dur="6s" begin="${bobDelay}s" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" repeatCount="indefinite"/>
    </rect>`
    : "";

  const label = zodiac.sign.toUpperCase();
  const pillH = 24;
  const pillW = Math.round(textWidth(label, 12, 0.72) + (glyph ? 42 : 24));
  const pillX = Math.round(cx - pillW / 2);
  const pillY = 206;
  const textX = glyph ? pillX + 32 : pillX + 12;
  const tag = [zodiac.element, zodiac.planet].filter(Boolean).join(" · ");

  return `
    <circle cx="${cx}" cy="${cy}" r="68" fill="#ffffff" opacity="0.55"/>
    <circle cx="${cx}" cy="${cy}" r="68" fill="none" stroke="${colors.accent}" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round" opacity="0.5"/>
    ${constellation}
    <ellipse cx="${cx}" cy="${cy + 60}" rx="28" ry="4" fill="${colors.text}" opacity="0.08"/>
    ${
      art
        ? `<g>
      <animateTransform attributeName="transform" type="translate" values="0 0; 0 -4; 0 0" dur="2.8s" begin="${bobDelay}s" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" repeatCount="indefinite"/>
      <g transform="translate(${cx - 51} ${cy - 53}) scale(0.85)">
        ${art}
      </g>
    </g>`
        : ""
    }
    <text class="body" x="${cx}" y="194" text-anchor="middle" fill="${colors.text}" font-size="17" font-weight="800">${escapeXml(truncate(person.display, 18))}</text>
    <rect x="${pillX}" y="${pillY}" width="${pillW}" height="${pillH}" rx="12" fill="${colors.accent}"/>
    ${
      glyph
        ? `<image href="${glyph}" x="${pillX + 9}" y="${pillY + 3}" width="18" height="18" preserveAspectRatio="xMidYMid meet"/>`
        : ""
    }
    <text class="title" x="${textX}" y="${pillY + 17}" fill="#ffffff" font-size="12" font-weight="700" letter-spacing="1.4">${escapeXml(label)}</text>
    <text class="body" x="${cx}" y="248" text-anchor="middle" fill="${colors.muted}" font-size="11" font-weight="700">${escapeXml(tag)}</text>`;
}

/**
 * Ring meter with the score in the middle. Static on purpose: README embeds can
 * show a single frame, and a fill-in animation would freeze at an empty ring.
 */
function renderMeter(score, uid) {
  const cx = 300;
  const cy = 120;
  const r = 42;
  const circumference = 2 * Math.PI * r;
  const filled = ((clamp(score, 0, 100) / 100) * circumference).toFixed(1);
  const total = circumference.toFixed(1);
  return `
    <circle cx="${cx}" cy="${cy}" r="${r + 12}" fill="#ffffff" opacity="0.55"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${INK}" stroke-width="10" opacity="0.08"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="url(#${uid}-meter)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${filled} ${total}" transform="rotate(-90 ${cx} ${cy})"/>
    <text class="title" x="${cx}" y="${cy + 9}" text-anchor="middle" fill="${INK}" font-size="30" font-weight="700">${score}</text>
    <text class="body" x="${cx}" y="${cy + 25}" text-anchor="middle" fill="${MUTED}" font-size="10" font-weight="800" letter-spacing="1">/ 100</text>`;
}

/** Aspect name with its glyph, the relation kind, and the element pairing. */
function renderCenter(result, uid) {
  const { aspect, elements } = result;
  const nameW = textWidth(aspect.name, 20, 0.52);
  const glyphX = Math.round(300 - nameW / 2 - 8);
  const elementText = `${capitalize(elements.first)} + ${capitalize(elements.second)}`;
  const pillW = Math.round(textWidth(elementText, 11, 0.62) + 22);
  return `
    <text class="title" x="300" y="30" text-anchor="middle" fill="${MUTED}" font-size="10" font-weight="700" letter-spacing="2">DEV COMPATIBILITY</text>
    ${aspectGlyph(aspect.id, glyphX, 51, INK)}
    <text class="title" x="${glyphX + 14}" y="58" fill="${INK}" font-size="20" font-weight="600">${escapeXml(aspect.name)}</text>
    ${renderMeter(result.score, uid)}
    <text class="body" x="300" y="194" text-anchor="middle" fill="${MUTED}" font-size="10" font-weight="800" letter-spacing="1.2">${escapeXml(KIND_LABEL[aspect.kind].toUpperCase())}</text>
    <rect x="${300 - pillW / 2}" y="203" width="${pillW}" height="20" rx="10" fill="#ffffff" opacity="0.8"/>
    <text class="body" x="300" y="217" text-anchor="middle" fill="${INK}" font-size="11" font-weight="800">${escapeXml(elementText)}</text>
    <text class="body" x="300" y="240" text-anchor="middle" fill="${MUTED}" font-size="11" font-weight="700">${escapeXml(elements.label)}</text>`;
}

/** Speech bubble with the one-liner along the bottom, pointing at the meter. */
function renderLine(line) {
  const lines = wrapText(line, 72, 2);
  const x = 40;
  const y = 260;
  const w = 520;
  const h = 18 + lines.length * 16;
  const text = lines
    .map(
      (l, i) =>
        `<text class="body" x="300" y="${y + 22 + i * 16}" text-anchor="middle" fill="${INK}" font-size="13" font-weight="700" opacity="0.85">${escapeXml(l)}</text>`,
    )
    .join("\n    ");
  return `
    <path d="M290,${y + 1} L300,${y - 9} L310,${y + 1} Z" fill="#ffffff" opacity="0.8"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#ffffff" opacity="0.8"/>
    <path d="${sparklePath(x + 20, y + h / 2, 5)}" fill="${INK}" opacity="0.5"/>
    <path d="${sparklePath(x + w - 20, y + h / 2, 5)}" fill="${INK}" opacity="0.5"/>
    ${text}`;
}

/**
 * @param {{
 *   people: [{ login: string, display?: string }, { login: string, display?: string }],
 *   zodiacs: [object, object],
 *   result: ReturnType<typeof import("../lib/compat.js").computeCompatibility>,
 *   meta?: { width?: number },
 * }} input
 */
export function renderCompatCard({ people, zodiacs, result, meta = {} }) {
  const [p1, p2] = people.map((p) => ({ ...p, display: p.display || p.login || "developer" }));
  const [z1, z2] = zodiacs;
  const uid = `zc-${p1.login}-${p2.login}-${z1.id}-${z2.id}`.replace(/[^a-z0-9-]/gi, "");
  const label = `${p1.display} & ${p2.display}: ${z1.sign} + ${z2.sign}, ${result.aspect.name}, ${result.score}/100`;

  const displayWidth = clamp(Number(meta.width) || DEFAULT_DISPLAY_WIDTH, 240, 900);
  const displayHeight = Math.round((displayWidth / WIDTH) * HEIGHT);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${displayWidth}" height="${displayHeight}" viewBox="0 0 ${WIDTH} ${HEIGHT}" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(label)}">
  <title>${escapeXml(label)}</title>
  <desc>${escapeXml(result.line)}</desc>
  <defs>
    <linearGradient id="${uid}-bg" x1="0" y1="0" x2="1" y2="0.3">
      <stop offset="0%" stop-color="${z1.colors.bg1}"/>
      <stop offset="40%" stop-color="${z1.colors.bg0}"/>
      <stop offset="60%" stop-color="${z2.colors.bg0}"/>
      <stop offset="100%" stop-color="${z2.colors.bg1}"/>
    </linearGradient>
    <radialGradient id="${uid}-glow" cx="50%" cy="40%" r="45%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${uid}-meter" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${z1.colors.accent}"/>
      <stop offset="100%" stop-color="${z2.colors.accent}"/>
    </linearGradient>
    <clipPath id="${uid}-clip">
      <rect width="${WIDTH}" height="${HEIGHT}" rx="24"/>
    </clipPath>
    <clipPath id="${uid}-left"><rect width="${WIDTH / 2}" height="${HEIGHT}"/></clipPath>
    <clipPath id="${uid}-right"><rect x="${WIDTH / 2}" width="${WIDTH / 2}" height="${HEIGHT}"/></clipPath>
    <style>
${EMBEDDED_FONT_CSS}
      .title { font-family: Fredoka, 'Trebuchet MS', sans-serif; }
      .body { font-family: Nunito, 'Trebuchet MS', sans-serif; }
    </style>
  </defs>

  <g clip-path="url(#${uid}-clip)">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#${uid}-bg)"/>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#${uid}-glow)"/>
    <g clip-path="url(#${uid}-left)">${renderConfetti(`${p1.login}-${z1.id}`, z1.colors)}</g>
    <g clip-path="url(#${uid}-right)">${renderConfetti(`${p2.login}-${z2.id}`, z2.colors)}</g>

    ${renderPerson({ person: p1, zodiac: z1, cx: 108, uid: `${uid}-c1`, bobDelay: 0 })}
    ${renderPerson({ person: p2, zodiac: z2, cx: 492, uid: `${uid}-c2`, bobDelay: 1.4 })}
    ${renderCenter(result, uid)}
    ${renderLine(result.line)}
  </g>
  <rect x="3" y="3" width="${WIDTH - 6}" height="${HEIGHT - 6}" rx="21" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.8"/>
  <rect x="1" y="1" width="${WIDTH - 2}" height="${HEIGHT - 2}" rx="23" fill="none" stroke="${INK}" stroke-width="2" opacity="0.12"/>
</svg>`;
}

export const COMPAT_CARD_SIZE = {
  width: WIDTH,
  height: HEIGHT,
  defaultDisplayWidth: DEFAULT_DISPLAY_WIDTH,
};
