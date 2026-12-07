#include "text.h"
#include "gen/font.h"
#include "render.h"

// UTF-8 한 글자를 읽고 다음 글자로 넘어감
static uint32_t nextChar(const char *&p) {
  uint8_t c = *p++;
  if (c < 0x80) return c;
  int more = c >= 0xF0 ? 3 : c >= 0xE0 ? 2 : 1;
  uint32_t code = c & (0x3F >> more);
  while (more-- && (*p & 0xC0) == 0x80) code = (code << 6) | (*p++ & 0x3F);
  return code;
}

static const Glyph *findGlyph(uint32_t code) {  // 코드 순으로 정렬돼 있어서 이진 탐색
  int lo = 0, hi = FONT_COUNT - 1;
  while (lo <= hi) {
    int mid = (lo + hi) / 2;
    if (FONT_GLYPHS[mid].code == code) return &FONT_GLYPHS[mid];
    if (FONT_GLYPHS[mid].code < code) lo = mid + 1;
    else hi = mid - 1;
  }
  return nullptr;
}

static int charWidth(uint32_t code) {
  const Glyph *gl = findGlyph(code);
  return gl ? gl->width : 6;
}

int textWidth(const char *s, int len) {
  const char *end = len < 0 ? nullptr : s + len;
  int w = 0;
  while (*s && s != end) w += charWidth(nextChar(s));
  return w;
}

int drawText(int x, int y, const char *s, uint16_t color, int len) {
  const char *end = len < 0 ? nullptr : s + len;
  int startX = x;
  while (*s && s != end) {
    const Glyph *gl = findGlyph(nextChar(s));
    if (!gl) {  // 폰트에 없는 글자
      x += 6;
      continue;
    }
    const uint8_t *bits = FONT_BITS + gl->offset;
    int bytesPerRow = (gl->width + 7) / 8;
    for (int row = 0; row < FONT_HEIGHT; row++)
      for (int col = 0; col < gl->width; col++)
        if (bits[row * bytesPerRow + col / 8] & (0x80 >> (col % 8))) canvas.drawPixel(x + col, y + row, color);
    x += gl->width;
  }
  return x - startX;
}

void drawTextCentered(int centerX, int y, const char *s, uint16_t color) {
  drawText(centerX - textWidth(s) / 2, y, s, color);
}

int wrapText(const char *s, int width, const char **starts, int *lens, int maxLines) {
  int n = 0;
  while (*s && n < maxLines) {
    // 폭이 넘칠 때까지 글자를 담고, 넘치면 마지막 띄어쓰기에서 자름
    const char *p = s, *lastSpace = nullptr;
    int w = 0;
    while (*p && *p != '\n') {
      const char *q = p;
      uint32_t code = nextChar(q);
      if (w + charWidth(code) > width && p > s) break;
      if (code == ' ') lastSpace = p;
      w += charWidth(code);
      p = q;
    }
    const char *end = (*p && *p != '\n' && lastSpace) ? lastSpace : p;
    starts[n] = s;
    lens[n] = end - s;
    n++;
    s = end;
    if (*s == ' ' || *s == '\n') s++;
  }
  return n;
}

int countLines(const char *s, int width) {
  const char *starts[8];
  int lens[8];
  return wrapText(s, width, starts, lens, 8);
}
