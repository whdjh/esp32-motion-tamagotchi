// config.h - 게임 속도와 밸런스. 숫자만 바꾸면 됩니다.
#pragma once

#define STARTER_CHAR      -1    // 상자에서 나올 캐릭터: -1 랜덤, 0~3 고정

// 몇 초마다 1씩 변하는지
#define HUNGER_SEC        120   // 배부름 -1 (깨어 있을 때, 100 → 25 약 2시간 30분)
#define HUNGER_SLEEP_SEC  240   // 배부름 -1 (잘 때)
#define MOOD_SEC          150   // 기분 -1 (똥이 있으면 그만큼 더 빨리)
#define ENERGY_SEC        300   // 기운 -1 (깨어 있을 때, 100 → 30 약 6시간)
#define ENERGY_SLEEP_SEC  25    // 기운 +1 (잘 때, 30 → 100 약 30분)
#define POOP_MIN_SEC      360   // 밥 먹고 6~12분 뒤 똥
#define POOP_MAX_SEC      720
#define CALL_SEC          600   // 돌봐 달라는 알림음 간격
#define SAVE_SEC          60    // 자동 저장 간격

// 경험치
#define XP_FEED       6
#define XP_PLAY       5
#define XP_PLAY_WIN   10
#define XP_CLEAN      8
#define XP_SLEEP      12
#define XP_REQUEST    4         // 마을 친구 부탁 들어주기
#define XP_WALK_100   3         // 100걸음마다
inline int xpToNext(int level) { return 80 + 40 * level; }

// 친구: 2·3·4번째 친구가 오는 레벨. 누가 올지는 좋아하는 돌봄(assets/characters.txt)을 얼마나 했는지로 정해짐
static const int FRIEND_LEVELS[3] = {3, 6, 10};
#define FRIEND_MIN_CARE   3     // 좋아하는 돌봄을 최소 이만큼은 해야 옴
#define FRIEND_GAP_SEC    120   // 친구끼리 최소 2분 간격으로 이사
#define REQUEST_MIN_SEC   1200  // 친구 부탁이 생기는 간격 20~40분
#define REQUEST_MAX_SEC   2400

// 마을 꾸미기가 생기는 레벨
#define FLOWERS_LEVEL     12
#define POND_LEVEL        15
#define SWING_LEVEL       20
#define DAYS_PER_SEASON   7     // 푹 자고 일어나면 하루

// 마을
#define WALK_SPEED        1.6f  // 한 프레임에 걷는 픽셀
#define VILLAGE_IDLE_SEC  90    // 버튼을 안 누르면 집으로

// 딸기 받기
#define GAME_SEC          15
#define GAME_WIN          6
