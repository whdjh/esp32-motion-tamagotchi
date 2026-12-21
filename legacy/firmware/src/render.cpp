// render.cpp - 화면 그리기: 집, 마을, 대화창, 딸기 받기, 상태창
#include "render.h"
#include <stdio.h>
#include "game.h"
#include "gen/sprites.h"  // assets/raw/*.png 에서 빌드 때 자동 생성
#include "scenery.h"
#include "text.h"

GFXcanvas16 canvas(SCREEN_W, SCREEN_H);

static const uint16_t INK = rgb(74, 52, 40);
static const uint16_t CREAM = rgb(255, 248, 232);
static const uint16_t BAR = rgb(91, 63, 46);
static const uint16_t WHITE = rgb(255, 255, 255);
static const uint16_t PINK = rgb(240, 100, 140);

// ==================== 그림 ====================
// 투명색을 빼고 그림 붙이기. skipRows: 위에서부터 그리지 않을 줄 수 (한 입씩 먹힌 음식)
static void sprite(int x, int y, int w, int h, const uint16_t *pixels, int skipRows = 0) {
  uint16_t *screen = canvas.getBuffer();
  for (int sy = skipRows; sy < h; sy++) {
    for (int sx = 0; sx < w; sx++) {
      uint16_t c = pixels[sy * w + sx];
      int dx = x + sx, dy = y + sy;
      if (c != SPRITE_TRANSPARENT && dx >= 0 && dx < SCREEN_W && dy >= 0 && dy < SCREEN_H) screen[dy * SCREEN_W + dx] = c;
    }
  }
}

// 64×64 그림을 1/scale 로 줄여 붙이기 (마을은 1/2, 상태창 얼굴은 1/4).
// scale×scale 칸 중 가장 어두운 색을 써서 외곽선이 끊기지 않게
static void spriteSmall(int x, int y, const uint16_t *pixels, int scale) {
  uint16_t *screen = canvas.getBuffer();
  int size = 64 / scale;
  for (int oy = 0; oy < size; oy++) {
    for (int ox = 0; ox < size; ox++) {
      uint16_t best = SPRITE_TRANSPARENT;
      int opaque = 0;
      for (int k = 0; k < scale * scale; k++) {
        uint16_t c = pixels[(oy * scale + k / scale) * 64 + ox * scale + k % scale];
        if (c == SPRITE_TRANSPARENT) continue;
        opaque++;
        if (best == SPRITE_TRANSPARENT || c < best) best = c;  // RGB565 값이 작을수록 대체로 어두움
      }
      int dx = x + ox, dy = y + oy;
      if (opaque * 2 >= scale * scale && dx >= 0 && dx < SCREEN_W && dy >= 0 && dy < SCREEN_H) screen[dy * SCREEN_W + dx] = best;
    }
  }
}

static const uint16_t *charFrame(int c, Anim anim, int frame) {
  const CharSprites &cs = CHAR_TABLE[c];
  switch (anim) {
    case ANIM_WALK: return cs.walk[frame];
    case ANIM_HAPPY: return cs.happy[frame];
    case ANIM_DIRTY: return cs.dirty[frame];
    case ANIM_SLEEP: return cs.sleep[frame];
    default: return cs.idle[frame];  // 먹을 때는 가만히 선 그림 + 음식
  }
}

// 걸은 거리에 맞춰 발을 번갈아 내딛기 (stride 픽셀마다 한 발)
static int stepFrame(float walked, int stride) { return (int)(walked / stride) % 2; }

static void heart(int x, int y) {
  canvas.fillCircle(x - 2, y, 2, PINK);
  canvas.fillCircle(x + 2, y, 2, PINK);
  canvas.fillTriangle(x - 4, y + 1, x + 4, y + 1, x, y + 5, PINK);
}

static void shadow(int centerX, int y, int width) {
  canvas.fillRoundRect(centerX - width / 2, y, width, 3, 1, rgb(170, 130, 95));
}

