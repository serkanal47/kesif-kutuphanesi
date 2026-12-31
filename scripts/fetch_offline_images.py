#!/usr/bin/env python3
"""
Batched, polite, rate-limit-safe Wikipedia/Wikimedia Commons offline image builder.
Uses MediaWiki batched `prop=pageimages` (50 titles per request!) and polite CDN
downloading with 429 backoff, then crops/compresses to 384x384 square JPEGs (~18 KB).

Usage:
  python3 scripts/fetch_offline_images.py meyveler sebzeler uzay
"""

import io
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOG_DIR = os.path.join(ROOT, "src", "data", "catalog")
ASSETS_DIR = os.path.join(ROOT, "assets", "cards")
MANIFEST_PATH = os.path.join(ROOT, "scripts", "image_manifest.json")
LOCAL_IMAGES_TS = os.path.join(ROOT, "src", "data", "catalog", "localImages.ts")

HEADERS = {
    "User-Agent": "KesifKutuphanesiOfflineBuilder/1.1 (https://github.com/serkanal47/kesif-kutuphanesi; educational iOS app)",
    "Accept": "application/json",
}

TARGET_SIZE = (384, 384)
JPEG_QUALITY = 74

# Targeted Wikipedia EN title overrides for terms that commonly disambiguate poorly
TITLE_OVERRIDES = {
    # Meyveler
    "meyveler:Cennet Hurması": "Diospyros kaki",
    "meyveler:Trabzon Hurması": "Persimmon",
    "meyveler:Malta Eriği": "Loquat",
    "meyveler:Yıldız Meyvesi": "Carambola",
    "meyveler:Altın Çilek": "Physalis peruviana",
    "meyveler:Karayemiş": "Prunus laurocerasus",
    "meyveler:İğde": "Elaeagnus angustifolia",
    "meyveler:Keçiboynuzu": "Carob",
    "meyveler:Muşmula": "Mespilus germanica",
    "meyveler:Demirhindi": "Tamarind",
    "meyveler:Bal Kabağı": "Pumpkin",
    "meyveler:Bektaşi Üzümü": "Gooseberry",
    "meyveler:Kuş Kirazı": "Prunus avium",
    "meyveler:Menengiç": "Pistacia terebinthus",
    "meyveler:Frenk Üzümü": "Redcurrant",
    "meyveler:Mürver": "Sambucus nigra",
    "meyveler:Çitlembik": "Celtis australis",
    "meyveler:Kudret Narı": "Momordica charantia",
    "meyveler:Antep Fıstığı": "Pistachio",
    "meyveler:Çam Fıstığı": "Pine nut",
    "meyveler:Karadut": "Morus nigra",
    "meyveler:Dut": "Mulberry",
    "meyveler:Kızılcık": "Cornus mas",
    "meyveler:Kuşburnu": "Rose hip",
    "meyveler:Alıç": "Crataegus",
    "meyveler:Yaban Çileği": "Fragaria vesca",
    "meyveler:Goji Berry": "Goji",
    "meyveler:Ejder Meyvesi": "Pitaya",
    "meyveler:Fıstık": "Peanut",
    "meyveler:Portakal": "Orange (fruit)",
    "meyveler:Mandalina": "Mandarin orange",
    "meyveler:Limon": "Lemon",
    "meyveler:Erik": "Plum",
    "meyveler:Kiraz": "Cherry",
    "meyveler:Vişne": "Prunus cerasus",
    "meyveler:İncir": "Fig",
    "meyveler:Üzüm": "Grape",
    "meyveler:Hurma": "Date palm",
    "meyveler:Nektarin": "Peach",
    # Sebzeler
    "sebzeler:Yerelması": "Jerusalem artichoke",
    "sebzeler:Göbek Marul": "Lettuce",
    "sebzeler:Semizotu": "Portulaca oleracea",
    "sebzeler:Pazı": "Chard",
    "sebzeler:Hardal": "Sinapis alba",
    "sebzeler:Tere": "Garden cress",
    "sebzeler:Roka": "Eruca vesicaria",
    "sebzeler:Dereotu": "Dill",
    "sebzeler:Fesleğen": "Basil",
    "sebzeler:Kekik": "Thyme",
    "sebzeler:Biberiye": "Rosemary",
    "sebzeler:Biber": "Bell pepper",
    "sebzeler:Kırmızı Biber": "Chili pepper",
    "sebzeler:Yeşil Biber": "Capsicum annuum",
    "sebzeler:Bakla": "Vicia faba",
    "sebzeler:Mercimek": "Lentil",
    "sebzeler:Nohut": "Chickpea",
    "sebzeler:Nane": "Mentha",
    "sebzeler:Pancar": "Beetroot",
    # Uzay
    "uzay:Güneş": "Sun",
    "uzay:Dünya": "Earth",
    "uzay:Ay": "Moon",
    "uzay:Mars": "Mars",
    "uzay:Jüpiter": "Jupiter",
    "uzay:Satürn": "Saturn",
    "uzay:Venüs": "Venus",
    "uzay:Merkür": "Mercury (planet)",
    "uzay:Uranüs": "Uranus",
    "uzay:Neptün": "Neptune",
    "uzay:Plüton": "Pluto",
    "uzay:Yıldız": "Star",
    "uzay:Galaksi": "Galaxy",
    "uzay:Samanyolu": "Milky Way",
    "uzay:Kara Delik": "Black hole",
    "uzay:Meteor": "Meteoroid",
    "uzay:Kuyruklu Yıldız": "Comet",
    "uzay:Göktaşı": "Meteorite",
    "uzay:Güneş Sistemi": "Solar System",
    "uzay:Evren": "Observable universe",
    "uzay:Kozmos": "Hubble Ultra-Deep Field",
    "uzay:Yörünge": "Orbit",
    "uzay:Uydu (Doğal)": "Natural satellite",
    "uzay:Uzay İstasyonu": "International Space Station",
    "uzay:Astronot": "Astronaut",
    "uzay:Uzay Mekiği": "Space Shuttle",
    "uzay:Roket": "Saturn V",
    "uzay:Teleskop": "Hubble Space Telescope",
    "uzay:Gözlemevi": "Paranal Observatory",
    "uzay:Işık Yılı": "Pillars of Creation",
    "uzay:Süpernova": "Crab Nebula",
    "uzay:Nebula": "Orion Nebula",
    "uzay:Pulsar": "Crab Pulsar",
    "uzay:Kuasar": "Quasar",
    "uzay:Karanlık Madde": "Bullet Cluster",
    "uzay:Yerçekimi": "Earthrise",
    "uzay:Atmosfer": "Atmosphere of Earth",
    "uzay:Ozon Tabakası": "Ozone layer",
    "uzay:Gündönümü": "Midnight sun",
    "uzay:Ekinoks": "Equinox",
    "uzay:Güneş Tutulması": "Solar eclipse",
    "uzay:Ay Tutulması": "Lunar eclipse",
    "uzay:Kutup Işıkları": "Aurora",
    "uzay:Takımyıldız": "Constellation",
    "uzay:Büyük Ayı": "Ursa Major",
    "uzay:Küçük Ayı": "Ursa Minor",
    "uzay:Orion": "Orion (constellation)",
    "uzay:Kutup Yıldızı": "Polaris",
    "uzay:Exoplanet": "Exoplanet",
    "uzay:Yıldız Tozu": "Horsehead Nebula",
    "uzay:Gökadası Kümesi": "Abell 2744",
    "uzay:Uzay Yürüyüşü": "Extravehicular activity",
    "uzay:Işık Hızı": "Speed of light",
    # Phase 2C overrides
    "archaeology:Knossos Sarayı": "Minoan civilization",
    "archaeology:Ölü Deniz Parşömenleri": "Qumran Caves",
    "archaeology:Sümer Tabletleri": "Cuneiform",
    "yapilar:Han": "Koza Han",
    "yapilar:Borsa Binası": "New York Stock Exchange",
    "tasitlar:Balon": "Hot air balloon",
    "tasitlar:Sedan": "Sedan (automobile)",
    "spor:Futbol Topu": "Ball (association football)",
    "spor:Olimpiyat": "Olympic flame",
    "spor:Şampiyona": "FIFA World Cup Trophy",
    "spor:Ağ": "Goal (sports)",
    "spor:Rekor": "Stopwatch",
    "sanat_kultur:Şiir": "Quill",
    "sanat_kultur:Film": "Clapperboard",
    "sanat_kultur:Nota": "Sheet music",
    "sanat_kultur:Yağlı Boya": "Oil painting",
    "sanat_kultur:Çini Sanatı": "Iznik pottery",
    "sanat_kultur:Palet": "Palette (painting)",
    "sanat_kultur:Zeybek": "Zeybek (dance)",
    # Phase 2D overrides
    "esyalar:Lamba": "Lamp (electrical component)",
    "esyalar:Gardırop": "Closet",
    "esyalar:Lambader": "Torchiere",
    "esyalar:Baharatlık": "Spice",
    "esyalar:Sirkelik": "Cruet",
    "meslekler:Akademisyen": "University professor",
    "meslekler:Araştırmacı": "Laboratory",
    "meslekler:Vali": "City hall",
    "meslekler:Senarist": "Typewriter",
    "meslekler:Muhasebeci": "Abacus",
    "meslekler:Asistan": "Office",
    "meslekler:Boksör": "Muhammad Ali",
    "meslekler:Gözlemci": "Binoculars",
    "meslekler:Kapıcı": "Concierge",
    "vucudumuz:Ses Teli": "Singing",
    "vucudumuz:Yemek Borusu": "Gastroscopy",
    "vucudumuz:Kör Bağırsak": "Appendix (anatomy)",
    "vucudumuz:Atardamar": "Blood",
    "vucudumuz:Kılcal Damar": "Red blood cell",
    "vucudumuz:Omur": "Human skeleton",
    "vucudumuz:Kürek Kemiği": "Shoulder",
    "vucudumuz:Eklem": "Knee",
    "vucudumuz:Bağ": "Tendon",
    "vucudumuz:Hücre": "Eukaryote",
    "vucudumuz:Nabız": "Stethoscope",
    "vucudumuz:Nefes": "Pranayama",
    "vucudumuz:Hıçkırık": "Chest",
    "bilim_teknoloji:Klavye": "IBM Model M",
    "bilim_teknoloji:İşletim Sistemi": "Personal computer",
    "bilim_teknoloji:Güvenlik": "Padlock",
    "bilim_teknoloji:Genetik": "DNA",
    "bilim_teknoloji:Enlem": "Globe",
    "bilim_teknoloji:Işık Yılı": "Pillars of Creation",
    "bilim_teknoloji:Fizik": "Newton's cradle",
    "bilim_teknoloji:Geometri": "Compass (drawing tool)",
    "bilim_teknoloji:Cebir": "Chalkboard",
    "bilim_teknoloji:İstatistik": "Bar chart",
    "bilim_teknoloji:Olasılık": "Dice",
    "legenderis:Anka Kuşu": "Firebird (Slavic folklore)",
    "legenderis:Chupacabra": "Coyote",
    # Remaining 9 Duygular overrides
    "duygular:Terk Edilmiş": "Loneliness",
    "duygular:Suçlu": "Shame",
    "duygular:Bıkkın": "Boredom",
    "duygular:İlgisiz": "Daydreaming",
    "duygular:Kayıtsız": "Shrug",
    "duygular:Kararsız": "The Thinker",
    "duygular:Acılı": "Pain",
    "duygular:Gıpta": "Envy",
    "duygular:Sempati": "Compassion",
}


