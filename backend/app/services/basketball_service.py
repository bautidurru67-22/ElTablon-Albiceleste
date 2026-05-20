from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import re
from datetime import datetime, timezone
from typing import Any

import httpx
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/124.0.0.0 Safari/537.36"
)

CACHE_TTL = 60
_CACHE: dict[str, tuple[float, dict]] = {}

LEAGUES = {
    "liga-nacional": {
        "label": "Liga Nacional",
        "fixture": "https://www.laliganacional.com.ar/laliga/fixture",
        "table": "https://www.laliganacional.com.ar/laliga/tabla-posiciones",
        "secondary": [
            "https://www.laliganacional.com.ar/laliga/",
            "https://quintocuartonea.com/",
        ],
    },
    "liga-argentina": {
        "label": "Liga Argentina",
        "fixture": "https://www.laliganacional.com.ar/laligaargentina/fixture",
        "table": "https://www.laliganacional.com.ar/laligaargentina/tabla-posiciones",
        "secondary": [
            "https://www.laliganacional.com.ar/laligaargentina/",
            "https://quintocuartonea.com/",
        ],
    },
    "liga-federal": {
        "label": "Liga Federal",
        "fixture": "https://www.argentina.basketball/",
        "table": "https://www.argentina.basketball/",
        "secondary": [
            "https://quintocuartonea.com/",
        ],
    },
}


def _cache_get(key: str):
    item = _CACHE.get(key)
    if not item:
        return None

    ts, value = item

    if asyncio.get_event_loop().time() - ts > CACHE_TTL:
        return None

    return value


def _cache_set(key: str, value: dict):
    _CACHE[key] = (asyncio.get_event_loop().time(), value)


def _safe_int(v: Any):
    if v is None:
        return None

    m = re.search(r"-?\d+", str(v))
    return int(m.group(0)) if m else None


async def _fetch(url: str):
    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(12.0, connect=4.0),
            follow_redirects=True,
            headers={
                "User-Agent": UA,
                "Accept-Language": "es-AR,es;q=0.9,en;q=0.8",
            },
        ) as client:
            r = await client.get(url)
            return r.status_code, r.text

    except Exception as e:
        logger.exception("basket fetch error %s", e)
        return None, ""


def _extract_json(html: str):
    soup = BeautifulSoup(html, "lxml")

    blobs = []

    for script in soup.select("script"):
        txt = script.string or script.get_text(" ", strip=True)

        if not txt:
            continue

        if "fixture" not in txt.lower() and "equipo" not in txt.lower():
            continue

        for match in re.finditer(r"(\{.*?\}|\[.*?\])", txt, flags=re.S):
            raw = match.group(1)

            if len(raw) < 80:
                continue

            try:
                blobs.append(json.loads(raw))
            except Exception:
                continue

    return blobs


def _walk(obj):
    if isinstance(obj, dict):
        yield obj
        for v in obj.values():
            yield from _walk(v)

    elif isinstance(obj, list):
        for i in obj:
            yield from _walk(i)


def _pick(d: dict, keys: list[str]):
    lowered = {str(k).lower(): v for k, v in d.items()}

    for k in keys:
        if k.lower() in lowered:
            return lowered[k.lower()]

    return None


def _parse_fixtures(blobs, competition_label):
    fixtures = []

    for blob in blobs:
        for d in _walk(blob):

            home = _pick(d, ["home", "local", "equipoLocal"])
            away = _pick(d, ["away", "visitante", "equipoVisitante"])

            if isinstance(home, dict):
                home = _pick(home, ["name", "nombre"])

            if isinstance(away, dict):
                away = _pick(away, ["name", "nombre"])

            if not home or not away:
                continue

            hs = _safe_int(_pick(d, ["home_score", "scoreLocal"]))
            aw = _safe_int(_pick(d, ["away_score", "scoreVisitante"]))

            date = _pick(d, ["date", "fecha", "datetime"])
            venue = _pick(d, ["venue", "estadio", "cancha"])
            round_name = _pick(d, ["round", "fase", "jornada"])

            status = "programado"

            if hs is not None and aw is not None:
                status = "finalizado"

            fixture_id = hashlib.md5(
                f"{competition_label}-{home}-{away}-{date}".encode()
            ).hexdigest()[:12]

            fixtures.append({
                "id": fixture_id,
                "home": str(home).strip(),
                "away": str(away).strip(),
                "home_score": hs,
                "away_score": aw,
                "status": status,
                "start_time": date,
                "venue": venue,
                "round": round_name,
            })

    return fixtures[:100]


def _parse_standings(blobs):
    standings = []

    for blob in blobs:
        for d in _walk(blob):

            team = _pick(d, ["team", "equipo", "club"])

            if isinstance(team, dict):
                team = _pick(team, ["name", "nombre"])

            if not team:
                continue

            played = _safe_int(_pick(d, ["pj", "played"]))
            won = _safe_int(_pick(d, ["pg", "won"]))
            lost = _safe_int(_pick(d, ["pp", "lost"]))
            points = _safe_int(_pick(d, ["pts", "points"]))

            if played is None and won is None and lost is None:
                continue

            standings.append({
                "position": _safe_int(_pick(d, ["pos", "position"])) or len(standings) + 1,
                "team": str(team).strip(),
                "pj": played,
                "won": won,
                "lost": lost,
                "pts": points,
            })

    dedupe = {}
    for row in standings:
        dedupe[row["team"]] = row

    return list(dedupe.values())[:40]


def _fallback_fixture_parse(html: str):
    soup = BeautifulSoup(html, "lxml")

    fixtures = []

    text = soup.get_text("\n", strip=True)

    lines = text.split("\n")

    for idx, line in enumerate(lines):

        m = re.search(
            r"([A-Za-zÁÉÍÓÚÑáéíóúñ0-9 .()'-]{3,})\s+(?:vs|VS|Vs|-)\s+([A-Za-zÁÉÍÓÚÑáéíóúñ0-9 .()'-]{3,})",
            line,
        )

        if not m:
            continue

        fixtures.append({
            "id": f"fallback-{idx}",
            "home": m.group(1).strip(),
            "away": m.group(2).strip(),
            "home_score": None,
            "away_score": None,
            "status": "programado",
            "start_time": None,
            "venue": None,
            "round": None,
        })

    return fixtures[:100]


async def get_lnb_overview(competition: str = "liga-nacional"):

    cfg = LEAGUES.get(competition, LEAGUES["liga-nacional"])

    cache_key = f"basket-{competition}"

    cached = _cache_get(cache_key)

    if cached:
        return cached

    fixture_status, fixture_html = await _fetch(cfg["fixture"])
    table_status, table_html = await _fetch(cfg["table"])

    fixture_blobs = _extract_json(fixture_html)
    table_blobs = _extract_json(table_html)

    fixtures = _parse_fixtures(fixture_blobs, cfg["label"])
    standings = _parse_standings(table_blobs)

    if not fixtures:
        fixtures = _fallback_fixture_parse(fixture_html)

    result = {
        "competition": competition,
        "competition_label": cfg["label"],
        "source": "laliganacional_oficial",
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "fixtures": fixtures,
        "standings": standings,
        "error": None if fixtures or standings else "sin_datos",
    }

    _cache_set(cache_key, result)

    return result
