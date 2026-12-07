"""글꼴 한 벌에서 조각 하나를 뽑는다. build-fonts.mjs가 부른다.

    python3 scripts/subset-font.py <작업.json>

작업 파일: { "source", "output", "unicodes": [코드 포인트], "wght": [최소, 최대],
            "features": [기능 이름], "family": 새 이름 }

fonttools와 brotli가 있어야 한다: pip install fonttools brotli
"""

import json
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer


def rename(font, family):
    """조각은 원본을 고친 글꼴이다. 원본의 예약된 이름(Pretendard)을 쓰지 않도록 이름표를 바꾼다."""
    postscript = family.replace(" ", "")
    names = {1: family, 3: f"{postscript}-Subset", 4: family, 6: f"{postscript}-Regular", 16: family}
    for record in list(font["name"].names):
        if record.nameID in names:
            font["name"].setName(names[record.nameID], record.nameID, record.platformID, record.platEncID, record.langID)
        elif record.nameID in (17, 18, 21, 22, 25):
            font["name"].removeNames(record.nameID, record.platformID, record.platEncID, record.langID)
        elif record.nameID >= 256 and "Pretendard" in record.toUnicode():
            # 굵기별 PostScript 이름(PretendardVariable-Bold 등)
            text = record.toUnicode().replace("PretendardVariable", postscript).replace("Pretendard", postscript)
            font["name"].setName(text, record.nameID, record.platformID, record.platEncID, record.langID)


def main():
    job = json.load(open(sys.argv[1], encoding="utf-8"))
    font = TTFont(job["source"], recalcTimestamp=False)

    options = subset.Options()
    options.layout_features = job["features"]
    options.name_IDs = ["*"]  # 저작권(0)과 라이선스(13, 14) 표기를 조각에도 남긴다
    options.name_languages = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=job["unicodes"])
    subsetter.subset(font)

    low, high = job["wght"]
    font = instancer.instantiateVariableFont(font, {"wght": (low, high)})
    rename(font, job["family"])

    font.flavor = "woff2"
    font.save(job["output"])
    print(json.dumps({"glyphs": len(font.getGlyphOrder()), "chars": len(font.getBestCmap())}))


main()
