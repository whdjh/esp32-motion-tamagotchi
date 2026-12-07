// sound.h - MH-FMD 능동 부저(Active Buzzer, Low-Level Trigger) 리듬 효과음 모듈
#pragma once
#include <Arduino.h>

#ifndef BUZZER_PIN
#define BUZZER_PIN 3
#endif

namespace Sound {

inline void init() {
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, HIGH); // 초기 무음
}

inline void pulse(uint16_t onMs, uint16_t offMs = 0) {
  digitalWrite(BUZZER_PIN, LOW);
  delay(onMs);
  digitalWrite(BUZZER_PIN, HIGH);
  if (offMs > 0) delay(offMs);
}

inline void click() {
  pulse(25);
}

inline void confirm() {
  pulse(50, 45);
  pulse(80);
}

inline void cancel() {
  pulse(90);
}

inline void happy() {
  pulse(55, 50);
  pulse(55, 50);
  pulse(120);
}

// 돌봐 달라는 호출음 (다마고치 삐삐삐)
inline void call() {
  pulse(40, 60);
  pulse(40, 60);
  pulse(40);
}

// 친구가 문 두드리는 소리
inline void knock() {
  pulse(20, 110);
  pulse(20, 220);
  pulse(20, 110);
  pulse(20);
}

inline void levelUp() {
  pulse(30, 30);
  pulse(30, 30);
  pulse(30, 30);
  pulse(160);
}

inline void catchItem() {
  pulse(15);
}

} // namespace Sound