// 말풍선: 1 배고파(주먹밥) 2 놀아 줘(공) 3 얘기하자(…) 4 수다(하트)
static void bubble(int x, int y, int kind) {
  canvas.fillRoundRect(x - 7, y, 15, 12, 3, WHITE);
  canvas.drawRoundRect(x - 7, y, 15, 12, 3, INK);
  int cy = y + 6;
  if (kind == 1) {
    canvas.fillTriangle(x - 4, cy + 3, x, cy - 4, x + 4, cy + 3, rgb(230, 230, 230));
    canvas.fillRect(x - 2, cy, 5, 3, rgb(40, 60, 40));  // 김
  } else if (kind == 2) {
    canvas.fillCircle(x, cy, 3, rgb(230, 70, 70));
    canvas.drawFastHLine(x - 3, cy, 7, WHITE);
  } else if (kind == 3) {
    for (int k = -1; k <= 1; k++) canvas.fillRect(x + k * 3 - 1, cy, 2, 2, INK);
  } else {
    heart(x, cy - 2);
  }
}

static void envelope(int x, int y) {  // 마을 친구 부탁이 있다는 표시
  canvas.fillRect(x, y, 9, 7, WHITE);
  canvas.drawRect(x, y, 9, 7, INK);
  canvas.drawLine(x, y, x + 4, y + 3, INK);
  canvas.drawLine(x + 8, y, x + 4, y + 3, INK);
}

// ==================== 공용 화면 조각 ====================
static void pill(int x, int y, const char *s, uint16_t bg, uint16_t fg) {
  canvas.fillRoundRect(x, y, textWidth(s) + 8, 15, 3, bg);
  drawText(x + 4, y + 1, s, fg);
}

static void hud() {  // 왼쪽 위 레벨과 경험치, 오른쪽 위 "!"
  char buf[12];
  snprintf(buf, sizeof(buf), tx(T_LEVEL), g.s.level);
  int w = textWidth(buf);
  canvas.fillRoundRect(2, 2, w + 30, 15, 3, BAR);
  drawText(6, 3, buf, CREAM);
  canvas.fillRect(w + 9, 8, 18, 4, INK);
  canvas.fillRect(w + 9, 8, g.s.xp * 18 / xpToNext(g.s.level), 4, rgb(120, 210, 120));
  if (g.needsCare && g.frame) {
    canvas.fillCircle(151, 9, 6, rgb(226, 60, 60));
    drawText(149, 3, "!", WHITE);
  }
  if (g.mode != MODE_VILLAGE && hasRequests()) envelope(132, 5 + g.frame);
}

static void toastBox(int y) {
  if (g.now >= g.toastUntil) return;
  const char *starts[2];
  int lens[2], w = 0;
  int n = wrapText(g.toast, SCREEN_W - 16, starts, lens, 2);
  for (int i = 0; i < n; i++) w = max(w, textWidth(starts[i], lens[i]));
  int x = (SCREEN_W - w) / 2 - 6;
  canvas.fillRoundRect(x, y, w + 12, 3 + n * LINE_H, 4, INK);
  for (int i = 0; i < n; i++) drawText(x + 6, y + 1 + i * LINE_H, starts[i], CREAM, lens[i]);
}

static void bottomBar(const char *label) {
  canvas.fillRect(0, 66, SCREEN_W, 14, BAR);
  drawTextCentered(SCREEN_W / 2, 67, label, CREAM);
}

// 대화창: 방에서는 아래, 마을에서는 위 (캐릭터를 가리지 않게)
static void dialogBox() {
  const Line &line = g.dlg.pages[g.dlg.page];
  const char *starts[8];
  int lens[8];
  int n = wrapText(line.text, DIALOG_WIDTH, starts, lens, 8);
  int first = g.dlg.part * 2;
  int y = g.dlg.inVillage ? 0 : 46;

  canvas.fillRoundRect(1, y, 158, 34, 4, CREAM);
  canvas.drawRoundRect(1, y, 158, 34, 4, INK);
  for (int i = 0; i < 2 && first + i < n; i++) drawText(6, y + 3 + i * 14, starts[first + i], INK, lens[first + i]);

  if (line.who >= 0) {  // 이름표
    const char *name = CHAR_NAME[line.who];
    int tagY = g.dlg.inVillage ? y + 32 : y - 13;
    canvas.fillRoundRect(5, tagY, textWidth(name) + 10, 15, 3, CHAR_COLOR[line.who]);
    drawText(10, tagY + 1, name, WHITE);
  }
  bool more = first + 2 < n || g.dlg.page + 1 < g.dlg.count;
  if (more && g.frame) canvas.fillTriangle(147, y + 27, 153, y + 27, 150, y + 30, INK);  // ▼ 다음
}

