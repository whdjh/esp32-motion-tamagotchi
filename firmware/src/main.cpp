// main.cpp - 보드 연결: 버튼, 모션 센서, 화면. 게임 규칙은 game.cpp, 그리기는 render.cpp
#include <Arduino.h>
#include <Adafruit_ST7735.h>
#include <SPI.h>
#include <Wire.h>
#include "game.h"
#include "render.h"
#include "sound.h"

// 핀 (ESP32-C3 SuperMini, 배선은 hardware/pinout.md)
#define PIN_LED    8
#define PIN_BOOT   9    // 보드의 BOOT 버튼 = B 버튼
#define PIN_SDA    20
#define PIN_SCL    21
#define PIN_SCK    4
#define PIN_MOSI   6
#define PIN_CS     5
#define PIN_DC     7
#define PIN_RST    10
#define PIN_A      0    // 왼쪽 버튼
#define PIN_B      1    // 가운데 버튼
#define PIN_C      2    // 오른쪽 버튼

Adafruit_ST7735 tft(&SPI, PIN_CS, PIN_DC, PIN_RST);
uint8_t mpu = 0;  // 모션 센서 I2C 주소 (0 = 못 찾음)

// ==================== 모션 센서 (MPU-6050) ====================
void findMotionSensor() {
  for (uint8_t addr : {0x68, 0x69}) {
    Wire.beginTransmission(addr);
    Wire.write(0x6B);  // 잠자기 모드 끄기
    Wire.write(0);
    if (Wire.endTransmission() == 0) {
      mpu = addr;
      return;
    }
  }
}

bool readAccel(float &x, float &y, float &z) {  // 단위: g (가만히 두면 크기가 1)
  if (!mpu) return false;
  Wire.beginTransmission(mpu);
  Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0 || Wire.requestFrom((int)mpu, 6) != 6) {
    mpu = 0;
    return false;
  }
  int16_t raw[3];
  for (int16_t &v : raw) v = (Wire.read() << 8) | Wire.read();
  x = raw[0] / 16384.0f;
  y = raw[1] / 16384.0f;
  z = raw[2] / 16384.0f;
  return true;
}

// ==================== 입력 ====================
Input readInput() {
  static bool wasA, wasB, wasC;
  static float tilt;
  static uint32_t lastStep, lastRetry;

  Input in{};
  in.a = digitalRead(PIN_A) == LOW;
  in.b = digitalRead(PIN_B) == LOW || digitalRead(PIN_BOOT) == LOW;
  in.c = digitalRead(PIN_C) == LOW;
  in.clickA = in.a && !wasA;
  in.clickB = in.b && !wasB;
  in.clickC = in.c && !wasC;
  wasA = in.a;
  wasB = in.b;
  wasC = in.c;

  if (!mpu && millis() - lastRetry > 2000) {  // 센서 선이 빠졌다 다시 꽂혀도 이어서 동작
    lastRetry = millis();
    findMotionSensor();
  }
  float x, y, z;
  if (readAccel(x, y, z)) {
    tilt = tilt * 0.7f + (-y / 0.5f) * 0.3f;  // 좌우 기울기 (0.5g = 1), 부드럽게
    in.tilt = tilt;
    float shake = fabsf(sqrtf(x * x + y * y + z * z) - 1);  // 중력(1g)에서 벗어난 만큼
    if (shake > 0.38f && millis() - lastStep > 280) {
      lastStep = millis();
      in.shake = true;
    }
  }
  return in;
}

// ==================== 시작 & 반복 ====================
void setup() {
  Sound::init();
  pinMode(PIN_LED, OUTPUT);
  for (int pin : {PIN_BOOT, PIN_A, PIN_B, PIN_C}) pinMode(pin, INPUT_PULLUP);

  Wire.begin(PIN_SDA, PIN_SCL);
  findMotionSensor();

  SPI.begin(PIN_SCK, -1, PIN_MOSI, PIN_CS);
  tft.initR(INITR_MINI160x80);
  tft.setRotation(3);
  uint8_t madctl = ST77XX_MADCTL_MX | ST77XX_MADCTL_MV | ST7735_MADCTL_BGR;  // 이 IPS 패널은 BGR 순서
  tft.sendCommand(ST77XX_MADCTL, &madctl, 1);

  gameBegin();
  Sound::confirm();
}

void loop() {
  uint32_t start = millis();
  gameUpdate(readInput());
  drawScreen();
  tft.drawRGBBitmap(0, 0, canvas.getBuffer(), SCREEN_W, SCREEN_H);
  digitalWrite(PIN_LED, g.needsCare && g.frame ? LOW : HIGH);  // 돌봐 줘야 하면 LED 깜빡
  uint32_t spent = millis() - start;
  if (spent < 33) delay(33 - spent);  // 1초에 약 30번
}
