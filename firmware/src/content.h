// content.h - 글과 캐릭터 설정 (내용은 lang/*.txt, assets/characters.txt 에서 빌드 때 자동 생성)
#pragma once
#include <stdint.h>
#include "gen/content_ids.h"

#define NARRATOR -1

struct Line { int8_t who; const char *text; };            // who: NARRATOR 또는 캐릭터 0~3
struct Script { const Line *lines; uint8_t count; };
struct TextList { const char *const *items; uint8_t count; };

extern const char *const CHAR_NAME[4];
extern const uint8_t CHAR_LIKES[4];      // 좋아하는 돌봄 (Care)
extern const uint16_t CHAR_COLOR[4];     // 이름표·지붕 색
extern const char *const FOOD_NAME[5];
extern const char *const MENU_LABEL[6];
extern const char *const SEASON_NAME[4];
extern const char *const CARE_NAME[4];
extern const char *const CARE_HINT[4];
extern const char *const CARE_WANT[4];

extern const Script PROLOGUE, EPILOGUE;
extern const Script INTRO[4], ARRIVAL[4];
extern const TextList TALK[4];
extern const char *const ASK[4][3];      // 배고파 / 놀아 줘 / 얘기하자
extern const char *const THANKS[4][3];
extern const Script PAIR[6];             // (0,1) (0,2) (0,3) (1,2) (1,3) (2,3)
extern const char *const UI_TEXT[T_COUNT];

inline const char *tx(UiText t) { return UI_TEXT[t]; }

inline int pairIndex(int a, int b) {
  if (a > b) { int t = a; a = b; b = t; }
  return a == 0 ? b - 1 : (a == 1 ? b + 1 : 5);
}
