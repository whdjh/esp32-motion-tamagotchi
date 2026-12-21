// game.cpp - 게임 규칙: 돌봄, 레벨, 친구 이사, 마을, 딸기 받기, 저장
#include "game.h"
#include <Arduino.h>
#include <Preferences.h>
#include "sound.h"
#include "text.h"

Game g;
const int HOUSE_X[3] = {364, 454, 544};

// 음식 효과 {배부름, 기분} — 밥, 딸기, 꿀, 당고, 핫케이크
static const uint8_t FOOD_EFFECT[5][2] = {{30, 0}, {10, 10}, {10, 15}, {15, 10}, {20, 10}};

static Preferences prefs;
static uint32_t lastSecondMs;   // 1초 타이머
static uint32_t poopAt;         // 다음 똥 (초)
static uint32_t nextCall;       // 다음 알림음 (초)
static uint32_t nextArrival;    // 다음 친구가 올 수 있는 시각 (초)
static bool neededBefore;
static float lastTilt;

// ==================== 작은 도우미 ====================
static void add(uint8_t &stat, int amount) { stat = constrain(stat + amount, 0, 100); }

static void toast(const char *fmt, ...) {
  va_list args;
  va_start(args, fmt);
  vsnprintf(g.toast, sizeof(g.toast), fmt, args);
  va_end(args);
  g.toastUntil = g.now + 2600;
}

static void refuse(UiText text) {
  toast("%s", tx(text));
  Sound::cancel();
}

static void doing(Anim act, int ms) {  // 잠깐 하는 동작
  g.act = act;
  g.actUntil = g.now + ms;
}

static void save() {
  prefs.begin("tama2");
  prefs.putBytes("save", &g.s, sizeof(g.s));
  prefs.end();
}

static bool load() {
  prefs.begin("tama2", true);
  bool ok = prefs.getBytes("save", &g.s, sizeof(g.s)) == sizeof(g.s);
  prefs.end();
  return ok && g.s.version == SAVE_VERSION;
}

// ==================== 상태 묻기 (화면에서도 씀) ====================
bool isResident(int c) { return g.s.residents & (1 << c); }

bool hasRequests() {
  for (int c = 0; c < 4; c++)
    if (isResident(c) && c != g.s.starter && g.fr[c].request) return true;
  return false;
}

int friendCount() {
  int n = 0;
  for (int c = 0; c < 4; c++) n += isResident(c);
  return n;
}

int nextFriendLevel() {
  int n = friendCount();
  return (n >= 1 && n <= 3) ? FRIEND_LEVELS[n - 1] : 0;
}

int likelyFriend() {  // 아직 안 온 친구 중, 좋아하는 돌봄을 가장 많이 받은 친구
  int best = -1;
  for (int c = 0; c < 4; c++) {
    if (isResident(c)) continue;
    if (best < 0 || g.s.care[CHAR_LIKES[c]] > g.s.care[CHAR_LIKES[best]]) best = c;
  }
  return best;
}

uint8_t season() { return (g.s.day / DAYS_PER_SEASON) % 4; }

Anim petAnim() {
  if (g.s.sleeping) return ANIM_SLEEP;
  if (g.now < g.actUntil) return g.act;
  if (fabsf(g.petTarget - g.petX) >= 1) return ANIM_WALK;
  if (g.s.poop || g.s.mood < 25 || g.s.hunger < 15) return ANIM_DIRTY;
  return ANIM_IDLE;
}

// ==================== 대화 ====================
static void addLines(const Script &script) {
  for (int i = 0; i < script.count && g.dlg.count < 10; i++) g.dlg.pages[g.dlg.count++] = script.lines[i];
}

static void startDialog(const Script &script, bool inVillage, int guest) {
  g.dlg = Dialog{};
  g.dlg.active = true;
  g.dlg.inVillage = inVillage;
  g.dlg.guest = guest;
  g.dlg.arrived = -1;
  addLines(script);
}

