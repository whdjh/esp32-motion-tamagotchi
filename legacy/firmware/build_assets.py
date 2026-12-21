"""업로드할 때 자동으로 실행: 그림·캐릭터 설정·글을 펌웨어 데이터(src/gen/)로 바꿉니다.

사람이 고치는 곳
  assets/raw/*.png        그림 (없는 그림은 기본 동그라미로 대체)
  assets/characters.txt   캐릭터별 좋아하는 돌봄과 색
  lang/<언어>.txt         모든 글 (platformio.ini 의 custom_lang 으로 언어 선택)

표준 파이썬만 씁니다. 직접 실행도 됩니다:  python3 firmware/build_assets.py [언어]
"""
import re
import struct
import sys
import urllib.request
import zlib
from pathlib import Path

try:  # PlatformIO 안에서 실행될 때
    Import("env")  # noqa: F821
    FIRMWARE = Path(env.subst("$PROJECT_DIR"))  # noqa: F821
    LANG = env.GetProjectOption("custom_lang", "ko")  # noqa: F821
    FONT_FILE = env.GetProjectOption("custom_font", "Galmuri11.ttf")  # noqa: F821
except NameError:  # 직접 실행할 때
    FIRMWARE = Path(__file__).resolve().parent
    LANG = sys.argv[1] if len(sys.argv) > 1 else "ko"
    FONT_FILE = "Galmuri11.ttf"

ROOT = FIRMWARE.parent
GEN = FIRMWARE / "src" / "gen"
FONT_PX = 12  # 화면 배치가 12px 픽셀 폰트 기준
GALMURI_URL = "https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/Galmuri11.ttf"


def fail(message):
    print(f"\n[에셋 오류] {message}\n")
    sys.exit(1)


def write(path, text):  # 내용이 바뀐 파일만 써서 불필요한 다시 컴파일을 막음
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_text("utf-8") != text:
        path.write_text(text, "utf-8")


def c_string(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


# ============================================================ 그림: PNG → RGB565
TRANSPARENT = 0x0120


def rgb565(r, g, b):
    value = ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3)
    return value ^ 1 if value == TRANSPARENT else value  # 투명색과 우연히 겹치지 않게


