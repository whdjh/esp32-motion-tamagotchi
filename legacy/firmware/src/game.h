// game.h - 게임 상태와 규칙
#pragma once
#include <stdint.h>
#include "config.h"
#include "content.h"

enum Care : uint8_t { CARE_FEED, CARE_PLAY, CARE_CLEAN, CARE_SLEEP };
enum Mode : uint8_t { MODE_BOX, MODE_HOME, MODE_FOOD, MODE_GAME, MODE_VILLAGE, MODE_STATUS };
enum Anim : uint8_t { ANIM_IDLE, ANIM_WALK, ANIM_EAT, ANIM_HAPPY, ANIM_DIRTY, ANIM_SLEEP };

#define NO_CHAR       0xFF
#define WORLD_W       640   // 마을 전체 폭
#define HOME_DOOR_X   44    // 우리 집 문 위치
#define DIALOG_WIDTH  150   // 대화창 한 줄 폭
extern const int HOUSE_X[3];  // 친구 집 3채 위치

struct Input {
  bool a, b, c;                 // 버튼을 누르고 있는지
  bool clickA, clickB, clickC;  // 방금 눌렀는지
  bool shake;                   // 흔들림 (한 걸음)
  float tilt;                   // 좌우 기울기 (0.5g 기울이면 1)
};

// 전원을 꺼도 남는 기록. 구조를 바꾸면 SAVE_VERSION 을 올리세요 (옛 기록은 새로 시작)
#define SAVE_VERSION 2
struct SaveData {
  uint8_t version;
  uint8_t starter;          // 상자에서 나온 캐릭터 (NO_CHAR = 아직 안 열음)
  uint8_t residents;        // 마을에 사는 캐릭터 (비트)
  uint8_t house[3];         // 친구 집 3채의 주인
  uint8_t level;
  uint8_t sleeping;         // 0 깨어 있음, 1 지쳐서 잠, 2 재워 줌
  uint16_t xp;
  uint8_t hunger, mood, energy, poop;
  uint16_t care[4];         // 돌봄 횟수 (밥, 놀이, 청소, 잠)
  uint32_t steps;
  uint16_t day;
  uint8_t friendship[4];
};

// 마을 친구 (저장 안 함)
struct Friend {
  float x, target, walked;
  uint32_t waitUntil;       // 이때까지 멈춰 있음 (ms)
  int8_t chatWith;          // 수다 상대 (-1 없음)
  uint8_t request;          // 0 없음, 1 배고파, 2 놀아 줘, 3 얘기하자
  uint32_t nextRequest;     // 다음 부탁 시각 (초)
  bool inside;              // 자기 집 안에서 쉬는 중
  bool goingHome;           // 집으로 가는 중
};

struct Dialog {
  Line pages[10];
  uint8_t count, page, part;  // part: 긴 문장을 두 줄씩 나눴을 때 몇 번째 묶음인지
  bool active, inVillage;
  int8_t guest;               // 방 장면에서 오른쪽에 같이 서 있을 캐릭터
  int8_t arrived;             // 다 읽으면 "집이 생겼어요" 알림을 띄울 친구
};

struct Berry { float x, y, speed; bool on, honey; };  // 꿀은 2점

struct Game {
  SaveData s;
  Mode mode;
  Dialog dlg;
  uint32_t now, sec;          // 지금 시각 (ms), 켜진 뒤 지난 초
  uint8_t frame;              // 0/1 번갈아 (그림 두 장 애니메이션)

  // 집
  uint8_t menu, food;
  float petX, petTarget, petWalked;
  Anim act;                   // 잠깐 하는 동작 (먹기, 기쁨, 걷기)
  uint32_t actUntil, broomUntil;

  // 마을과 딸기 받기에서 내 캐릭터
  float px, pWalked;
  bool pWalking;
  float tiltZero;             // 들어올 때 들고 있던 기울기 = 가운데
  Friend fr[4];
  int8_t nearFriend;          // 말 걸 수 있는 친구
  int8_t knockFriend;         // 문을 두드릴 수 있는 집의 주인 (집 안에 있을 때)
  uint32_t lastPress;

  // 딸기 받기
  Berry berries[6];
  uint8_t score;
  uint32_t gameEnd;

  uint8_t page;               // 상태창 쪽
  char toast[48];             // 잠깐 뜨는 알림
  uint32_t toastUntil;
  bool needsCare;
  uint32_t resetHold;         // A+C 누르기 시작한 시각
  bool askReset;
};

extern Game g;

void gameBegin();
void gameUpdate(const Input &in);

Anim petAnim();
bool isResident(int c);
bool hasRequests();      // 마을 친구 중 부탁이 있는지
int friendCount();
int nextFriendLevel();    // 다음 친구가 오는 레벨 (다 모였으면 0)
int likelyFriend();       // 지금이라면 누가 올지
uint8_t season();
