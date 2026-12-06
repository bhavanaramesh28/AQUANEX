"""AQUA Vision: Infrastructure photograph analysis with strict uncertainty safeguards."""
from __future__ import annotations

import base64
import io
import json
import os
from typing import Optional

import httpx
import numpy as np
from PIL import Image

from .security import validate_gemini_https_url

CATEGORY_LABELS = {
    "pipeline": "Water pipeline",
    "storage_tank": "Water storage tank",
    "leakage_area": "Suspected leakage area",
    "infrastructure_damage": "Water infrastructure damage",
}


def _gemini_vision_analyze(raw_bytes: bytes, mime: str, category: str, notes: str) -> Optional[dict]:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        return None
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    url = validate_gemini_https_url(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    )
    prompt = (
        f"Inspect this uploaded {CATEGORY_LABELS.get(category, 'water infrastructure')} photo. "
        f"User context: {notes or 'None'}. "
        "Describe only visible surface conditions (moisture/pooling, rust/corrosion, pipe cracks, structural wear). "
        "State uncertainty clearly: never claim a confirmed underground leak or drinking-water safety from a photo alone. "
        "Respond with JSON keys: summary (string), visible_cues (list of strings), "
        "severity_impression ('low'|'medium'|'high'), recommended_inspection (string)."
    )
    body = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": prompt},
                    {"inlineData": {"mimeType": mime, "data": base64.b64encode(raw_bytes).decode()}},
                ],
            }
        ],
        "generationConfig": {"responseMimeType": "application/json"},
    }
    try:
        with httpx.Client(timeout=15.0, trust_env=False) as client:
            resp = client.post(
                url,
                json=body,
                headers={"Content-Type": "application/json", "x-goog-api-key": key},
            )
            resp.raise_for_status()
            text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(text)
            if "summary" in parsed:
                parsed["analysis_engine"] = f"Gemini Vision ({model})"
                return parsed
    except (httpx.HTTPError, KeyError, IndexError, ValueError, json.JSONDecodeError):
        return None
    return None


def _local_cv_analyze(raw_bytes: bytes, category: str) -> dict:
    """Compute interpretable Pillow + NumPy visual cues when Gemini Vision is unavailable."""
    with Image.open(io.BytesIO(raw_bytes)) as img:
        orig_w, orig_h = img.size
        rgb = img.convert("RGB").resize((256, 256))
    arr = np.asarray(rgb, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Visual texture & color ratios (not diagnostic leak confirmation)
    brightness = float(arr.mean())
    dark_pooling_ratio = float(((r < 0.25) & (g < 0.25) & (b < 0.28)).mean())
    cool_moisture_ratio = float(((b > r + 0.06) & (b > g)).mean())
    rust_stain_ratio = float(((r > g + 0.08) & (r > b + 0.14) & (r > 0.32)).mean())
    gray = 0.299 * r + 0.587 * g + 0.114 * b
    gx = np.abs(np.diff(gray, axis=1)).mean()
    gy = np.abs(np.diff(gray, axis=0)).mean()
    edge_density = float((gx + gy) / 2.0)

    cues = [f"Image resolution analyzed: {orig_w}x{orig_h} px (mean brightness {brightness:.2f})."]
    score = 0
    if dark_pooling_ratio > 0.18:
        cues.append(f"Dark/shadowed or wet-looking surface pixels cover {dark_pooling_ratio:.1%} of frame.")
        score += 1
    if cool_moisture_ratio > 0.12:
        cues.append(f"Cool/blue-tinted sheen regions detected ({cool_moisture_ratio:.1%}), which can indicate surface water or sky reflection.")
        score += 1
    if rust_stain_ratio > 0.08:
        cues.append(f"Red-brown/ochre tones detected ({rust_stain_ratio:.1%}), consistent with potential surface corrosion, soil, or mineral staining.")
        score += 1
    if edge_density > 0.065:
        cues.append(f"Elevated high-frequency texture/edge density ({edge_density:.3f}), suggesting rough surfaces, joints, or structural edges.")
        score += 1
    if len(cues) == 1:
        cues.append("No strong color-sheen, rust-hue, or dark-pooling anomalies stood out in automated pixel statistics.")

    impression = "high" if score >= 3 else "medium" if score >= 1 else "low"
    return {
        "analysis_engine": "Local Visual Cue Analyzer (Pillow + NumPy fallback; Gemini API not configured)",
        "summary": (
            f"Completed visual cue screening for {CATEGORY_LABELS.get(category, 'infrastructure')} photo. "
            f"Automated surface screening rated visual inspection attention as '{impression}'."
        ),
        "visible_cues": cues,
        "severity_impression": impression,
        "metrics": {
            "width_px": orig_w,
            "height_px": orig_h,
            "dark_surface_pct": round(dark_pooling_ratio * 100, 1),
            "cool_sheen_pct": round(cool_moisture_ratio * 100, 1),
            "rust_hue_pct": round(rust_stain_ratio * 100, 1),
            "edge_density": round(edge_density, 3),
        },
        "recommended_inspection": (
            "Schedule an on-site visual & acoustic pipe check and cross-reference LeakSense pressure telemetry for the zone."
        ),
    }


def analyze_infrastructure_image(raw_bytes: bytes, mime: str, category: str, notes: str = "") -> dict:
    """Analyze infrastructure photo via Gemini Vision or local CV cues with uncertainty notes."""
    result = _gemini_vision_analyze(raw_bytes, mime, category, notes) or _local_cv_analyze(raw_bytes, category)
    return {
        **result,
        "category": category,
        "category_label": CATEGORY_LABELS.get(category, category),
        "uncertainty_notice": (
            "IMPORTANT: Image analysis alone cannot confirm an underground pipeline leak, structural integrity, or drinking-water quality. "
            "Lighting, shadows, and surface moisture can cause false positives; field human inspection is required."
        ),
    }
