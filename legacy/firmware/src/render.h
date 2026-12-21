// render.h - 게임 상태를 160x80 화면으로 그리기
#pragma once
#include <Adafruit_GFX.h>

#define SCREEN_W 160
#define SCREEN_H 80

constexpr uint16_t rgb(uint8_t r, uint8_t g, uint8_t b) { return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3); }

extern GFXcanvas16 canvas;  // 한 프레임을 여기 그린 뒤 화면으로 한 번에 보냄
void drawScreen();
