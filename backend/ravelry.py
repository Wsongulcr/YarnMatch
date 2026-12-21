import os
from pathlib import Path
from typing import Optional

import requests
from dotenv import load_dotenv
from requests.auth import HTTPBasicAuth

# Charge le .env situé à la racine du projet (un dossier au-dessus de backend/)
ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

RAVELRY_SEARCH_URL = "https://api.ravelry.com/patterns/search.json"


def diameter_to_ravelry_weight(diameter_mm: float) -> str:
    """Convertit un diamètre de fil (mm) en catégorie d'épaisseur Ravelry."""
    if diameter_mm < 1.5:
        return "lace"
    elif diameter_mm < 2.25:
        return "fingering"
    elif diameter_mm < 3.0:
        return "sport"
    elif diameter_mm < 3.75:
        return "dk"
    elif diameter_mm < 4.75:
        return "worsted"
    elif diameter_mm < 5.5:
        return "aran"
    elif diameter_mm < 7.5:
        return "bulky"
    else:
        return "super-bulky"


def meters_to_yards(meters: int) -> int:
    """Convertit des mètres en yards (1 yard ≈ 0.9144 m)."""
    return max(1, round(meters / 0.9144))


def search_matching_patterns(
    diameter_mm: float,
    remaining_meters: int,
    query: str = "",
    craft: Optional[str] = None,
    free_only: bool = False,
    page_size: int = 12,
) -> dict:
    """Interroge l'API Ravelry pour trouver des patrons compatibles avec une pelote."""
    username = os.getenv("RAVELRY_USERNAME")
    password = os.getenv("RAVELRY_PASSWORD")

    if not username or not password:
        raise ValueError("Identifiants Ravelry manquants dans le fichier .env")

    ravelry_weight = diameter_to_ravelry_weight(diameter_mm)
    available_yards = meters_to_yards(remaining_meters)

    params = {
        "weight": ravelry_weight,
        "yardage": f"0|{available_yards}",
        "page_size": page_size,
    }
    if query.strip():
        params["query"] = query.strip()
    if craft in ("knitting", "crochet"):
        params["craft"] = craft
    if free_only:
        params["availability"] = "free"

    headers = {"User-Agent": "YarnMatch/1.0"}

    response = requests.get(
        RAVELRY_SEARCH_URL,
        auth=HTTPBasicAuth(username, password),
        params=params,
        headers=headers,
        timeout=10,
    )
    response.raise_for_status()
    data = response.json()

    patterns = []
    for p in data.get("patterns", []):
        first_photo = p.get("first_photo") or {}
        designer = p.get("designer") or {}
        permalink = p.get("permalink")

        patterns.append(
            {
                "ravelry_id": p.get("id"),
                "name": p.get("name", "Patron sans titre"),
                "designer": designer.get("name", "Créateur inconnu"),
                "photo_url": first_photo.get("medium_url") or first_photo.get("small_url"),
                "ravelry_url": f"https://www.ravelry.com/patterns/library/{permalink}" if permalink else None,
                "free": bool(p.get("free", False)),
            }
        )

    return {
        "ravelry_weight": ravelry_weight,
        "available_meters": remaining_meters,
        "available_yards": available_yards,
        "patterns": patterns,
    }