static void say(int c, const char *first, const char *second = nullptr) {  // 마을에서 c 가 한두 마디
  Line lines[2] = {{(int8_t)c, first}, {(int8_t)c, second}};
  startDialog({lines, (uint8_t)(second ? 2 : 1)}, true, c);
}

static void nextPage() {
  Dialog &d = g.dlg;
  Sound::click();
  if ((d.part + 1) * 2 < countLines(d.pages[d.page].text, DIALOG_WIDTH)) {  // 같은 문장의 다음 두 줄
    d.part++;
    return;
  }
  d.part = 0;
  if (++d.page < d.count) return;
  d.active = false;
  if (d.arrived >= 0) {
    toast(tx(T_NEW_HOUSE), CHAR_NAME[d.arrived]);
    Sound::happy();
  }
}

// ==================== 경험치와 친구 이사 ====================
static void gainXp(int xp) {
  SaveData &s = g.s;
  s.xp += xp;
  while (s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level++;
    Sound::levelUp();
    if (s.level == FLOWERS_LEVEL) toast("%s", tx(T_DECO_FLOWERS));
    else if (s.level == POND_LEVEL) toast("%s", tx(T_DECO_POND));
    else if (s.level == SWING_LEVEL) toast("%s", tx(T_DECO_SWING));
    else toast(tx(T_LEVEL_UP), s.level);
    // 레벨은 됐는데 좋아하는 돌봄이 모자라면 힌트
    int c = likelyFriend();
    if (c >= 0 && nextFriendLevel() && s.level >= nextFriendLevel() && s.care[CHAR_LIKES[c]] < FRIEND_MIN_CARE)
      toast("%s", CARE_WANT[CHAR_LIKES[c]]);
  }
}

static void careDone(Care care, int xp) {
  g.s.care[care]++;
  gainXp(xp);
  save();
}

static float houseX(int c) {
  for (int i = 0; i < 3; i++)
    if (g.s.house[i] == c) return HOUSE_X[i];
  return 400;
}

static void placeFriend(int c) {
  Friend &f = g.fr[c];
  f = Friend{};
  f.x = f.target = houseX(c);
  f.chatWith = -1;
  f.nextRequest = g.sec + random(REQUEST_MIN_SEC, REQUEST_MAX_SEC);
}

static void checkArrival() {
  if (g.s.sleeping || g.dlg.active || (g.mode != MODE_HOME && g.mode != MODE_VILLAGE)) return;
  int level = nextFriendLevel();
  int c = likelyFriend();
  if (!level || g.s.level < level || c < 0 || g.s.care[CHAR_LIKES[c]] < FRIEND_MIN_CARE) return;
  if (g.sec < nextArrival) return;

  g.s.residents |= 1 << c;
  for (int i = 0; i < 3; i++) {
    if (g.s.house[i] == NO_CHAR) {
      g.s.house[i] = c;
      break;
    }
  }
  g.s.friendship[c] = 20;
  placeFriend(c);
  Sound::knock();
  startDialog(ARRIVAL[c], g.mode == MODE_VILLAGE, c);
  if (friendCount() == 4) addLines(EPILOGUE);
  g.dlg.arrived = c;
  nextArrival = g.sec + FRIEND_GAP_SEC;
  save();
}

// ==================== 시간이 흐름 (1초마다) ====================
static void wakeUp() {
  bool putToBed = g.s.sleeping == 2;  // 직접 재워 준 잠만 돌봄으로 침
  g.s.sleeping = 0;
  g.s.day++;
  if (putToBed) careDone(CARE_SLEEP, XP_SLEEP);
  toast(tx(T_WOKE), g.s.day);
  doing(ANIM_HAPPY, 2000);
  Sound::confirm();
  save();
}