// ==================== 집 ====================
static void homeScreen() {
  drawRoom(g.s.sleeping);
  int c = g.s.starter;
  int x = (int)g.petX;
  Anim anim = petAnim();
  bool moving = anim == ANIM_WALK && g.now >= g.actUntil;

  for (int i = 0; i < g.s.poop; i++) sprite(96 + i * 18, 42, 20, 20, ICON_POOP[g.frame]);
  shadow(x + 32, 59, 28);

  if (anim == ANIM_EAT) {  // 고른 음식을 들고 오물오물, 0.7초마다 한 입
    int bitten = (2400 - (g.actUntil - g.now)) / 700;
    int chew = (g.now / 180) % 2;
    sprite(x, chew, 64, 64, charFrame(c, ANIM_IDLE, 0));
    if (bitten < 3) sprite(x + 22, 30 + chew, 20, 20, FOOD_TABLE[g.food][0], bitten * 7);
  } else if (moving) {
    int f = stepFrame(g.petWalked, 5);
    sprite(x, -f, 64, 64, charFrame(c, ANIM_WALK, f));  // 한 발 디딜 때 살짝 통통
  } else {
    sprite(x, 0, 64, 64, charFrame(c, anim, g.frame));
  }

  if (anim == ANIM_HAPPY) sprite(x + 46, 2 - g.frame * 2, 20, 20, ICON_HEART);
  if (anim == ANIM_SLEEP) drawText(x + 50, 8 - g.frame * 3, "Z z", rgb(255, 240, 160));
  if (g.now < g.broomUntil) sprite(70 + (g.broomUntil - g.now) / 20 % 60, 34, 28, 28, ICON_BROOM);

  hud();
}

static void homeMenu() {
  bool wake = g.menu == 3 && g.s.sleeping;
  bottomBar(wake ? tx(T_MENU_WAKE) : MENU_LABEL[g.menu]);
  for (int i = 0; i < 6; i++) canvas.fillRect(5 + i * 5, 72, 3, 3, i == g.menu ? rgb(255, 196, 90) : rgb(150, 118, 96));
  canvas.fillTriangle(150, 69, 150, 77, 154, 73, rgb(255, 196, 90));  // A 를 누르면 다음
}

static void foodScreen() {
  homeScreen();
  canvas.fillRoundRect(82, 18, 74, 46, 4, CREAM);
  canvas.drawRoundRect(82, 18, 74, 46, 4, INK);
  drawTextCentered(119, 19, tx(T_FOOD_PICK), INK);
  sprite(109, 31, 20, 20, FOOD_TABLE[g.food][g.frame]);
  drawTextCentered(119, 49, FOOD_NAME[g.food], rgb(180, 80, 50));
  bottomBar(tx(T_FOOD_KEYS));
}

// 방에서 하는 대화: 혼자면 가운데, 새 친구가 오면 둘이 나란히
static void roomDialogScene() {
  drawRoom(false);
  int c = g.s.starter, guest = g.dlg.guest;
  int who = g.dlg.pages[g.dlg.page].who;
  if (c == NO_CHAR) {  // 아직 상자
    sprite(48, 0, 64, 64, GACHA_BOX[g.frame]);
  } else if (guest < 0) {
    sprite(48, 0, 64, 64, charFrame(c, ANIM_HAPPY, g.frame));
  } else {
    sprite(6, who == c ? -g.frame : 0, 64, 64, charFrame(c, ANIM_IDLE, g.frame));
    sprite(90, who == guest ? -g.frame : 0, 64, 64, charFrame(guest, ANIM_HAPPY, g.frame));
  }
}

// ==================== 마을 ====================
static void villageScene() {
  int cam = constrain((int)g.px - 64, 0, WORLD_W - SCREEN_W);
  drawVillage(cam);

  for (int c = 0; c < 4; c++) {
    if (!isResident(c) || c == g.s.starter || g.fr[c].inside) continue;
    const Friend &f = g.fr[c];
    int x = (int)f.x - cam - 16;
    shadow(x + 16, 75, 16);
    bool walking = g.now >= f.waitUntil && fabsf(f.target - f.x) > 0.7f;
    int frame = walking ? stepFrame(f.walked, 6) : g.frame;
    Anim anim = walking ? ANIM_WALK : (f.chatWith >= 0 ? ANIM_HAPPY : ANIM_IDLE);
    spriteSmall(x, 46 - (walking && frame), charFrame(c, anim, frame), 2);
    if (f.request) bubble(x + 16, 32 - g.frame, f.request);
    else if (f.chatWith >= 0) bubble(x + 16, 32 - g.frame, 4);
  }

  int x = (int)g.px - cam - 16;
  shadow(x + 16, 75, 16);
  int frame = g.pWalking ? stepFrame(g.pWalked, 8) : g.frame;
  spriteSmall(x, 46 - (g.pWalking && frame), charFrame(g.s.starter, g.pWalking ? ANIM_WALK : ANIM_IDLE, frame), 2);
}