def slugify(text: str) -> str:
    tr_map = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")
    s = text.translate(tr_map)
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"[^a-zA-Z0-9]+", "_", s.lower()).strip("_")
    return s or "card"


def normalize_tr(name: str) -> str:
    return name.replace("I", "ı").replace("İ", "i").lower().strip()


def is_usable_url(url: str) -> bool:
    if not url or not url.startswith("http"):
        return False
    low = url.lower()
    bad_ext = (".svg", ".ogv", ".webm", ".pdf", ".tif", ".tiff", ".gif")
    if any(low.endswith(e) or (e + "/") in low for e in bad_ext):
        return False
    bad_words = (
        "flag_of_",
        "disambig",
        "question_book",
        "wikibooks",
        "wiktionary",
        "commons-logo",
        "ambox",
        "crystal_clear",
        "edit-clear",
        "range_map",
    )
    if any(b in low for b in bad_words):
        return False
    return True


def http_get_json(url: str, timeout: int = 15, retries: int = 3):
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries - 1:
                wait = int(e.headers.get("Retry-After", 3)) + attempt * 2
                time.sleep(wait)
                continue
            raise
        except Exception:
            if attempt < retries - 1:
                time.sleep(1.5)
                continue
            raise


def batch_fetch_wiki_pageimages(lang: str, titles: list[str]) -> dict[str, str]:
    """Fetches thumbnail URLs for up to 50 titles per HTTP request via MediaWiki API."""
    results = {}
    unique_titles = list(dict.fromkeys([t.strip() for t in titles if t and t.strip()]))

    for i in range(0, len(unique_titles), 40):
        chunk = unique_titles[i : i + 40]
        params = urllib.parse.urlencode(
            {
                "action": "query",
                "prop": "pageimages",
                "piprop": "thumbnail",
                "pithumbsize": "500",
                "redirects": "1",
                "titles": "|".join(chunk),
                "format": "json",
            }
        )
        url = f"https://{lang}.wikipedia.org/w/api.php?{params}"
        try:
            data = http_get_json(url)
        except Exception as e:
            print(f"Batch API error ({lang}): {e}")
            continue

        query = data.get("query", {})
        # Build reverse map from final normalized/redirected title -> original requested title(s)
        norm_map = {n["from"]: n["to"] for n in query.get("normalized", [])}
        redir_map = {r["from"]: r["to"] for r in query.get("redirects", [])}

        final_to_originals: dict[str, list[str]] = {}
        for orig in chunk:
            cur = norm_map.get(orig, orig)
            cur = redir_map.get(cur, cur)
            final_to_originals.setdefault(cur, []).append(orig)

        for page in query.get("pages", {}).values():
            title = page.get("title", "")
            src = page.get("thumbnail", {}).get("source")
            if src and is_usable_url(src):
                for orig in final_to_originals.get(title, [title]):
                    results[orig] = src
        time.sleep(0.25)

    return results


