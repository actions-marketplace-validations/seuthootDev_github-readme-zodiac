import {
  fetchGitHubProfile,
  fetchActivity,
  friendlyErrorMessage,
  normalizeUsername,
} from "../src/lib/github.js";
import { resolveZodiac, validateZodiacParams } from "../src/lib/zodiac.js";
import { calculateStats } from "../src/lib/stats.js";
import { dailyForecast } from "../src/lib/forecast.js";
import { renderZodiacCard } from "../src/render/card.js";
import { mercuryRetrograde } from "../src/lib/retrograde.js";
import {
  parseCacheSeconds,
  parseWidth,
  sanitizeText,
  sendErrorSvg,
  sendSvg,
  USERNAME_RE,
} from "../src/lib/respond.js";

export default async function handler(req, res) {
  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const username = normalizeUsername(url.searchParams.get("username"));
    const birthdate = url.searchParams.get("birthdate") || undefined;
    const sign = url.searchParams.get("sign") || undefined;
    const role = sanitizeText(url.searchParams.get("role"), 40);
    const name = sanitizeText(url.searchParams.get("name"), 32);
    const width = parseWidth(url.searchParams.get("width"));
    const cacheSeconds = parseCacheSeconds(url.searchParams.get("cache_seconds"));

    if (!username) {
      return sendErrorSvg(res, 400, "Missing ?username= parameter");
    }
    if (!USERNAME_RE.test(username)) {
      return sendErrorSvg(res, 400, "Invalid GitHub username");
    }
    const paramError = validateZodiacParams({ sign, birthdate });
    if (paramError) {
      return sendErrorSvg(res, 400, paramError);
    }

    const [profile, activity] = await Promise.all([
      fetchGitHubProfile(username),
      fetchActivity(username),
    ]);
    if (role) profile.role = role;
    if (name) profile.name = name;

    const { zodiac, source } = resolveZodiac({
      username: profile.username,
      birthdate,
      sign,
    });
    // Stats values from GitHub; which 3 bars show comes from the zodiac sign
    const stats = calculateStats(profile);
    const svg = renderZodiacCard({
      profile,
      zodiac,
      stats,
      activity,
      forecast: dailyForecast({
        username: profile.username,
        signId: zodiac.id,
        languages: profile.languages,
      }),
      meta: { source, width, retrograde: mercuryRetrograde() },
    });

    return sendSvg(res, svg, cacheSeconds);
  } catch (err) {
    console.error("Zodiac card error:", err?.message);
    return sendErrorSvg(res, err?.statusCode || 500, friendlyErrorMessage(err));
  }
}