static void everySecond() {
  SaveData &s = g.s;
  uint32_t t = ++g.sec;

  if (s.sleeping) {
    if (t % HUNGER_SLEEP_SEC == 0) add(s.hunger, -1);
    if (t % ENERGY_SLEEP_SEC == 0) add(s.energy, +1);
    if (s.energy >= 100) wakeUp();
  } else {
    if (t % HUNGER_SEC == 0) add(s.hunger, -1);
    if (t % (MOOD_SEC / (1 + s.poop)) == 0) add(s.mood, -1);
    if (t % ENERGY_SEC == 0) add(s.energy, -1);
    if (s.energy == 0) {  // 지쳐서 잠듦 (마을이나 놀이 중이면 집으로)
      s.sleeping = 1;
      g.mode = MODE_HOME;
      toast("%s", tx(T_FELL_ASLEEP));
    }
    if (t >= poopAt) {
      if (s.poop < 3) s.poop++;
      poopAt = t + random(POOP_MAX_SEC * 3, POOP_MAX_SEC * 5);
    }
  }

  // 마을 친구 부탁
  for (int c = 0; c < 4; c++) {
    Friend &f = g.fr[c];
    if (isResident(c) && c != s.starter && !f.request && t >= f.nextRequest) {
      f.request = random(1, 4);
      f.inside = false;  // 부탁이 생기면 밖으로 나옴
    }
  }

  // 돌봐 줘야 하면 알림음 (처음 생겼을 때, 그리고 10분마다)
  g.needsCare = !s.sleeping && (s.hunger < 25 || s.mood < 25 || s.poop || s.energy < 20);
  if (g.needsCare && (!neededBefore || t >= nextCall)) {
    Sound::call();
    nextCall = t + CALL_SEC;
  }
  neededBefore = g.needsCare;

  if (t % SAVE_SEC == 0) save();
  checkArrival();
}

static void onShake() {  // 한 걸음
  g.s.steps++;
  if (g.mode == MODE_HOME && !g.s.sleeping && g.now >= g.actUntil) doing(ANIM_WALK, 700);
  if (!g.s.sleeping && g.s.steps % 100 == 0) {
    add(g.s.mood, 2);
    gainXp(XP_WALK_100);
    toast(tx(T_WALK), (unsigned long)g.s.steps);
  }
}

// ==================== 처음 시작 ====================
static void newGame() {
  g.s = SaveData{};
  g.s.version = SAVE_VERSION;
  g.s.starter = NO_CHAR;
  for (uint8_t &h : g.s.house) h = NO_CHAR;
  g.s.level = 1;
  g.s.hunger = 80;
  g.s.mood = 80;
  g.s.energy = 100;
  g.s.day = 1;
  g.mode = MODE_BOX;
  startDialog(PROLOGUE, false, -1);
  save();
}

void gameBegin() {
  g = Game{};
  g.now = lastSecondMs = millis();
  g.petX = g.petTarget = 48;
  g.px = HOME_DOOR_X;
  g.nearFriend = g.knockFriend = -1;
  poopAt = random(POOP_MAX_SEC, POOP_MAX_SEC * 4);

  if (!load()) newGame();
  else if (g.s.starter == NO_CHAR) {
    g.mode = MODE_BOX;
    startDialog(PROLOGUE, false, -1);
  } else {
    g.mode = MODE_HOME;
  }
  for (int c = 0; c < 4; c++)
    if (isResident(c) && c != g.s.starter) placeFriend(c);
}

// ==================== 화면별 조작 ====================
static void openBox(const Input &in) {
  if (!in.clickB && !in.shake) return;
  int c = STARTER_CHAR >= 0 ? STARTER_CHAR : random(4);
  g.s.starter = c;
  g.s.residents = 1 << c;
  g.s.friendship[c] = 50;
  g.mode = MODE_HOME;
  doing(ANIM_HAPPY, 2500);
  Sound::happy();
  startDialog(INTRO[c], false, -1);
  save();
}

static void openStatus() {
  g.mode = MODE_STATUS;
  g.page = 0;
  Sound::click();
}

