import {
  fetchGitHubUser,
  friendlyErrorMessage,
  normalizeUsername,
} from "../src/lib/github.js";
import { resolveZodiac, validateZodiacParams } from "../src/lib/zodiac.js";
import { computeCompatibility } from "../src/lib/compat.js";
import { renderCompatCard } from "../src/render/compat.js";
import {
  parseCacheSeconds,
  parseWidth,
  sanitizeText,
  sendErrorSvg,
  sendSvg,
  USERNAME_RE,
} from "../src/lib/respond.js";

const ERROR_TITLE = "Zodiac compatibility error";

/** Reads user1/sign1/birthdate1/name1 (or the …2 set) from the query. */
function readPerson(params, n) {
  return {
    username: normalizeUsername(params.get(`user${n}`)),
    sign: params.get(`sign${n}`) || undefined,
    birthdate: params.get(`birthdate${n}`) || undefined,
    name: sanitizeText(params.get(`name${n}`), 24),
  };
}

/** Error text for one person's params, prefixed with which user it is about. */
function personError(person, n) {
  if (!person.username) return `Missing ?user${n}= parameter`;
  if (!USERNAME_RE.test(person.username)) return `Invalid GitHub username for user${n}`;
  const paramError = validateZodiacParams(person);
  return paramError ? `user${n}: ${paramError}` : null;
}

export default async function handler(req, res) {
  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const people = [readPerson(url.searchParams, 1), readPerson(url.searchParams, 2)];
    const width = parseWidth(url.searchParams.get("width"));
    const cacheSeconds = parseCacheSeconds(url.searchParams.get("cache_seconds"));

    for (const [i, person] of people.entries()) {
      const error = personError(person, i + 1);
      if (error) return sendErrorSvg(res, 400, error, ERROR_TITLE);
    }

    // Confirms both accounts exist and gets the canonical login casing.
    const users = await Promise.all(people.map((p) => fetchGitHubUser(p.username)));

    const zodiacs = people.map(
      (p, i) =>
        resolveZodiac({ username: users[i].username, birthdate: p.birthdate, sign: p.sign })
          .zodiac,
    );
    const result = computeCompatibility(zodiacs[0], zodiacs[1], {
      login1: users[0].username,
      login2: users[1].username,
    });
    const svg = renderCompatCard({
      people: people.map((p, i) => ({
        login: users[i].username,
        display: p.name || users[i].username,
      })),
      zodiacs,
      result,
      meta: { width },
    });

    return sendSvg(res, svg, cacheSeconds);
  } catch (err) {
    console.error("Zodiac compat error:", err?.message);
    return sendErrorSvg(res, err?.statusCode || 500, friendlyErrorMessage(err), ERROR_TITLE);
  }
}
