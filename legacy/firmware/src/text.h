// text.h - 한글 비트맵 글자 그리기 (글자 모양은 빌드 때 lang/*.txt 에서 자동 생성: gen/font.h)
#pragma once
#include <stdint.h>

#define LINE_H 13  // 한 줄 높이

struct Glyph {
  uint16_t code;    // 유니코드
  uint8_t width;
  uint32_t offset;  // FONT_BITS 안의 시작 위치
};

int textWidth(const char *s, int len = -1);
int drawText(int x, int y, const char *s, uint16_t color, int len = -1);  // (x, y) = 왼쪽 위, 그린 폭을 돌려줌
void drawTextCentered(int centerX, int y, const char *s, uint16_t color);

// 단어 단위 줄바꿈: 각 줄의 시작과 길이를 채우고 줄 수를 돌려줌
int wrapText(const char *s, int width, const char **starts, int *lens, int maxLines);
int countLines(const char *s, int width);
