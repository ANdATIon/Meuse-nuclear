#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Fetch ENTSO-E generation and outages data and save as JSON.
Reads token from ENTSOE_TOKEN env var and imports core logic from server.py.
"""

from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Add project root to sys.path so server can be imported directly
ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR))

import server


# data/ düzeni:
#   static/     nadiren değişen tanımlar (santral, ünite, istasyon)
#   live/       zaman serileri ve bildirimler
#   snapshots/  anlık üretim karması
# Dosya yolları js/api.js ve sw.js içinde de geçer; birlikte güncelleyin.
STATIC_DIR = "static"
LIVE_DIR = "live"
SNAPSHOT_DIR = "snapshots"

# Ön yüz bu alanları statik dosyalardan okumaz (santral listesi static/plants.json'dan gelir).
DUPLICATED_KEYS = ("plants", "areas")


def write_json(path: Path, payload, strip_duplicates: bool = False):
    """Kompakt JSON yazar (girintisiz): dosya boyutu ve commit farkı küçülür."""
    if strip_duplicates and isinstance(payload, dict):
        payload = {k: v for k, v in payload.items() if k not in DUPLICATED_KEYS}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )


def ensure_token():
    token = os.environ.get("ENTSOE_TOKEN", "").strip()
    if not token:
        print("ERROR: ENTSOE_TOKEN environment variable is not set.", file=sys.stderr)
        sys.exit(1)


def main():
    ensure_token()

    data_dir = ROOT_DIR / "data"
    data_dir.mkdir(parents=True, exist_ok=True)

    today = server.utc_today()

    # Generation window (default 30 days back to today + 1 day)
    gen_days = server.CONFIG["default_generation_days"]
    gen_start = today - timedelta(days=gen_days)
    gen_end = today + timedelta(days=1)

    print(f"Fetching generation data from {gen_start.date()} to {gen_end.date()}...")
    gen_payload = server.build_generation_payload(gen_start, gen_end, force=False)

    # If any days were pending/downloading in background threads, wait for them to finish
    cursor = gen_start
    keys = []
    while cursor < gen_end:
        keys.append(server._day_key(cursor))
        cursor += timedelta(days=1)

    # Wait on any pending generation background tasks
    for zone_key in server.ZONES:
        for key in keys:
            with server._GEN_LOCK:
                future = server._GEN_JOBS.get((zone_key, key))
            if future:
                try:
                    future.result()
                except Exception as err:
                    print(f"Warning: Failed downloading {zone_key} {key}: {err}", file=sys.stderr)

    # Rebuild final generation payload with all downloaded days
    gen_payload = server.build_generation_payload(gen_start, gen_end, force=False)

    gen_file = data_dir / LIVE_DIR / "generation.json"
    write_json(gen_file, gen_payload, strip_duplicates=True)
    print(f"Wrote {gen_file}")

    # Outages window
    out_back = server.CONFIG["default_outage_back_days"]
    out_fwd = server.CONFIG["default_outage_forward_days"]
    out_start = today - timedelta(days=out_back)
    out_end = today + timedelta(days=out_fwd)

    print(f"Fetching outages data from {out_start.date()} to {out_end.date()}...")
    out_payload = server.build_outages_payload(out_start, out_end)

    out_file = data_dir / LIVE_DIR / "outages.json"
    write_json(out_file, out_payload, strip_duplicates=True)
    print(f"Wrote {out_file}")

    # Plant & station config
    print("Writing plant configuration...")
    try:
        _, plants_payload = server.handle_plants({})
        plants_payload["now"] = None
        plants_file = data_dir / STATIC_DIR / "plants.json"
        write_json(plants_file, plants_payload)
        print(f"Wrote {plants_file}")
    except Exception as err:
        print(f"Warning: Failed writing plants.json: {err}", file=sys.stderr)

    # Belgium aggregated nuclear series (A75)
    print("Fetching Belgium nuclear series (A75)...")
    try:
        be_series = server.fetch_be_nuclear_series()
        be_file = data_dir / LIVE_DIR / "be-nuclear.json"
        write_json(be_file, be_series)
        print(f"Wrote {be_file}")
    except Exception as err:
        print(f"Warning: Failed fetching be-nuclear: {err}", file=sys.stderr)

    # Belgium current generation mix (A75 per production type); overwrite only.
    print("Fetching Belgium generation mix (A75)...")
    try:
        mix_payload = server.fetch_be_generation_mix()
        if mix_payload is None:
            print("Warning: No Belgium generation mix data returned.", file=sys.stderr)
        else:
            mix_file = data_dir / SNAPSHOT_DIR / "be-generation-mix.json"
            write_json(mix_file, mix_payload)
            print(f"Wrote {mix_file}")
    except Exception as err:
        print(f"Warning: Failed fetching be-generation-mix: {err}", file=sys.stderr)

    # France current generation mix (A75 per production type); overwrite only.
    print("Fetching France generation mix (A75)...")
    try:
        fr_mix = server.fetch_fr_generation_mix()
        if fr_mix:
            fr_mix_file = data_dir / SNAPSHOT_DIR / "fr-generation-mix.json"
            write_json(fr_mix_file, fr_mix)
            print(f"Wrote {fr_mix_file}")
        else:
            print("Warning: No France generation mix data returned.", file=sys.stderr)
    except Exception as err:
        print(f"Warning: Failed fetching fr-generation-mix: {err}", file=sys.stderr)


if __name__ == "__main__":
    main()
