#include <Arduino.h>
#include <Wire.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>
#include <math.h>
#include "sound.h"

// Step 5: 전체 하드웨어 통합 검증 (부저 + MPU-6050 + ST7735S LCD + 3버튼 A/B/C)
#define BUZZER_PIN       3
#define ONBOARD_LED_PIN  8
#define ONBOARD_BOOT_BTN 9

// I2C (MPU-6050)
#define I2C_SDA_PIN      20
#define I2C_SCL_PIN      21

// SPI (ST7735S 0.96" 80x160)
#define TFT_SCLK         4
#define TFT_MOSI         6
#define TFT_CS           5
#define TFT_DC           7
#define TFT_RST          10

// 3버튼 (내부 풀업 사용: 안 누르면 HIGH, 누르면 LOW)
#define BTN_A_PIN        0   // 왼쪽 버튼 A   (파란색, a23)
#define BTN_B_PIN        1   // 가운데 버튼 B (흰색,   a24)
#define BTN_C_PIN        2   // 오른쪽 버튼 C (회색,   a25)

Adafruit_ST7735 tft = Adafruit_ST7735(&SPI, TFT_CS, TFT_DC, TFT_RST);
GFXcanvas16 canvas(160, 80);

uint8_t mpuAddr = 0;
uint32_t shakeCount = 0;
unsigned long lastShakeMs = 0;
bool prevA = false, prevB = false, prevC = false, prevBoot = false;
bool invState = false;

bool tryInitMPU() {
  const uint8_t candidates[2] = {0x68, 0x69};
  for (uint8_t addr : candidates) {
    Wire.beginTransmission(addr);
    if (Wire.endTransmission() == 0) {
      Wire.beginTransmission(addr);
      Wire.write(0x6B);
      Wire.write(0x00);
      if (Wire.endTransmission() == 0) {
        mpuAddr = addr;
        return true;
      }
    }
  }
  return false;
}

bool readAccelG(float &ax, float &ay, float &az) {
  if (!mpuAddr) return false;
  Wire.beginTransmission(mpuAddr);
  Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0) { mpuAddr = 0; return false; }
  if (Wire.requestFrom((int)mpuAddr, 6) != 6) { mpuAddr = 0; return false; }
  int16_t rawX = (Wire.read() << 8) | Wire.read();
  int16_t rawY = (Wire.read() << 8) | Wire.read();
  int16_t rawZ = (Wire.read() << 8) | Wire.read();
  ax = rawX / 16384.0f;
  ay = rawY / 16384.0f;
  az = rawZ / 16384.0f;
  return true;
}

void drawBtnBox(int x, const char *label, bool pressed) {
  if (pressed) {
    canvas.fillRoundRect(x, 30, 44, 44, 6, ST77XX_GREEN);
    canvas.setTextColor(ST77XX_BLACK);
  } else {
    canvas.drawRoundRect(x, 30, 44, 44, 6, ST77XX_WHITE);
    canvas.setTextColor(ST77XX_WHITE);
  }
  canvas.setTextSize(3);
  canvas.setCursor(x + 14, 41);
  canvas.print(label);
}

void setup() {
  Sound::init();
  pinMode(ONBOARD_LED_PIN, OUTPUT);
  digitalWrite(ONBOARD_LED_PIN, HIGH);
  pinMode(ONBOARD_BOOT_BTN, INPUT_PULLUP);

  pinMode(BTN_A_PIN, INPUT_PULLUP);
  pinMode(BTN_B_PIN, INPUT_PULLUP);
  pinMode(BTN_C_PIN, INPUT_PULLUP);

  Serial.begin(115200);
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);

  SPI.begin(TFT_SCLK, -1, TFT_MOSI, TFT_CS);
  // 0.96*80x160(RGB)IPS 전용 초기화 (_rowstart=0 으로 대각선 밀림 및 색상 반전 완전 해결!)
  tft.initR(INITR_MINI160x80);
  tft.setRotation(3);
  tft.fillScreen(ST77XX_BLACK);

  tryInitMPU();
  Sound::happy();
}

void loop() {
  unsigned long now = millis();
  if (!mpuAddr) tryInitMPU();

  bool pressA = (digitalRead(BTN_A_PIN) == LOW);
  bool pressB = (digitalRead(BTN_B_PIN) == LOW);
  bool pressC = (digitalRead(BTN_C_PIN) == LOW);

  // 새로 눌린 순간 각각 다른 효과음 재생!
  bool pressBoot = (digitalRead(ONBOARD_BOOT_BTN) == LOW);
  if (pressBoot && !prevBoot) {
    invState = !invState;
    tft.invertDisplay(invState);
    Sound::confirm();
  }
  prevBoot = pressBoot;

  if (pressA && !prevA) { Sound::click();   Serial.println("[BTN] A 눌림!"); }
  if (pressB && !prevB) { Sound::confirm(); Serial.println("[BTN] B 눌림!"); }
  if (pressC && !prevC) { Sound::cancel();  Serial.println("[BTN] C 눌림!"); }
  prevA = pressA; prevB = pressB; prevC = pressC;

  float ax = 0, ay = 0, az = 1.0f;
  if (readAccelG(ax, ay, az)) {
    float mag = sqrtf(ax * ax + ay * ay + az * az);
    if (fabsf(mag - 1.0f) > 0.45f && (now - lastShakeMs >= 250)) {
      lastShakeMs = now;
      shakeCount++;
      Sound::stepChirp();
    }
  }

  canvas.fillScreen(ST77XX_BLACK);

  // 상단 큼직한 상태 표시 (2배 크기 폰트)
  canvas.setTextSize(2);
  canvas.setCursor(8, 6);
  canvas.setTextColor(ST77XX_YELLOW);
  canvas.printf("STEP:%lu", shakeCount);

  // 하단 큼직한 A / B / C 버튼 박스 3개 (누르면 초록색으로 불 들어옴!)
  drawBtnBox(6,   "A", pressA);
  drawBtnBox(58,  "B", pressB);
  drawBtnBox(110, "C", pressC);

  tft.drawRGBBitmap(0, 0, canvas.getBuffer(), 160, 80);
  delay(25);
}
