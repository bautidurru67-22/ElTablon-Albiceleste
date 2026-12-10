"""Read-only season snapshots; missing data is explicit, never fabricated."""
import json
from pathlib import Path
from typing import Literal
from fastapi import APIRouter, HTTPException

router = APIRouter()
ROOT = Path(__file__).resolve().parents[2] / "data" / "racket"

@router.get("/{sport}/{gender}/{kind}")
def snapshot(sport: Literal["tenis", "padel"], gender: Literal["masculino", "femenino"], kind: Literal["ranking", "calendario", "resultados", "cuadros"], year: int = 2026):
    if not 1900 <= year <= 2100:
        raise HTTPException(422, "Invalid year")
    path = ROOT / str(year) / sport / gender / (kind + ".json")
    if not path.is_file():
        return {"sport": sport, "gender": gender, "kind": kind, "year": year, "status": "pending", "live": False, "items": []}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data.get("items"), list) or not data.get("source") or not data.get("updated_at"):
            raise ValueError("Invalid snapshot")
    except (OSError, ValueError, AttributeError):
        raise HTTPException(503, "Snapshot unavailable")
    items = data["items"]
    if kind == "ranking":
        items = [{**row, "photo_url": row.get("photo_url") if row.get("country") == "ARG" and isinstance(row.get("rank"), int) and row["rank"] <= 200 and row.get("photo_verified") is True else None} for row in items]
    return {**data, "items": items, "sport": sport, "gender": gender, "kind": kind, "year": year, "live": False}