static void startGame() {
  g.mode = MODE_GAME;
  g.score = 0;
  for (Berry &b : g.berries) b.on = false;
  g.gameEnd = g.now + GAME_SEC * 1000;
  g.px = 64;
  g.tiltZero = lastTilt;
  add(g.s.energy, -8);
  add(g.s.hunger, -4);
  Sound::confirm();
}

static void goToVillage() {
  g.mode = MODE_VILLAGE;
  g.px = HOME_DOOR_X;
  g.tiltZero = lastTilt;
  g.lastPress = g.now;
  Sound::click();
}

static void chooseMenu() {
  SaveData &s = g.s;
  if (s.sleeping && g.menu != 3 && g.menu != 5) return refuse(T_SLEEPING);
  switch (g.menu) {
    case 0:  // 밥
      if (s.hunger >= 95) return refuse(T_FULL);
      g.mode = MODE_FOOD;
      Sound::click();
      break;
    case 1:  // 놀기
      if (s.energy < 15) return refuse(T_TOO_TIRED);
      startGame();
      break;
    case 2:  // 청소
      if (!s.poop) return refuse(T_ALREADY_CLEAN);
      s.poop = 0;
      add(s.mood, 10);
      g.broomUntil = g.now + 1800;
      doing(ANIM_HAPPY, 1800);
      Sound::confirm();
      careDone(CARE_CLEAN, XP_CLEAN);
      break;
    case 3:  // 재우기 / 깨우기
      if (s.sleeping) {
        s.sleeping = 0;
        add(s.mood, -5);
        Sound::confirm();
      } else if (s.energy >= 70) {
        return refuse(T_NOT_SLEEPY);
      } else {
        s.sleeping = 2;
        Sound::cancel();
      }
      save();
      break;
    case 4: goToVillage(); break;
    case 5: openStatus(); break;
  }
}

static void updateHome(const Input &in) {
  // 집 안을 어슬렁어슬렁
  if (!g.s.sleeping && g.now >= g.actUntil) {
    float d = g.petTarget - g.petX;
    if (fabsf(d) >= 1) {
      g.petX += d > 0 ? 0.6f : -0.6f;
      g.petWalked += 0.6f;
    } else if (random(200) == 0) {
      g.petTarget = random(8, 89);
    }
  }
  if (in.clickA) {
    g.menu = (g.menu + 1) % 6;
    Sound::click();
  }
  if (in.clickB) chooseMenu();
  if (in.clickC) openStatus();
}

static void updateFood(const Input &in) {
  if (in.clickA) {
    g.food = (g.food + 1) % 5;
    Sound::click();
  }
  if (in.clickC) {
    g.mode = MODE_HOME;
    Sound::cancel();
  }
  if (!in.clickB) return;
  bool hungry = g.s.hunger < 80;  // 배고플 때 준 밥만 돌봄으로 침
  add(g.s.hunger, FOOD_EFFECT[g.food][0]);
  add(g.s.mood, FOOD_EFFECT[g.food][1]);
  doing(ANIM_EAT, 2400);
  g.mode = MODE_HOME;
  poopAt = min(poopAt, g.sec + random(POOP_MIN_SEC, POOP_MAX_SEC));
  Sound::confirm();
  if (hungry) careDone(CARE_FEED, XP_FEED);
  else save();
}

// 좌우 이동: 버튼이 우선, 버튼을 안 누르면 기울기
static float moveInput(const Input &in, float speed) {
  if (in.a && !in.c) return -speed;
  if (in.c && !in.a) return speed;
  float tilt = in.tilt - g.tiltZero;
  if (fabsf(tilt) < 0.25f) return 0;
  return constrain(tilt, -1.0f, 1.0f) * speed * 1.3f;
}

static void walk(float v, float minX, float maxX) {
  g.px = constrain(g.px + v, minX, maxX);
  g.pWalking = v != 0;
  g.pWalked += fabsf(v);
}