def read_png(path):
    """8비트 PNG(RGBA/RGB/팔레트/흑백)를 RGB565 픽셀 목록으로."""
    data = path.read_bytes()
    pos, compressed, palette, alpha = 8, b"", b"", b""
    while pos < len(data):
        length, kind = struct.unpack(">I4s", data[pos:pos + 8])
        chunk = data[pos + 8:pos + 8 + length]
        pos += 12 + length
        if kind == b"IHDR":
            width, height, depth, color_type, _, _, interlace = struct.unpack(">IIBBBBB", chunk)
            if depth != 8 or interlace:
                fail(f"{path.name}: 8비트, 인터레이스 없는 PNG로 저장해 주세요.")
        elif kind == b"PLTE":
            palette = chunk
        elif kind == b"tRNS":
            alpha = chunk
        elif kind == b"IDAT":
            compressed += chunk
    bpp = {6: 4, 2: 3, 3: 1, 4: 2, 0: 1}[color_type]
    stride, raw = width * bpp, zlib.decompress(compressed)
    previous, pixels = bytearray(stride), []
    for y in range(height):
        kind, row = raw[y * (stride + 1)], bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(stride):  # PNG 줄 필터 되돌리기
            left = row[i - bpp] if i >= bpp else 0
            up, up_left = previous[i], (previous[i - bpp] if i >= bpp else 0)
            if kind == 1:
                row[i] = (row[i] + left) & 0xFF
            elif kind == 2:
                row[i] = (row[i] + up) & 0xFF
            elif kind == 3:
                row[i] = (row[i] + (left + up) // 2) & 0xFF
            elif kind == 4:
                p = left + up - up_left
                guess = min((abs(p - left), left), (abs(p - up), up), (abs(p - up_left), up_left), key=lambda t: t[0])[1]
                row[i] = (row[i] + guess) & 0xFF
        previous = row
        for x in range(width):
            if color_type == 6:
                r, g, b, a = row[x * 4:x * 4 + 4]
            elif color_type == 2:
                (r, g, b), a = row[x * 3:x * 3 + 3], 255
            elif color_type == 3:
                (r, g, b), a = palette[row[x] * 3:row[x] * 3 + 3], (alpha[row[x]] if row[x] < len(alpha) else 255)
            elif color_type == 4:
                r = g = b = row[x * 2]
                a = row[x * 2 + 1]
            else:
                r = g = b = row[x]
                a = 255
            pixels.append(TRANSPARENT if a < 128 else rgb565(r, g, b))
    return width, height, pixels


def circle_placeholder(size, color):
    """그림이 없을 때 쓰는 테두리 있는 동그라미."""
    fill, edge = rgb565(*color), rgb565(70, 45, 25)
    pixels = []
    for y in range(size):
        for x in range(size):
            d = ((x - size / 2 + 0.5) ** 2 + (y - size / 2 + 0.5) ** 2) ** 0.5 / (size * 0.38)
            pixels.append(TRANSPARENT if d > 1 else edge if d > 0.85 else fill)
    return pixels


SPRITES = (  # (이름, 크기, 두 장인지)
    [(f"char{c}_{anim}", 64, True) for c in range(1, 5) for anim in ("idle", "walk", "happy", "dirty", "sleep")]
    + [("box", 64, True), ("poop", 20, True), ("heart", 20, False), ("broom", 28, False)]
    + [(f"food_{f}", 20, True) for f in ("rice", "strawberry", "honey", "dango", "pancake")]
)


def build_sprites():
    raw_dir = ROOT / "assets" / "raw"
    arrays = {
        "missing64": circle_placeholder(64, (255, 200, 90)),
        "missing28": circle_placeholder(28, (120, 200, 140)),
        "missing20": circle_placeholder(20, (250, 180, 70)),
    }
    names, found = {}, 0

    def load(file_stem, size):  # 파일이 있으면 그 그림, 없으면 None
        nonlocal found
        path = raw_dir / f"{file_stem}.png"
        if not path.exists():
            return None
        if file_stem not in arrays:
            width, height, pixels = read_png(path)
            if (width, height) != (size, size):
                fail(f"{path.name} 은(는) {size}×{size} 여야 해요 (지금 {width}×{height}).")
            arrays[file_stem] = pixels
            found += 1
        return f"img_{file_stem}"

    for name, size, two in SPRITES:
        if two:  # name_1.png, name_2.png (없으면 name.png, 2번이 없으면 1번을 한 번 더)
            first = load(f"{name}_1", size) or load(name, size) or f"img_missing{size}"
            names[name] = (first, load(f"{name}_2", size) or first)
        else:
            names[name] = load(name, size) or f"img_missing{size}"

    def pair(name):
        return "{" + ", ".join(names[name]) + "}"

    out = ["// 자동 생성 (firmware/build_assets.py) — assets/raw/*.png 를 고치세요", "#pragma once", "#include <stdint.h>",
           f"#define SPRITE_TRANSPARENT 0x{TRANSPARENT:04X}",
           "struct CharSprites { const uint16_t *idle[2], *walk[2], *happy[2], *dirty[2], *sleep[2]; };"]
    for name, pixels in arrays.items():
        out.append(f"static const uint16_t img_{name}[] = {{")
        out += ["  " + ",".join(f"0x{v:04X}" for v in pixels[i:i + 16]) + "," for i in range(0, len(pixels), 16)]
        out.append("};")
    chars = ", ".join("{" + ", ".join(pair(f"char{c}_{a}") for a in ("idle", "walk", "happy", "dirty", "sleep")) + "}"
                      for c in range(1, 5))
    foods = ", ".join(pair(f"food_{f}") for f in ("rice", "strawberry", "honey", "dango", "pancake"))
    out += [f"static const CharSprites CHAR_TABLE[4] = {{{chars}}};",
            f"static const uint16_t *const GACHA_BOX[2] = {pair('box')};",
            f"static const uint16_t *const FOOD_TABLE[5][2] = {{{foods}}};",
            f"static const uint16_t *const ICON_POOP[2] = {pair('poop')};",
            f"static const uint16_t *const ICON_HEART = {names['heart']};",
            f"static const uint16_t *const ICON_BROOM = {names['broom']};", ""]
    write(GEN / "sprites.h", "\n".join(out))
    print(f"[에셋] 그림 {found}개 사용" + ("" if found else " (assets/raw 가 비어 있어 기본 동그라미로 표시)"))


# ============================================================ 캐릭터 설정
CARES = {"밥": 0, "feed": 0, "놀이": 1, "play": 1, "청소": 2, "clean": 2, "잠": 3, "sleep": 3}


def read_characters():
    likes, colors = [None] * 4, [None] * 4
    for line in (ROOT / "assets" / "characters.txt").read_text("utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        m = re.fullmatch(r"([1-4])\s*=\s*(\S+)\s*,\s*#([0-9A-Fa-f]{6})", line)
        if not m or m.group(2).lower() not in CARES:
            fail(f"characters.txt 의 이 줄을 읽을 수 없어요: '{line}'\n  예) 1 = 잠, #D6803C   (밥 / 놀이 / 청소 / 잠)")
        i, hex_color = int(m.group(1)) - 1, m.group(3)
        likes[i] = CARES[m.group(2).lower()]
        colors[i] = rgb565(*(int(hex_color[k:k + 2], 16) for k in (0, 2, 4)))
    if None in likes:
        fail("characters.txt 에 1~4번 캐릭터가 모두 있어야 해요.")
    return likes, colors


# ============================================================ 글: lang/<언어>.txt → content.cpp
def read_lang(path):
    """[구역] 아래 줄들을 모음. # 으로 시작하는 줄은 메모."""
    if not path.exists():
        fail(f"{path.relative_to(ROOT)} 가 없어요. platformio.ini 의 custom_lang 을 확인해 주세요.")
    sections, current = {}, None
    for line in path.read_text("utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("[") and line.endswith("]"):
            current = " ".join(line[1:-1].split()).lower()
            sections[current] = []
        elif current is None:
            fail(f"{path.name}: '{line}' 는 [구역 이름] 아래에 써야 해요.")
        else:
            sections[current].append(line)
    return sections


def read_ui(lines):
    """[ui] 의 '이름 = 문구' 줄들 → {이름: 문구}"""
    pairs = [line.split("=", 1) for line in lines]
    return {key.strip(): value.strip() for key, value in pairs}


def build_content(likes, colors):
    sections = read_lang(ROOT / "lang" / f"{LANG}.txt")
    base_ui = read_ui(read_lang(ROOT / "lang" / "ko.txt")["ui"])  # 한국어가 기준 (문구 목록과 자리 표시)
    used_text = []

    def text(s):
        used_text.append(s)
        return c_string(s)

    def lines(section, count=None):
        found = sections.get(section)
        if not found:
            fail(f"lang/{LANG}.txt 에 [{section}] 구역이 없거나 비어 있어요.")
        if count and len(found) != count:
            fail(f"[{section}] 에는 {count}줄이 필요해요 (지금 {len(found)}줄).")
        return found

    def script(section, required=True):
        """'* 해설' / '2: 대사' 줄들을 Line 배열로."""
        result = []
        for line in sections.get(section, []) if not required else lines(section):
            if line.startswith("*"):
                result.append((-1, line[1:].strip()))
                continue
            m = re.fullmatch(r"([1-4])\s*:\s*(.+)", line)
            if not m:
                fail(f"[{section}] 대사는 '* 해설' 또는 '1: 대사' 처럼 써 주세요 → '{line}'")
            result.append((int(m.group(1)) - 1, m.group(2).strip()))
        return result

    out = [f"// 자동 생성 (firmware/build_assets.py) — lang/{LANG}.txt 와 assets/characters.txt 를 고치세요",
           '#include "../content.h"', ""]

    def array(name, items):
        out.append(f"const char *const {name}[] = {{{', '.join(text(s) for s in items)}}};")

    def script_def(var, items):
        body = ", ".join(f"{{{who}, {text(s)}}}" for who, s in items) or '{-1, ""}'
        out.append(f"static const Line {var}[] = {{{body}}};")
        return f"{{{var}, {len(items)}}}"

    array("CHAR_NAME", lines("names", 4))
    array("FOOD_NAME", lines("foods", 5))
    array("MENU_LABEL", lines("menu", 6))
    array("SEASON_NAME", lines("seasons", 4))
    array("CARE_NAME", lines("cares", 4))
    array("CARE_HINT", lines("care_hint", 4))
    array("CARE_WANT", lines("care_want", 4))
    out.append(f"const uint8_t CHAR_LIKES[4] = {{{', '.join(map(str, likes))}}};")
    out.append(f"const uint16_t CHAR_COLOR[4] = {{{', '.join(f'0x{c:04X}' for c in colors)}}};")

    out.append(f"const Script PROLOGUE = {script_def('prologue', script('prologue'))};")
    out.append(f"const Script EPILOGUE = {script_def('epilogue', script('epilogue', False))};")
    for name, section in (("INTRO", "intro"), ("ARRIVAL", "arrive")):
        parts = [script_def(f"{section}{i}", script(f"{section} {i}")) for i in range(1, 5)]
        out.append(f"const Script {name}[4] = {{{', '.join(parts)}}};")
    pairs = [(a, b) for a in range(1, 5) for b in range(a + 1, 5)]
    parts = [script_def(f"pair{a}{b}", script(f"pair {a} {b}", False)) for a, b in pairs]
    out.append(f"const Script PAIR[6] = {{{', '.join(parts)}}};")

    talks = []
    for i in range(1, 5):
        items = lines(f"talk {i}")
        out.append(f"static const char *const talk{i}[] = {{{', '.join(text(s) for s in items)}}};")
        talks.append(f"{{talk{i}, {len(items)}}}")
    out.append(f"const TextList TALK[4] = {{{', '.join(talks)}}};")
    for name, section in (("ASK", "ask"), ("THANKS", "thanks")):
        rows = ["{" + ", ".join(text(s) for s in lines(f"{section} {i}", 3)) + "}" for i in range(1, 5)]
        out.append(f"const char *const {name}[4][3] = {{{', '.join(rows)}}};")

    ui = read_ui(lines("ui"))
    keys = list(base_ui)
    placeholders = re.compile(r"%[-0-9.]*l?[dsu]")
    for key in keys:
        if key not in ui:
            fail(f"lang/{LANG}.txt [ui] 에 '{key} = ...' 줄이 없어요.")
        if placeholders.findall(ui[key]) != placeholders.findall(base_ui[key]):
            fail(f"[ui] {key}: %d %s %lu 같은 자리 표시는 한국어 원문과 똑같이 둬야 해요 → '{ui[key]}'")
    array("UI_TEXT", [ui[k] for k in keys])
    write(GEN / "content.cpp", "\n".join(out) + "\n")

    ids = ["// 자동 생성 (firmware/build_assets.py) — lang/ko.txt 의 [ui] 순서", "#pragma once", "#include <stdint.h>",
           "enum UiText : uint8_t {", *[f"  T_{k.upper()}," for k in keys], "  T_COUNT", "};", ""]
    write(GEN / "content_ids.h", "\n".join(ids))
    print(f"[에셋] 글: lang/{LANG}.txt")
    return used_text


# ============================================================ 폰트: TTF → 쓰인 글자만 1비트 그림
class PixelFont:
    """픽셀 폰트(.ttf)를 읽는 최소한의 TrueType 리더. 직선 윤곽선만 다룸."""

    def __init__(self, data):
        self.data = data
        count = self.u16(4)
        self.tables = {data[12 + 16 * i:16 + 16 * i].decode(): self.u32(20 + 16 * i) for i in range(count)}
        head, hhea = self.tables["head"], self.tables["hhea"]
        self.units = self.u16(head + 18)
        self.long_offsets = self.s16(head + 50) == 1
        self.ascent, self.descent = self.s16(hhea + 4), -self.s16(hhea + 6)
        self.metric_count = self.u16(hhea + 34)
        self.glyph_of = self.read_cmap()

    def u16(self, p): return struct.unpack(">H", self.data[p:p + 2])[0]
    def s16(self, p): return struct.unpack(">h", self.data[p:p + 2])[0]
    def u32(self, p): return struct.unpack(">I", self.data[p:p + 4])[0]

    def read_cmap(self):  # 유니코드 → 글리프 번호 (format 4)
        cmap = self.tables["cmap"]
        for i in range(self.u16(cmap + 2)):
            sub = cmap + self.u32(cmap + 8 + 8 * i)
            if self.u16(sub) == 4:
                break
        else:
            fail("폰트에서 글자 표(cmap format 4)를 찾지 못했어요.")
        segs = self.u16(sub + 6) // 2
        ends, starts = sub + 14, sub + 16 + segs * 2
        deltas, ranges = starts + segs * 2, starts + segs * 4
        mapping = {}
        for i in range(segs):
            delta, range_offset = self.s16(deltas + 2 * i), self.u16(ranges + 2 * i)
            for code in range(self.u16(starts + 2 * i), min(self.u16(ends + 2 * i), 0xFFFE) + 1):
                if range_offset:
                    glyph = self.u16(ranges + 2 * i + range_offset + 2 * (code - self.u16(starts + 2 * i)))
                    mapping[code] = (glyph + delta) & 0xFFFF if glyph else 0
                else:
                    mapping[code] = (code + delta) & 0xFFFF
        return mapping

    def advance(self, glyph):
        return self.u16(self.tables["hmtx"] + 4 * min(glyph, self.metric_count - 1))

    def outlines(self, glyph, dx=0, dy=0):
        """글리프의 윤곽선들 → [[(x, y), ...], ...] (폰트 단위)"""
        loca = self.tables["loca"]
        if self.long_offsets:
            start, end = self.u32(loca + 4 * glyph), self.u32(loca + 4 * glyph + 4)
        else:
            start, end = self.u16(loca + 2 * glyph) * 2, self.u16(loca + 2 * glyph + 2) * 2
        if start == end:
            return []
        p = self.tables["glyf"] + start
        contours = self.s16(p)
        p += 10
        if contours == 0:
            return []
        if contours < 0:  # 다른 글리프를 옮겨 붙인 글리프
            result = []
            while True:
                flags, part = self.u16(p), self.u16(p + 2)
                if flags & 1:
                    x, y = self.s16(p + 4), self.s16(p + 6)
                    p += 8
                else:
                    x, y = struct.unpack(">bb", self.data[p + 4:p + 6])
                    p += 6
                p += 2 if flags & 8 else 4 if flags & 0x40 else 8 if flags & 0x80 else 0
                result += self.outlines(part, dx + x, dy + y)
                if not flags & 0x20:
                    return result
        last_points = [self.u16(p + 2 * i) for i in range(contours)]
        p += 2 * contours
        p += 2 + self.u16(p)  # 힌팅 명령 건너뛰기
        flags = []
        while len(flags) < last_points[-1] + 1:
            flags.append(self.data[p])
            p += 1
            if flags[-1] & 8:  # 같은 플래그 반복
                flags += [flags[-1]] * self.data[p]
                p += 1
        coords = []
        for short_bit, same_bit in ((2, 16), (4, 32)):  # x 좌표들, 그다음 y 좌표들
            value, values = 0, []
            for f in flags:
                if f & short_bit:
                    value += self.data[p] if f & same_bit else -self.data[p]
                    p += 1
                elif not f & same_bit:
                    value += self.s16(p)
                    p += 2
                values.append(value)
            coords.append(values)
        points = [(x + dx, y + dy) for x, y in zip(*coords)]
        result, first = [], 0
        for last in last_points:
            result.append(points[first:last + 1])
            first = last + 1
        return result


def draw_glyph(font, glyph, width, top, rows):
    """픽셀 가운데가 윤곽선 안쪽이면 칠함 (nonzero 규칙)."""
    scale = FONT_PX / font.units
    edges = []
    for outline in font.outlines(glyph):
        for (x0, y0), (x1, y1) in zip(outline, outline[1:] + outline[:1]):
            if y0 != y1:
                edges.append((x0 * scale, y0 * scale, x1 * scale, y1 * scale))
    image = []
    for row in range(rows):
        y = top - row - 0.5
        crossings = [(x0 + (y - y0) * (x1 - x0) / (y1 - y0), 1 if y1 > y0 else -1)
                     for x0, y0, x1, y1 in edges if min(y0, y1) <= y < max(y0, y1)]
        image.append([sum(d for x, d in crossings if x < col + 0.5) != 0 for col in range(width)])
    return image


def build_font(used_text):
    path = ROOT / "assets" / "fonts" / FONT_FILE
    if not path.exists():
        if FONT_FILE != "Galmuri11.ttf":
            fail(f"assets/fonts/{FONT_FILE} 가 없어요.")
        print("[에셋] 갈무리 폰트 내려받는 중 (처음 한 번만)...")
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            urllib.request.urlretrieve(GALMURI_URL, path)
        except OSError as e:
            fail(f"폰트를 내려받지 못했어요 ({e}). {GALMURI_URL} 을 assets/fonts/ 에 넣어 주세요.")
    font = PixelFont(path.read_bytes())

    codes = set(range(0x20, 0x7F)) | {ord(ch) for s in used_text for ch in s if 0x7F <= ord(ch) <= 0xFFFF}
    missing = [chr(c) for c in sorted(codes) if not font.glyph_of.get(c)]
    if missing:
        fail(f"폰트에 없는 글자가 있어요: {''.join(missing)}")

    scale = FONT_PX / font.units
    top = round(font.ascent * scale) + 2
    rows = top + round(font.descent * scale) + 2
    glyphs = []
    for code in sorted(codes):
        glyph = font.glyph_of[code]
        width = max(1, round(font.advance(glyph) * scale))
        glyphs.append((code, width, draw_glyph(font, glyph, width, top, rows)))
    used_rows = [r for _, _, image in glyphs for r, row in enumerate(image) if any(row)]
    first, last = min(used_rows), max(used_rows)  # 모든 글자에서 비어 있는 위·아래 줄은 잘라냄

    bits, table = bytearray(), []
    for code, width, image in glyphs:
        table.append(f"  {{0x{code:04X}, {width}, {len(bits)}}},")
        for row in image[first:last + 1]:
            for b in range(0, width, 8):
                bits.append(sum(0x80 >> i for i in range(8) if b + i < width and row[b + i]))
    out = [f"// 자동 생성 (firmware/build_assets.py) — {FONT_FILE} 에서 쓰인 글자 {len(glyphs)}개",
           "// Galmuri © Lee Minseo, SIL Open Font License 1.1", "#pragma once", '#include "../text.h"',
           f"#define FONT_COUNT {len(glyphs)}", f"#define FONT_HEIGHT {last - first + 1}",
           "static const uint8_t FONT_BITS[] = {"]
    out += ["  " + ",".join(f"0x{v:02X}" for v in bits[i:i + 24]) + "," for i in range(0, len(bits), 24)]
    out += ["};", "static const Glyph FONT_GLYPHS[] = {", *table, "};", ""]
    write(GEN / "font.h", "\n".join(out))
    print(f"[에셋] 폰트: {FONT_FILE} 에서 {len(glyphs)}글자")


build_sprites()
build_font(build_content(*read_characters()))
