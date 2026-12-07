#include "scenery.h"
#include "game.h"
#include "render.h"
#include "text.h"

static const uint16_t INK = rgb(74, 52, 40);  // 외곽선
static const uint16_t WHITE = rgb(255, 255, 255);

// 계절별 색: 하늘, 언덕, 잔디, 길, 나뭇잎
struct Palette { uint16_t sky, hill, grass, path, leaf; };
static const Palette SEASONS[4] = {
  {rgb(200, 230, 255), rgb(150, 205, 130), rgb(140, 204, 106), rgb(236, 214, 168), rgb(247, 182, 200)},  // 봄
  {rgb(146, 210, 255), rgb(96, 172, 80), rgb(96, 172, 74), rgb(232, 208, 156), rgb(78, 154, 62)},        // 여름
  {rgb(255, 218, 180), rgb(200, 140, 75), rgb(196, 168, 92), rgb(230, 200, 150), rgb(228, 116, 52)},     // 가을
  {rgb(214, 224, 236), rgb(226, 234, 244), rgb(240, 245, 250), rgb(220, 228, 238), rgb(250, 252, 255)},  // 겨울
};
static const Palette &pal() { return SEASONS[season()]; }

static void cloud(int x, int y) {
  canvas.fillCircle(x, y, 4, WHITE);
  canvas.fillCircle(x + 6, y - 2, 5, WHITE);
  canvas.fillCircle(x + 12, y, 4, WHITE);
}

static void tree(int x, int size) {
  int top = PATH_Y - size - 4;
  canvas.fillRect(x - 2, top, 4, size + 4, rgb(120, 82, 54));
  int cy = top - size / 2;
  for (int outline = 1; outline >= 0; outline--) {  // 테두리 먼저, 그 위에 잎
    uint16_t c = outline ? INK : pal().leaf;
    canvas.fillCircle(x - size / 2, cy + 2, size / 2 + outline, c);
    canvas.fillCircle(x + size / 2, cy + 2, size / 2 + outline, c);
    canvas.fillCircle(x, cy - size / 3, size / 2 + 1 + outline, c);
  }
}

static void house(int x, int width, uint16_t roof, bool big) {
  int wallTop = PATH_Y - (big ? 22 : 20), roofTop = wallTop - (big ? 18 : 14);
  int left = x - width / 2;
  canvas.fillRect(left, wallTop, width, PATH_Y - wallTop, rgb(250, 238, 216));
  canvas.drawRect(left, wallTop, width, PATH_Y - wallTop, INK);
  canvas.fillTriangle(left - 4, wallTop, x, roofTop, left + width + 3, wallTop, roof);
  canvas.drawTriangle(left - 4, wallTop, x, roofTop, left + width + 3, wallTop, INK);
  if (season() == 3) canvas.fillTriangle(x - 8, roofTop + 6, x, roofTop + 1, x + 8, roofTop + 6, WHITE);  // 지붕 눈
  canvas.fillRect(x - 5, PATH_Y - 13, 10, 13, rgb(150, 98, 62));  // 문
  canvas.drawRect(x - 5, PATH_Y - 13, 10, 13, INK);
  for (int side = -1; side <= 1; side += 2) {  // 창문 두 개
    int wx = x + side * (width / 4 + 3) - 4;
    canvas.fillRect(wx, wallTop + 4, 8, 7, rgb(160, 214, 246));
    canvas.drawRect(wx, wallTop + 4, 8, 7, INK);
  }
}

static void bush(int x) {
  canvas.fillCircle(x - 3, PATH_Y - 4, 5, INK);
  canvas.fillCircle(x + 3, PATH_Y - 4, 5, INK);
  canvas.fillCircle(x - 3, PATH_Y - 4, 4, pal().hill);
  canvas.fillCircle(x + 3, PATH_Y - 4, 4, pal().hill);
}

static void mailbox(int x) {
  canvas.fillRect(x, PATH_Y - 12, 2, 12, rgb(120, 84, 60));
  canvas.fillRoundRect(x - 3, PATH_Y - 18, 8, 7, 2, rgb(214, 74, 64));
  canvas.drawRoundRect(x - 3, PATH_Y - 18, 8, 7, 2, INK);
}

static void lamp(int x) {
  canvas.fillRect(x, PATH_Y - 26, 2, 26, rgb(70, 70, 80));
  canvas.fillRoundRect(x - 3, PATH_Y - 32, 8, 7, 2, rgb(255, 224, 140));
  canvas.drawRoundRect(x - 3, PATH_Y - 32, 8, 7, 2, rgb(70, 70, 80));
}

static void fence(int x) {
  for (int k = 0; k < 10; k += 4) canvas.fillRect(x + k, PATH_Y - 9, 2, 9, rgb(214, 170, 120));
  canvas.drawFastHLine(x, PATH_Y - 6, 10, rgb(214, 170, 120));
}

static void weather() {  // 봄엔 꽃잎, 겨울엔 눈이 흩날림
  if (season() != 0 && season() != 3) return;
  uint16_t color = season() == 0 ? rgb(255, 180, 205) : WHITE;
  for (int i = 0; i < 10; i++) {
    int x = (i * 37 + g.now / (40 + i * 3)) % SCREEN_W;
    int y = (i * 53 + g.now / (50 + i * 4)) % SCREEN_H;
    canvas.fillRect(x, y, 2, 1 + (season() == 3), color);
  }
}