static void villageScreen() {
  villageScene();
  hud();
  const char *hint = nullptr;
  if (g.nearFriend >= 0) hint = tx(T_HINT_TALK);
  else if (g.knockFriend >= 0) hint = tx(T_HINT_KNOCK);
  else if (fabsf(g.px - HOME_DOOR_X) < 14) hint = tx(T_HINT_HOME);
  if (hint) pill(SCREEN_W / 2 - textWidth(hint) / 2 - 4, 20, hint, INK, CREAM);
}

// ==================== 딸기 받기 ====================
static void gameScreen() {
  drawOutdoor(180);
  for (const Berry &b : g.berries)
    if (b.on) sprite((int)b.x, (int)b.y, 20, 20, FOOD_TABLE[b.honey ? 2 : 1][g.frame]);  // 딸기 (가끔 꿀)
  shadow((int)g.px + 16, 75, 16);
  int frame = g.pWalking ? stepFrame(g.pWalked, 8) : g.frame;
  spriteSmall((int)g.px, 46, charFrame(g.s.starter, g.pWalking ? ANIM_WALK : ANIM_HAPPY, frame), 2);

  char buf[24];
  snprintf(buf, sizeof(buf), tx(T_GAME_SCORE), g.score);
  pill(2, 2, buf, INK, CREAM);
  uint32_t left = g.gameEnd > g.now ? g.gameEnd - g.now : 0;
  canvas.fillRect(104, 6, 52, 6, INK);
  canvas.fillRect(105, 7, left * 50 / (GAME_SEC * 1000), 4, rgb(120, 210, 120));
  if (GAME_SEC * 1000 - left < 1800) {  // 처음 잠깐 제목과 설명
    pill(SCREEN_W / 2 - textWidth(tx(T_GAME_TITLE)) / 2 - 4, 18, tx(T_GAME_TITLE), rgb(214, 74, 64), WHITE);
    pill(SCREEN_W / 2 - textWidth(tx(T_GAME_HELP)) / 2 - 4, 36, tx(T_GAME_HELP), INK, CREAM);
  }
}

// ==================== 상태창 (A 로 쪽 넘기기) ====================
static void bar(int x, int y, int w, int value, int max, uint16_t color) {
  canvas.fillRect(x, y, w, 7, rgb(230, 214, 190));
  canvas.drawRect(x, y, w, 7, INK);
  canvas.fillRect(x + 1, y + 1, value * (w - 2) / max, 5, color);
}

static void drawLines(int x, int y, const char *s, uint16_t color, int maxLines) {  // 줄바꿈해서 쓰기
  const char *starts[4];
  int lens[4];
  int n = wrapText(s, SCREEN_W - 8, starts, lens, maxLines);
  for (int i = 0; i < n; i++) drawText(x, y + i * LINE_H, starts[i], color, lens[i]);
}