static void updateGame(const Input &in) {
  walk(moveInput(in, 2.4f), 0, 128);

  if (random(22) == 0 && g.now + 1200 < g.gameEnd) {  // 새 딸기
    for (Berry &b : g.berries) {
      if (b.on) continue;
      b = {(float)random(2, 138), -20, 0.8f + random(8) / 10.0f, true, random(5) == 0};
      break;
    }
  }
  for (Berry &b : g.berries) {
    if (!b.on) continue;
    b.y += b.speed;
    bool caught = b.y > 30 && b.y < 62 && fabsf(b.x + 10 - (g.px + 16)) < 14;
    if (caught) {
      g.score += b.honey ? 2 : 1;
      Sound::catchItem();
    }
    if (caught || b.y > 80) b.on = false;
  }

  if (g.now >= g.gameEnd) {
    bool win = g.score >= GAME_WIN;
    add(g.s.mood, win ? 30 : 15);
    toast(tx(win ? T_GAME_WIN : T_GAME_LOSE), g.score);
    doing(ANIM_HAPPY, 2400);
    g.mode = MODE_HOME;
    Sound::happy();
    careDone(CARE_PLAY, win ? XP_PLAY_WIN : XP_PLAY);
  }
}

// ==================== 마을 ====================
static int nearestFriend(float x, float range, int except) {
  int best = -1;
  for (int c = 0; c < 4; c++) {
    if (!isResident(c) || c == g.s.starter || c == except || g.fr[c].inside) continue;
    float d = fabsf(g.fr[c].x - x);
    if (d < range) {
      range = d;
      best = c;
    }
  }
  return best;
}

static void moveFriends() {
  for (int c = 0; c < 4; c++) {
    if (!isResident(c) || c == g.s.starter) continue;
    Friend &f = g.fr[c];
    bool waitingForMe = f.request && g.mode == MODE_VILLAGE && fabsf(f.x - g.px) < 22;
    if (waitingForMe || g.now < f.waitUntil) continue;
    if (f.inside) {  // 집에서 쉬다가 나옴
      f.inside = false;
      f.waitUntil = g.now + random(2000, 5000);
      continue;
    }
    f.chatWith = -1;

    float d = f.target - f.x;
    if (fabsf(d) > 0.7f) {  // 걷는 중
      f.x += d > 0 ? 0.7f : -0.7f;
      f.walked += 0.7f;
      continue;
    }
    if (f.goingHome) {  // 집에 도착하면 들어가서 쉬기 (그사이 부탁이 생겼으면 밖에 남음)
      f.goingHome = false;
      if (!f.request) {
        f.inside = true;
        f.waitUntil = g.now + random(15000, 40000);
        continue;
      }
    }
    // 도착: 옆에 친구가 있으면 수다, 아니면 잠깐 쉬기
    int other = nearestFriend(f.x, 24, c);
    if (other >= 0 && g.fr[other].chatWith < 0 && random(2)) {
      f.chatWith = other;
      g.fr[other].chatWith = c;
      f.waitUntil = g.fr[other].waitUntil = g.now + 6000;
    } else {
      f.waitUntil = g.now + random(2000, 7000);
    }
    // 다음 목적지: 가끔은 집, 절반은 다른 친구 옆, 나머지는 아무 데나
    if (random(5) == 0 && !f.request) {
      f.goingHome = true;
      f.target = houseX(c);
      continue;
    }
    int pal = random(4);
    bool visit = random(2) && isResident(pal) && pal != c && pal != g.s.starter;
    f.target = constrain(visit ? g.fr[pal].x + 16 : random(90, WORLD_W - 30), 90, WORLD_W - 30);
  }
}