static void emptyLot(int x) {  // 빈터: "?" 팻말
  canvas.fillRect(x - 1, PATH_Y - 16, 3, 16, rgb(196, 140, 88));
  canvas.fillRect(x - 9, PATH_Y - 24, 19, 11, rgb(196, 140, 88));
  canvas.drawRect(x - 9, PATH_Y - 24, 19, 11, INK);
  drawText(x - 3, PATH_Y - 25, "?", INK);
}

void drawOutdoor(int cam) {
  canvas.fillScreen(pal().sky);
  for (int i = 0; i < 3; i++) {  // 구름은 천천히 흘러감
    int x = ((i * 75 + (int)(g.now / 300) - cam / 5) % 220 + 220) % 220 - 30;
    cloud(x, 10 + (i % 2) * 9);
  }
  for (int i = -1; i < 4; i++) {  // 언덕은 절반 속도로 지나감 (멀리 있는 느낌)
    int x = i * 60 - (cam / 2) % 60;
    canvas.fillCircle(x + 30, GROUND_Y + 8, 26, pal().hill);
  }
  canvas.fillRect(0, GROUND_Y, SCREEN_W, PATH_Y - GROUND_Y, pal().grass);
  canvas.fillRect(0, PATH_Y, SCREEN_W, SCREEN_H - PATH_Y, pal().path);
}

void drawVillage(int cam) {
  drawOutdoor(cam);
  fence(2 - cam);                                         // 마을 왼쪽 끝
  house(HOME_DOOR_X - cam, 52, rgb(181, 82, 59), true);  // 우리 집
  mailbox(84 - cam);
  tree(112 - cam, 12);
  bush(140 - cam);

  // 광장: 큰 나무, 벤치, (레벨이 오르면) 꽃밭·그네
  tree(236 - cam, 20);
  canvas.fillRect(184 - cam, PATH_Y - 8, 24, 3, rgb(170, 110, 66));
  canvas.fillRect(186 - cam, PATH_Y - 5, 2, 5, INK);
  canvas.fillRect(204 - cam, PATH_Y - 5, 2, 5, INK);
  if (g.s.level >= SWING_LEVEL) {
    canvas.drawFastVLine(250 - cam, 24, 30, INK);
    canvas.drawFastVLine(260 - cam, 24, 30, INK);
    canvas.fillRect(249 - cam, 53, 13, 3, rgb(170, 110, 66));
  }
  lamp(292 - cam);
  bush(318 - cam);
  if (g.s.level >= FLOWERS_LEVEL) {
    static const uint16_t colors[3] = {rgb(255, 120, 150), rgb(255, 220, 90), WHITE};
    for (int x = 172; x < 300; x += 6) canvas.fillCircle(x - cam, GROUND_Y + 4 + x % 3, 1, colors[x % 3]);
  }

  // 친구 집 3채 (아직 아무도 안 왔으면 빈터)
  for (int i = 0; i < 3; i++) {
    int c = g.s.house[i];
    if (c < 4) house(HOUSE_X[i] - cam, 42, CHAR_COLOR[c], false);
    else emptyLot(HOUSE_X[i] - cam);
  }

  bush(409 - cam);
  bush(499 - cam);

  if (g.s.level >= POND_LEVEL) canvas.fillRoundRect(582 - cam, GROUND_Y, 44, 9, 4, rgb(108, 182, 232));
  else tree(600 - cam, 12);
  fence(WORLD_W - 12 - cam);                             // 마을 오른쪽 끝
  weather();
}

void drawRoom(bool night) {
  canvas.fillRect(0, 0, SCREEN_W, FLOOR_Y, rgb(255, 242, 218));        // 벽
  canvas.fillRect(0, 43, SCREEN_W, 2, rgb(214, 172, 120));             // 벽 띠
  canvas.fillRect(0, FLOOR_Y, SCREEN_W, SCREEN_H - FLOOR_Y, rgb(218, 160, 102));  // 마루
  for (int y = FLOOR_Y + 3; y < SCREEN_H; y += 4) canvas.drawFastHLine(0, y, SCREEN_W, rgb(196, 138, 86));

  // 창문: 낮에는 계절 하늘, 밤에는 달
  uint16_t frame = rgb(185, 130, 90);
  canvas.fillRect(104, 5, 46, 30, night ? rgb(30, 36, 72) : pal().sky);
  if (night) {
    canvas.fillCircle(138, 14, 5, rgb(255, 240, 170));
    canvas.fillCircle(141, 12, 4, rgb(30, 36, 72));  // 초승달
  } else {
    canvas.fillCircle(118, 40, 14, pal().hill);
    cloud(126, 14);
  }
  canvas.drawRect(102, 3, 50, 34, frame);
  canvas.drawRect(103, 4, 48, 32, frame);
  canvas.drawFastVLine(127, 5, 30, frame);
  canvas.drawFastHLine(104, 20, 46, frame);

  canvas.fillRoundRect(36, 56, 88, 9, 4, rgb(242, 198, 160));         // 러그
  canvas.fillRect(127, 52, 3, 8, rgb(110, 70, 44));                    // 낮은 탁자
  canvas.fillRect(147, 52, 3, 8, rgb(110, 70, 44));
  canvas.fillRoundRect(122, 49, 32, 5, 2, rgb(160, 102, 62));

  if (night) {  // 불 끈 방: 전체를 절반 밝기로
    uint16_t *px = canvas.getBuffer();
    for (int i = 0; i < SCREEN_W * SCREEN_H; i++) px[i] = (px[i] >> 1) & 0x7BEF;
  }
}