static void statusScreen() {
  const SaveData &s = g.s;
  char buf[64];
  canvas.fillScreen(rgb(255, 246, 230));
  for (int i = 0; i < 3; i++) canvas.fillRect(142 + i * 5, 5, 3, 3, i == g.page ? INK : rgb(200, 180, 150));

  if (g.page == 0) {  // 내 캐릭터
    int w = drawText(4, 1, CHAR_NAME[s.starter], CHAR_COLOR[s.starter]);
    snprintf(buf, sizeof(buf), tx(T_LEVEL), s.level);
    drawText(w + 9, 1, buf, INK);
    const char *labels[4] = {tx(T_STATUS_HUNGER), tx(T_STATUS_MOOD), tx(T_STATUS_ENERGY), tx(T_STATUS_XP)};
    int values[4] = {s.hunger, s.mood, s.energy, s.xp};
    int maxes[4] = {100, 100, 100, xpToNext(s.level)};
    uint16_t colors[4] = {rgb(246, 160, 60), PINK, rgb(90, 170, 240), rgb(120, 200, 110)};
    int barX = 0;
    for (const char *l : labels) barX = max(barX, textWidth(l) + 10);
    for (int i = 0; i < 4; i++) {
      drawText(4, 15 + i * LINE_H, labels[i], INK);
      bar(barX, 18 + i * LINE_H, 154 - barX, values[i], maxes[i], colors[i]);
    }
    snprintf(buf, sizeof(buf), tx(T_STATUS_DAY), SEASON_NAME[season()], s.day);
    drawText(4, 66, buf, rgb(140, 100, 70));
    snprintf(buf, sizeof(buf), tx(T_STATUS_STEPS), (unsigned long)s.steps);
    drawText(156 - textWidth(buf), 66, buf, rgb(140, 100, 70));

  } else if (g.page == 1) {  // 마을 친구들
    drawText(4, 1, tx(T_STATUS_FRIENDS), INK);
    for (int c = 0; c < 4; c++) {
      int y = 15 + c * 15;
      if (!isResident(c)) {
        canvas.fillCircle(12, y + 6, 6, rgb(220, 205, 185));
        drawText(24, y, tx(T_STATUS_UNKNOWN), rgb(180, 160, 140));
        continue;
      }
      spriteSmall(4, y - 2, CHAR_TABLE[c].idle[0], 4);
      drawText(24, y, CHAR_NAME[c], INK);
      for (int k = 0; k < 5; k++)  // 친한 정도 하트 5칸
        if (k < (s.friendship[c] + 19) / 20) heart(124 + k * 8, y + 5);
    }

  } else {  // 다음 친구 힌트
    drawText(4, 1, tx(T_STATUS_NEXT), INK);
    int level = nextFriendLevel();
    if (!level) {
      drawText(4, 16, tx(T_STATUS_ALL), rgb(180, 80, 50));
    } else {
      snprintf(buf, sizeof(buf), tx(T_STATUS_GATE), level);
      drawLines(4, 15, buf, rgb(180, 80, 50), 1);
      int c = likelyFriend();
      int care = s.care[CHAR_LIKES[c]];
      if (s.level >= level && care < FRIEND_MIN_CARE) drawLines(4, 28, CARE_WANT[CHAR_LIKES[c]], INK, 2);
      else if (care > 0) drawLines(4, 28, CARE_HINT[CHAR_LIKES[c]], INK, 2);
    }
    snprintf(buf, sizeof(buf), "%s %u  %s %u  %s %u  %s %u", CARE_NAME[0], s.care[0], CARE_NAME[1], s.care[1],
             CARE_NAME[2], s.care[2], CARE_NAME[3], s.care[3]);
    drawLines(4, 54, buf, rgb(140, 100, 70), 2);
  }
}

// ==================== 한 프레임 ====================
static void resetOverlay() {
  if (g.askReset) {
    uint16_t *px = canvas.getBuffer();
    for (int i = 0; i < SCREEN_W * SCREEN_H; i++) px[i] = (px[i] >> 1) & 0x7BEF;
    canvas.fillRoundRect(10, 18, 140, 44, 4, CREAM);
    drawTextCentered(80, 23, tx(T_RESET_ASK), rgb(180, 40, 40));
    drawTextCentered(80, 42, tx(T_RESET_YESNO), INK);
  } else if (g.resetHold) {
    canvas.fillRect(4, 2, 152, 16, rgb(180, 40, 40));
    canvas.fillRect(4, 2, min(152, (int)(g.now - g.resetHold) * 152 / 3000), 16, rgb(240, 160, 40));
    drawTextCentered(80, 3, tx(T_RESET_HOLDING), WHITE);
  }
}

void drawScreen() {
  if (g.dlg.active) {
    if (g.dlg.inVillage) villageScene();
    else roomDialogScene();
    dialogBox();
  } else {
    switch (g.mode) {
      case MODE_BOX:
        drawRoom(false);
        sprite(48 + (g.frame ? 2 : -2), 0, 64, 64, GACHA_BOX[g.frame]);
        bottomBar(tx(T_BOX_PROMPT));
        break;
      case MODE_HOME:
        homeScreen();
        homeMenu();
        toastBox(20);
        break;
      case MODE_FOOD: foodScreen(); break;
      case MODE_GAME: gameScreen(); break;
      case MODE_VILLAGE:
        villageScreen();
        toastBox(38);
        break;
      case MODE_STATUS: statusScreen(); break;
    }
  }
  resetOverlay();
}
