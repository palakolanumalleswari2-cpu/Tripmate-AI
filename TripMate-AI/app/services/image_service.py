"""Multi-source image retrieval service for TripMate AI (Wikimedia Commons, Tavily, optional Unsplash/Pexels)."""

from __future__ import annotations

import logging
import os
import re
from typing import Any
from urllib.parse import quote

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

WIKI_USER_AGENT = "TripMateAI/2.0 (https://tripmate.ai; travel-itinerary-planner)"
BLOCKED_IMAGE_PATTERNS = (
    ".svg",
    ".gif",
    ".pdf",
    ".tif",
    ".tiff",
    "/wikipedia/en/",
    "poster",
    "film_",
    "movie",
    "flag_of",
    "coat_of_arms",
    "logo",
    "icon",
    "map_of",
    "shutterstock",
    "istockphoto",
    "gettyimages",
    "dreamstime",
    "vecteezy",
    "alamy.com",
    "youtube.com",
    "youtu.be",
    "pinterest.",
)
BAD_WIKI_TITLE_RE = re.compile(
    r"\((film|movie|album|song|novel|tv series|video game)\)|\b(poster|soundtrack|list of)\b",
    re.IGNORECASE,
)


def is_usable_photo_url(url: str) -> bool:
    """Return True if URL looks like a clean, non-watermarked photograph."""
    if not url or not re.match(r"^https?://", url.strip(), re.IGNORECASE):
        return False
    lower = url.lower()
    return not any(bad in lower for bad in BLOCKED_IMAGE_PATTERNS)


def upgrade_wiki_thumb(url: str) -> str:
    """Upgrade tiny Wikimedia thumbnail paths (e.g. /330px-) to crisp 960px width."""
    return re.sub(
        r"/(\d{2,3})px-",
        lambda m: "/960px-" if int(m.group(1)) < 800 else f"/{m.group(1)}px-",
        url,
    )


def classify_hotel_photo_label(url: str, description: str = "") -> str:
    text = f"{url} {description}".lower()
    if re.search(r"\b(pool|swimming|infinity|spa|terrace|garden|courtyard)\b", text):
        return "Pool & Facilities"
    if re.search(r"\b(room|suite|bed|bedroom|interior|deluxe|bath|balcony)\b", text):
        return "Room"
    if re.search(r"\b(exterior|facade|building|entrance|hotel|front)\b", text):
        return "Exterior"
    return "Property Photo"


async def fetch_tavily_images(query: str, max_results: int = 4) -> list[dict[str, str]]:
    """Fetch image URLs and descriptions via Tavily Search API."""
    settings = get_settings()
    if not settings.has_tavily():
        return []
    try:
        async with httpx.AsyncClient(timeout=9.0) as client:
            res = await client.post(
                "https://api.tavily.com/search",
                json={
                    "api_key": settings.tavily_api_key,
                    "query": query,
                    "search_depth": "basic",
                    "include_images": True,
                    "include_image_descriptions": True,
                    "max_results": max_results,
                },
            )
        if not res.is_success:
            return []
        raw_images = res.json().get("images") or []
    except httpx.HTTPError as exc:
        logger.debug("Tavily image lookup failed: %s", exc)
        return []

    out: list[dict[str, str]] = []
    for item in raw_images:
        if isinstance(item, str):
            url, desc = item.strip(), ""
        else:
            url = str(item.get("url") or "").strip()
            desc = str(item.get("description") or "").strip()
        if is_usable_photo_url(url):
            out.append({"url": url, "description": desc, "source": "Tavily Image Search"})
    return out


async def fetch_wikipedia_place_photo(query: str) -> dict[str, Any]:
    """Fetch a high-resolution, travel-relevant thumbnail from Wikipedia or Wikimedia Commons."""
    headers = {"User-Agent": WIKI_USER_AGENT}
    try:
        async with httpx.AsyncClient(timeout=6.0, headers=headers) as client:
            s_res = await client.get(
                "https://en.wikipedia.org/w/api.php",
                params={"action": "query", "list": "search", "srsearch": query, "srlimit": 4, "format": "json"},
            )
            if s_res.is_success:
                for hit in s_res.json().get("query", {}).get("search", []):
                    title = str(hit.get("title") or "")
                    if BAD_WIKI_TITLE_RE.search(title):
                        continue
                    sum_res = await client.get(
                        f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(title.replace(' ', '_'))}"
                    )
                    if not sum_res.is_success:
                        continue
                    sj = sum_res.json()
                    raw_img = (sj.get("thumbnail") or {}).get("source") or (sj.get("originalimage") or {}).get("source")
                    if raw_img and is_usable_photo_url(raw_img):
                        return {
                            "url": upgrade_wiki_thumb(raw_img) if "wikimedia.org" in raw_img else raw_img,
                            "source": "Wikimedia Commons / Wikipedia",
                            "page_url": (sj.get("content_urls") or {}).get("desktop", {}).get("page"),
                        }

            # Commons file search fallback
            c_res = await client.get(
                "https://commons.wikimedia.org/w/api.php",
                params={
                    "action": "query",
                    "generator": "search",
                    "gsrnamespace": 6,
                    "gsrsearch": query,
                    "gsrlimit": 5,
                    "prop": "imageinfo",
                    "iiprop": "url|mime|size",
                    "iiurlwidth": 960,
                    "format": "json",
                },
            )
            if c_res.is_success:
                for page in (c_res.json().get("query", {}).get("pages") or {}).values():
                    info = (page.get("imageinfo") or [{}])[0]
                    if info.get("mime") not in ("image/jpeg", "image/png", "image/webp"):
                        continue
                    url = str(info.get("thumburl") or info.get("url") or "")
                    if info.get("thumbwidth", info.get("width", 0)) >= 400 and is_usable_photo_url(url):
                        return {"url": url, "source": "Wikimedia Commons", "page_url": None}
    except httpx.HTTPError as exc:
        logger.debug("Wikimedia lookup failed for %s: %s", query, exc)

    return {"url": None, "source": "", "page_url": None}


async def fetch_optional_stock_photo(query: str) -> dict[str, str] | None:
    """Optional Unsplash or Pexels lookup when backend keys are configured."""
    unsplash_key = os.getenv("UNSPLASH_ACCESS_KEY", "").strip()
    if unsplash_key:
        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                res = await client.get(
                    "https://api.unsplash.com/search/photos",
                    params={"query": query, "per_page": 2, "orientation": "landscape"},
                    headers={"Authorization": f"Client-ID {unsplash_key}"},
                )
            if res.is_success:
                for p in res.json().get("results", []):
                    u = (p.get("urls") or {}).get("regular") or ""
                    if is_usable_photo_url(u):
                        return {"url": u, "source": "Unsplash"}
        except httpx.HTTPError:
            pass

    pexels_key = os.getenv("PEXELS_API_KEY", "").strip()
    if pexels_key:
        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                res = await client.get(
                    "https://api.pexels.com/v1/search",
                    params={"query": query, "per_page": 2, "orientation": "landscape"},
                    headers={"Authorization": pexels_key},
                )
            if res.is_success:
                for p in res.json().get("photos", []):
                    u = (p.get("src") or {}).get("large") or ""
                    if is_usable_photo_url(u):
                        return {"url": u, "source": "Pexels"}
        except httpx.HTTPError:
            pass
    return None
