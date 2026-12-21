// scenery.h - 방과 마을 배경 (도형으로 그린 픽셀아트)
#pragma once

#define GROUND_Y 54   // 마을 잔디가 시작하는 높이
#define PATH_Y   64   // 마을 흙길 (캐릭터가 서는 곳)
#define FLOOR_Y  52   // 방 바닥

void drawRoom(bool night);
void drawOutdoor(int cam);   // 하늘·언덕·길 (딸기 받기 배경)
void drawVillage(int cam);   // 하늘·언덕·길 + 집·나무 (cam = 화면 왼쪽 끝의 마을 좌표)
