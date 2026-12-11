/** Shared response helpers for the SVG endpoints (api/card.js, api/compat.js). */

export function sendSvg(res, svg, cacheSeconds = 14400) {
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`,
  );
  res.status(200).send(svg);
}

export function sendErrorSvg(res, status, message, title = "Zodiac card error") {
  const text = message.length > 60 ? `${message.slice(0, 59)}…` : message;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="600" height="300" xmlns="http://www.w3.org/2000/svg">
  <rect width="600" height="300" rx="16" fill="#141018"/>
  <text x="40" y="140" fill="#f0a0a0" font-size="20" font-family="Georgia, serif">${escapeAttr(title)}</text>
  <text x="40" y="175" fill="#c8b8c0" font-size="14" font-family="Georgia, serif">${escapeAttr(text)}</text>
</svg>`;
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(status).send(svg);
}

export function escapeAttr(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function sanitizeText(value, maxLen) {
  if (value == null || value === "") return "";
  return String(value)
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, maxLen);
}

/** Optional ?width=240..900 (default handled in the renderer). */
export function parseWidth(value) {
  if (value == null || value === "") return undefined;
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(240, Math.min(900, Math.round(n)));
}

const DEFAULT_CACHE_SECONDS = 14400;
const MAX_CACHE_SECONDS = 86400;

/** Optional ?cache_seconds=14400..86400 (clamped, default 14400). */
export function parseCacheSeconds(value) {
  if (value == null || value === "") return DEFAULT_CACHE_SECONDS;
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_CACHE_SECONDS;
  return Math.max(DEFAULT_CACHE_SECONDS, Math.min(MAX_CACHE_SECONDS, Math.round(n)));
}

export const USERNAME_RE = /^[a-zA-Z0-9-]{1,39}$/;