static void talk() {
  int c = g.nearFriend;
  if (c < 0 && g.knockFriend >= 0) {  // 친구 집 문 두드리기 → 나와서 인사
    c = g.knockFriend;
    g.fr[c].inside = false;
    g.fr[c].waitUntil = g.now + 5000;
    say(c, tx(T_KNOCK_REPLY));
    add(g.s.friendship[c], 1);
    Sound::knock();
    return;
  }
  if (c < 0) {
    if (fabsf(g.px - HOME_DOOR_X) < 14) {  // 우리 집 앞
      g.mode = MODE_HOME;
      Sound::click();
    }
    return;
  }
  Friend &f = g.fr[c];
  if (f.request) {
    say(c, ASK[c][f.request - 1], THANKS[c][f.request - 1]);
    f.request = 0;
    f.nextRequest = g.sec + random(REQUEST_MIN_SEC, REQUEST_MAX_SEC);
    add(g.s.friendship[c], 15);
    gainXp(XP_REQUEST);
    Sound::happy();
  } else if (f.chatWith >= 0 && PAIR[pairIndex(c, f.chatWith)].count) {
    startDialog(PAIR[pairIndex(c, f.chatWith)], true, c);
    Sound::click();
  } else {
    say(c, TALK[c].items[random(TALK[c].count)]);
    add(g.s.friendship[c], 1);
    Sound::click();
  }
  if (f.chatWith < 0) f.waitUntil = g.now + 5000;  // 말 거는 동안 멈춰 있기
}

static void updateVillage(const Input &in) {
  if (in.a || in.b || in.c) g.lastPress = g.now;
  walk(moveInput(in, WALK_SPEED), 12, WORLD_W - 20);
  g.nearFriend = nearestFriend(g.px, 22, -1);
  g.knockFriend = -1;
  for (int i = 0; i < 3; i++) {
    int c = g.s.house[i];
    if (c < 4 && g.fr[c].inside && fabsf(g.px - HOUSE_X[i]) < 14) g.knockFriend = c;
  }
  if (in.clickB) talk();
  if (g.now - g.lastPress > VILLAGE_IDLE_SEC * 1000) g.mode = MODE_HOME;
}

static void updateStatus(const Input &in) {
  if (in.clickA) {
    g.page = (g.page + 1) % 3;
    Sound::click();
  }
  if (in.clickB || in.clickC) {
    g.mode = MODE_HOME;
    Sound::click();
  }
}

// A+C 를 3초 누르면 "처음부터 할까요?" → B 로 확인. 확인 중이면 true
static bool checkReset(const Input &in) {
  if (g.askReset) {
    if (in.clickB) newGame();
    if (in.clickA || in.clickB || in.clickC || g.now - g.resetHold > 10000) {
      g.askReset = false;
      g.resetHold = 0;
      Sound::cancel();
    }
    return true;
  }
  if (!(in.a && in.c)) {
    g.resetHold = 0;
    return false;
  }
  if (!g.resetHold) g.resetHold = g.now;
  if (g.now - g.resetHold >= 3000) {
    g.askReset = true;
    g.resetHold = g.now;
    Sound::cancel();
  }
  return false;
}

// ==================== 매 프레임 ====================
void gameUpdate(const Input &in) {
  g.now = millis();
  g.frame = (g.now / 420) % 2;
  lastTilt = in.tilt;
  if (checkReset(in)) return;

  bool hatched = g.s.starter != NO_CHAR;
  if (!hatched) lastSecondMs = g.now;
  while (g.now - lastSecondMs >= 1000) {
    lastSecondMs += 1000;
    everySecond();
  }
  if (hatched) {
    if (in.shake) onShake();
    moveFriends();
  }

  if (g.dlg.active) {
    if (in.clickA || in.clickB || in.clickC) nextPage();
    return;
  }
  switch (g.mode) {
    case MODE_BOX: openBox(in); break;
    case MODE_HOME: updateHome(in); break;
    case MODE_FOOD: updateFood(in); break;
    case MODE_GAME: updateGame(in); break;
    case MODE_VILLAGE: updateVillage(in); break;
    case MODE_STATUS: updateStatus(in); break;
  }
}
