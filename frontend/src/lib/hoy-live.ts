export type Match = {
  id: string;
  sport: string;
  competition: string;
  home_team: string;
  away_team: string;
  home_score?: number | null;
  away_score?: number | null;
  status: string;
  minute?: string | null;
  start_time?: string | null;
  tv?: string | null;
  category?: string;
  argentina_relevance?: string | null;
  argentina_team?: string | null;
  relevance_score?: number | null;
};

type Section = {
  key: string;
  title: string;
  items: Match[];
};

export type HoyData = {
  date?: string;
  updated_at?: string;
  hero?: Match | null;
  matches: Match[];
  sections?: Section[];
};

const FETCH_TIMEOUT_MS=12000;
export function extractHoyData(json: unknown): HoyData {
  const root = toRecord(json);
  const directData = toRecord(root.data);

  return {
    date: pickString(directData.date, root.date),
    updated_at: pickString(directData.updated_at, root.updated_at),
    hero: toMatchOrNull(directData.hero??root.hero),
    matches: toMatchArray(directData.matches??root.matches),
    sections: toSections(directData.sections??root.sections),
  };
}

function toSections(raw: unknown): Section[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((section) => {
      const record = toRecord(section);
      return {
        key: pickString(record.key) || "section",
        title: pickString(record.title) || "Sección",
        items: toMatchArray(record.items),
      };
    })
    .filter((section) => section.items.length > 0 || section.key);
}

function toMatchArray(raw: unknown): Match[] {
  return toRecordArray(raw)
    .map((item) => toMatch(item))
    .filter((match): match is Match => Boolean(match));
}

function toMatchOrNull(raw: unknown): Match | null {
  const record = toRecord(raw);
  return toMatch(record);
}

function toMatch(raw: Record<string, unknown>): Match | null {
  const homeTeam = pickString(raw.home_team, raw.homeTeam, raw.local, raw.home, raw.participant, raw.player) || "";
  const awayTeam = pickString(raw.away_team, raw.awayTeam, raw.visitante, raw.away, raw.rival, raw.opponent) || "";

  if (!homeTeam) return null;

  return {
    id: pickString(raw.id, raw.match_id, raw.matchId, raw.slug) || `${homeTeam}-${awayTeam || "evento"}`,
    sport: pickString(raw.sport, raw.deporte, raw.discipline) || "",
    competition: pickString(raw.competition, raw.league, raw.torneo, raw.event) || "",
    home_team: homeTeam,
    away_team: awayTeam,
    home_score: toNullableNumber(raw.home_score ?? raw.homeScore ?? raw.score_home),
    away_score: toNullableNumber(raw.away_score ?? raw.awayScore ?? raw.score_away),
    status: pickString(raw.status, raw.state, raw.estado) || "upcoming",
    minute: pickString(raw.minute, raw.clock, raw.game_minute, typeof raw.minute==="number"?String(raw.minute):undefined),
    start_time: pickString(raw.start_time, raw.startTime, raw.time),
    tv: pickString(raw.tv, raw.channel, raw.broadcast),
    category: pickString(raw.category, raw.tag, raw.segment, raw.section),
    argentina_relevance: pickString(raw.argentina_relevance, raw.argentinaRelevance),
    argentina_team: pickString(raw.argentina_team, raw.argentinaTeam),
    relevance_score: toNullableNumber(raw.relevance_score ?? raw.relevanceScore),
  };
}

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function toRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? (value.filter((item) => typeof item === "object" && item !== null && !Array.isArray(item)) as Record<string, unknown>[])
    : [];
}

function pickString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value;
  }
  return undefined;
}

function toNullableNumber(value: unknown): number | null | undefined {
  if (value === null) return null;
  if (value === undefined || value === "") return undefined;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

export async function fetchHoyPayload(): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch("/api/proxy/api/hoy", {
      cache: "no-store",
      signal: controller.signal,
    });

    const text = await res.text();
    const payload = safeJsonParse(text);

    if (!res.ok) {
      const detail =
        pickString(
          (payload as Record<string, unknown>)?.error,
          (payload as Record<string, unknown>)?.detail,
          (payload as Record<string, unknown>)?.message,
        ) || `HTTP ${res.status}`;
      throw new Error(detail);
    }

    return payload;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Timeout al consultar portada de hoy");
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

function safeJsonParse(text: string): unknown {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    console.warn("[hoy] invalid JSON payload from proxy");
    return {};
  }
}


