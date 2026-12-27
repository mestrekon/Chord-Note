"""Fetch only verified CC0 GuitarJam recordings. Run locally, outside the browser."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import re
import time
from urllib.request import urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "cache"
REVISION = "2d467bfec90af19301b01123494f4b2ba64c5a3a"
DATASET = "Julian-br/GuitarJam"


def fetch(item):
    name = item["rfilename"]
    if not re.fullmatch(r"guitar_jam/(train|val|test)/[0-9]+\.wav", name):
        raise ValueError(name)
    path = CACHE / name
    path.parent.mkdir(parents=True, exist_ok=True)
    digest = item["lfs"]["sha256"]
    if path.exists() and sha256(path.read_bytes()).hexdigest() == digest:
        return
    url = f"https://huggingface.co/datasets/{DATASET}/resolve/{REVISION}/{name}"
    for attempt in range(5):
        try:
            with urlopen(url, timeout=45) as response:
                data = response.read(item["size"] + 1)
            if sha256(data).hexdigest() != digest:
                raise ValueError(f"Checksum mismatch: {name}")
            path.write_bytes(data)
            return
        except OSError as error:
            if attempt == 4:
                raise
            delay = 2 ** attempt
            if isinstance(error, HTTPError) and error.code == 429:
                delay = max(delay, int(error.headers.get("Retry-After", 60)))
            time.sleep(delay)


if __name__ == "__main__":
    with urlopen(f"https://huggingface.co/api/datasets/{DATASET}?blobs=true", timeout=30) as response:
        meta = json.load(response)
    if meta["sha"] != REVISION or meta["cardData"]["license"] != "cc0-1.0":
        raise ValueError("Review the dataset revision and license before downloading")
    files = [f for f in meta["siblings"] if f["rfilename"].endswith(".wav")]
    if len(files) != 580:
        raise ValueError("Unexpected clip count")
    CACHE.mkdir(exist_ok=True)
    (CACHE / "manifest.json").write_text(json.dumps(files))
    with ThreadPoolExecutor(6) as pool:
        for i, _ in enumerate(pool.map(fetch, files), 1):
            if i % 50 == 0 or i == len(files):
                print(f"{i} verified clips", flush=True)
