#!/usr/bin/env python3
"""
Packs all 1,593 individual offline card images from `assets/cards/` into compact
6x6 JPEG sprite sheets (`assets/sheets/sheet_XX.jpg`, 1920x1920, 320px/tile)
so EAS Update ships only ~45 assets (well below Expo's 1,000-asset limit) while
keeping all 1,593 cards 100% offline with zero JS bundle bloat.
"""

import json
import math
import os
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST_PATH = os.path.join(ROOT, "scripts", "image_manifest.json")
SHEETS_DIR = os.path.join(ROOT, "assets", "sheets")
LOCAL_IMAGES_TS = os.path.join(ROOT, "src", "data", "catalog", "localImages.ts")
SPRITE_INDEX_JSON = os.path.join(ROOT, "src", "data", "catalog", "spriteIndex.json")

GRID = 6  # 6x6 = 36 tiles per sheet
TILE_PX = 320  # 6 * 320 = 1920x1920 (safe for all iPhone GPUs, retina crisp)
TILES_PER_SHEET = GRID * GRID
JPEG_QUALITY = 74


def main():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    valid_items = []
    for key in sorted(manifest.keys()):
        item = manifest[key]
        if not item.get("ok"):
            continue
        full_path = os.path.join(ROOT, item["rel_path"])
        if os.path.exists(full_path):
            valid_items.append((key, full_path))

    total = len(valid_items)
    num_sheets = math.ceil(total / TILES_PER_SHEET)
    os.makedirs(SHEETS_DIR, exist_ok=True)

    # Remove stale sheets if any
    for fn in os.listdir(SHEETS_DIR):
        if fn.endswith(".jpg"):
            os.remove(os.path.join(SHEETS_DIR, fn))

    sprite_index = {}
    total_sheet_bytes = 0

    for s_idx in range(num_sheets):
        chunk = valid_items[s_idx * TILES_PER_SHEET : (s_idx + 1) * TILES_PER_SHEET]
        sheet_img = Image.new("RGB", (GRID * TILE_PX, GRID * TILE_PX), (30, 41, 59))

        for t_idx, (key, img_path) in enumerate(chunk):
            row, col = divmod(t_idx, GRID)
            with Image.open(img_path) as im:
                rgb = im.convert("RGB")
                tile = ImageOps.fit(rgb, (TILE_PX, TILE_PX), method=Image.Resampling.LANCZOS)
                sheet_img.paste(tile, (col * TILE_PX, row * TILE_PX))
            sprite_index[key] = [s_idx, row, col]

        sheet_filename = f"sheet_{s_idx:02d}.jpg"
        sheet_path = os.path.join(SHEETS_DIR, sheet_filename)
        sheet_img.save(sheet_path, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
        total_sheet_bytes += os.path.getsize(sheet_path)

    with open(SPRITE_INDEX_JSON, "w", encoding="utf-8") as f:
        json.dump(sprite_index, f, ensure_ascii=False, separators=(",", ":"))

    # Generate tiny, clean static require registry for only the ~45 sheet assets
    lines = [
        "import { ImageSourcePropType } from 'react-native';",
        "import { CategoryId } from '../../types';",
        "import { normalizeName } from '../../utils/text';",
        "import spriteIndexRaw from './spriteIndex.json';",
        "",
        f"export const SPRITE_GRID = {GRID};",
        "",
        "export interface BundledSpriteRef {",
        "  sheet: ImageSourcePropType;",
        "  row: number;",
        "  col: number;",
        "  grid: number;",
        "}",
        "",
        "const SPRITE_SHEETS: ImageSourcePropType[] = [",
    ]
    for s_idx in range(num_sheets):
        lines.append(f"  require('../../../assets/sheets/sheet_{s_idx:02d}.jpg'),")

    lines.extend(
        [
            "];",
            "",
            "const SPRITE_INDEX = spriteIndexRaw as unknown as Record<string, [number, number, number]>;",
            "",
            "export const getBundledCardSprite = (",
            "  categoryId: CategoryId,",
            "  nameTr: string,",
            "): BundledSpriteRef | null => {",
            "  const key = `${categoryId}:${normalizeName(nameTr)}`;",
            "  const coords = SPRITE_INDEX[key];",
            "  if (!coords) return null;",
            "  const [sheetIdx, row, col] = coords;",
            "  const sheet = SPRITE_SHEETS[sheetIdx];",
            "  if (!sheet) return null;",
            "  return { sheet, row, col, grid: SPRITE_GRID };",
            "};",
            "",
            "export const hasBundledCardImage = (",
            "  categoryId: CategoryId,",
            "  nameTr: string,",
            "): boolean => Boolean(SPRITE_INDEX[`${categoryId}:${normalizeName(nameTr)}`]);",
            "",
            "export const getBundledImageCount = (): number =>",
            "  Object.keys(SPRITE_INDEX).length;",
            "",
        ]
    )

    with open(LOCAL_IMAGES_TS, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(
        f"PACKED {total} cards into {num_sheets} sprite sheets "
        f"({total_sheet_bytes / (1024 * 1024):.2f} MB total, "
        f"index={os.path.getsize(SPRITE_INDEX_JSON) / 1024:.1f} KB)"
    )


if __name__ == "__main__":
    main()