def commons_search_single(query: str) -> str | None:
    clean = re.sub(r"\s*\([^)]*\)\s*", " ", query).strip()
    if not clean:
        return None
    params = urllib.parse.urlencode(
        {
            "action": "query",
            "generator": "search",
            "gsrnamespace": "6",
            "gsrlimit": "6",
            "gsrsearch": f"{clean} filetype:bitmap",
            "prop": "imageinfo",
            "iiprop": "url|mime|size",
            "iiurlwidth": "500",
            "format": "json",
        }
    )
    url = f"https://commons.wikimedia.org/w/api.php?{params}"
    try:
        data = http_get_json(url)
        for page in data.get("query", {}).get("pages", {}).values():
            info = (page.get("imageinfo") or [None])[0]
            if not info:
                continue
            mime = info.get("mime", "")
            if not (mime.startswith("image/jpeg") or mime.startswith("image/png") or mime.startswith("image/webp")):
                continue
            if (info.get("width") or 0) < 200 or (info.get("height") or 0) < 200:
                continue
            cand = info.get("thumburl") or info.get("url")
            if cand and is_usable_url(cand):
                return cand
    except Exception:
        return None
    return None


def download_and_save_square(url: str, dest_path: str, retries: int = 4) -> bool:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": HEADERS["User-Agent"],
                    "Accept": "image/*,*/*;q=0.8",
                },
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                raw = resp.read()
            img = Image.open(io.BytesIO(raw))
            if img.width < 120 or img.height < 120:
                return False
            if img.mode in ("RGBA", "LA", "P"):
                bg = Image.new("RGB", img.size, (255, 255, 255))
                rgba = img.convert("RGBA")
                bg.paste(rgba, mask=rgba.split()[-1])
                img = bg
            else:
                img = img.convert("RGB")

            fitted = ImageOps.fit(img, TARGET_SIZE, method=Image.Resampling.LANCZOS)
            os.makedirs(os.path.dirname(dest_path), exist_ok=True)
            fitted.save(dest_path, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
            return True
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries - 1:
                wait = int(e.headers.get("Retry-After", 3)) + (attempt + 1) * 2
                time.sleep(wait)
                continue
            return False
        except Exception:
            if attempt < retries - 1:
                time.sleep(1.5)
                continue
            return False
    return False


def regenerate_local_images_ts(manifest: dict):
    lines = [
        "import { ImageSourcePropType } from 'react-native';",
        "import { CategoryId } from '../../types';",
        "import { normalizeName } from '../../utils/text';",
        "",
        "/**",
        " * Auto-generated registry of statically bundled offline card images.",
        " * Keys follow `<categoryId>:<normalizeName(tr)>` for O(1) lookup with zero network calls.",
        " */",
        "const LOCAL_CARD_IMAGES: Record<string, ImageSourcePropType> = {",
    ]

    for key in sorted(manifest.keys()):
        item = manifest[key]
        if not item.get("ok"):
            continue
        rel = item["rel_path"]
        full = os.path.join(ROOT, rel)
        if not os.path.exists(full):
            continue
        req_path = f"../../../{rel}"
        escaped_key = key.replace("\\", "\\\\").replace("'", "\\'")
        lines.append(f"  '{escaped_key}': require('{req_path}'),")

    lines.extend(
        [
            "};",
            "",
            "export const getBundledCardImage = (",
            "  categoryId: CategoryId,",
            "  nameTr: string,",
            "): ImageSourcePropType | null => {",
            "  const key = `${categoryId}:${normalizeName(nameTr)}`;",
            "  return LOCAL_CARD_IMAGES[key] ?? null;",
            "};",
            "",
            "export const getBundledImageCount = (): number =>",
            "  Object.keys(LOCAL_CARD_IMAGES).length;",
            "",
        ]
    )

    with open(LOCAL_IMAGES_TS, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    categories = sys.argv[1:]
    if not categories:
        print("Usage: python3 scripts/fetch_offline_images.py <category1> [category2 ...]")
        sys.exit(1)

    manifest = {}
    if os.path.exists(MANIFEST_PATH):
        with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
            manifest = json.load(f)

    items = []
    for cat in categories:
        cat_path = os.path.join(CATALOG_DIR, f"{cat}.json")
        with open(cat_path, "r", encoding="utf-8") as f:
            entries = json.load(f)
        for entry in entries:
            items.append((cat, entry))

    pending = []
    ok_count = 0
    total_bytes = 0

    for cat, entry in items:
        tr = entry["tr"]
        slug = slugify(tr)
        dest_path = os.path.join(ASSETS_DIR, cat, f"{slug}.jpg")
        key = f"{cat}:{normalize_tr(tr)}"
        if os.path.exists(dest_path) and os.path.getsize(dest_path) > 2000:
            sz = os.path.getsize(dest_path)
            manifest[key] = {
                "category": cat,
                "tr": tr,
                "slug": slug,
                "rel_path": f"assets/cards/{cat}/{slug}.jpg",
                "source": manifest.get(key, {}).get("source", "cached"),
                "ok": True,
                "bytes": sz,
            }
            ok_count += 1
            total_bytes += sz
        else:
            pending.append((cat, entry))

    print(f"Total: {len(items)} | Already cached: {ok_count} | To fetch: {len(pending)}")

    if pending:
        en_titles = []
        tr_titles = []
        for cat, entry in pending:
            ov = TITLE_OVERRIDES.get(f"{cat}:{entry['tr']}")
            en_titles.append(ov or entry.get("en", ""))
            tr_titles.append(entry["tr"])

        en_map = batch_fetch_wiki_pageimages("en", en_titles)
        tr_map = batch_fetch_wiki_pageimages("tr", tr_titles)
        print(f"Batch lookup resolved: {len(en_map)} EN + {len(tr_map)} TR thumbnail URLs")

        missing = []
        for idx, (cat, entry) in enumerate(pending, 1):
            tr = entry["tr"]
            en = entry.get("en", "")
            ov = TITLE_OVERRIDES.get(f"{cat}:{tr}")
            slug = slugify(tr)
            dest_path = os.path.join(ASSETS_DIR, cat, f"{slug}.jpg")
            key = f"{cat}:{normalize_tr(tr)}"

            img_url = en_map.get(ov or en) or tr_map.get(tr)
            source_tag = f"wikipedia:en:{ov or en}" if en_map.get(ov or en) else f"wikipedia:tr:{tr}"

            if not img_url:
                img_url = commons_search_single(ov or en or tr)
                source_tag = f"commons:{ov or en or tr}"
                time.sleep(0.3)

            if img_url and download_and_save_square(img_url, dest_path):
                sz = os.path.getsize(dest_path)
                manifest[key] = {
                    "category": cat,
                    "tr": tr,
                    "slug": slug,
                    "rel_path": f"assets/cards/{cat}/{slug}.jpg",
                    "source": source_tag,
                    "url": img_url,
                    "ok": True,
                    "bytes": sz,
                }
                ok_count += 1
                total_bytes += sz
            else:
                missing.append((cat, tr, ov or en))

            # Polite CDN pacing so Wikimedia never throttles us
            time.sleep(0.4)
            if idx % 20 == 0:
                print(f"  Progress: {idx}/{len(pending)} processed ({ok_count}/{len(items)} OK)")
    else:
        missing = []

    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    regenerate_local_images_ts(manifest)

    print(f"\nDONE: {ok_count}/{len(items)} verified ({total_bytes / (1024 * 1024):.2f} MB)")
    if missing:
        print(f"MISSING ({len(missing)}):")
        for cat, tr, q in missing:
            print(f"  - {cat}:{tr} (query={q})")


if __name__ == "__main__":
    main()
