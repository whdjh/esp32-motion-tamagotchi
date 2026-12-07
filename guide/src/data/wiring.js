// 400-hole breadboard coordinate system (1 scene unit = 1 mm)
export const PITCH = 2.54;
export const BB_HEIGHT = 9.7;

const ROW_Z = {
  'top-': -8.5 * PITCH,
  'top+': -7.5 * PITCH,
  a: -5.5 * PITCH,
  b: -4.5 * PITCH,
  c: -3.5 * PITCH,
  d: -2.5 * PITCH,
  e: -1.5 * PITCH,
  f: 1.5 * PITCH,
  g: 2.5 * PITCH,
  h: 3.5 * PITCH,
  i: 4.5 * PITCH,
  j: 5.5 * PITCH,
  'bot+': 7.5 * PITCH,
  'bot-': 8.5 * PITCH,
};

// Off-board buzzer header pin coordinates (mm)
const BUZZER_PINS = {
  'buz:VCC': [29.0, BB_HEIGHT + 3.0, -34.5],
  'buz:GND': [26.46, BB_HEIGHT + 3.0, -34.5],
  'buz:IO': [23.92, BB_HEIGHT + 3.0, -34.5],
};

export function colX(col) {
  return (col - 15.5) * PITCH;
}

export function rowZ(row) {
  return ROW_Z[row];
}

// Parse hole string like 'a28', 'g23', 'top+:21', 'bot-:6', 'buz:IO'
export function holePos(id) {
  if (BUZZER_PINS[id]) return [...BUZZER_PINS[id]];

  if (id.includes(':')) {
    const [rail, colStr] = id.split(':');
    return [colX(Number(colStr)), BB_HEIGHT, ROW_Z[rail]];
  }
  const row = id[0];
  const col = Number(id.slice(1));
  return [colX(col), BB_HEIGHT, ROW_Z[row]];
}

export const WIRE_COLORS = {
  red: { hex: 0xe53935, label: '빨간색' },
  orange: { hex: 0xfb8c00, label: '주황색' },
  black: { hex: 0x262a30, label: '검은색' },
  brown: { hex: 0x795548, label: '갈색' },
  yellow: { hex: 0xfdd835, label: '노란색' },
  green: { hex: 0x43a047, label: '초록색' },
  blue: { hex: 0x1e88e5, label: '파란색' },
  purple: { hex: 0x8e24aa, label: '보라색' },
  white: { hex: 0xf1f5f9, label: '흰색' },
};

// Default CAD model transforms (editable live in Calibration Mode)
export const MODEL_TRANSFORMS = {
  breadboard: { pos: [0, 0, 0], rot: [-Math.PI / 2, 0, 0], scale: 1 },
  esp32: { pos: [colX(26.5) + 1.4, BB_HEIGHT + 2.5, rowZ('c') + 2.54], rot: [0, Math.PI, 0], scale: 1 },
  mpu6050: { pos: [colX(17.5), BB_HEIGHT + 3.0, rowZ('a') - 6.5], rot: [0, Math.PI / 2, 0], scale: 1 },
  lcd: { pos: [colX(4.5), BB_HEIGHT + 3.0, rowZ('a') - 12.0], rot: [0, 0, 0], scale: 1 },
  buzzer: { pos: [26.46, BB_HEIGHT + 1.6, -42.0], rot: [-Math.PI / 2, 0, 0], scale: 1 },
  btnC: { pos: [colX(3.5), BB_HEIGHT + 0.5, (rowZ('h') + rowZ('j')) / 2], rot: [0, 0, 0], scale: 1 },
  btnB: { pos: [colX(10.5), BB_HEIGHT + 0.5, (rowZ('h') + rowZ('j')) / 2], rot: [0, 0, 0], scale: 1 },
  btnA: { pos: [colX(17.5), BB_HEIGHT + 0.5, (rowZ('h') + rowZ('j')) / 2], rot: [0, 0, 0], scale: 1 },
};

// All 24 verified wires from hardware/pinout.md
export const WIRES = [
  // 1. 공통 전원 레일 및 양쪽 접지 다리 (1~3)
  { id: 1, group: '1. 공통 전원 레일', type: '수-수', color: 'red', from: 'a28', to: 'top+:28', fromLabel: 'a28 (보드 3.3V)', toLabel: '화면 쪽 + 빨간줄', arc: 12, tip: '모든 부품의 3.3V 공통 전원 레일을 만듭니다.' },
  { id: 2, group: '1. 공통 전원 레일', type: '수-수', color: 'black', from: 'a29', to: 'top-:29', fromLabel: 'a29 (보드 GND)', toLabel: '화면 쪽 - 파란줄', arc: 15, tip: '화면·센서·부저가 공유하는 접지(GND) 레일입니다.' },
  { id: 3, group: '1. 공통 전원 레일', type: '수-수', color: 'white', from: 'top-:25', to: 'bot-:25', fromLabel: '화면 쪽 - 파란줄', toLabel: '버튼 쪽 - 파란줄', arc: 24, tip: '양쪽 파란줄 접지 연결 필수! 이걸 안 꽂으면 버튼이 동작하지 않습니다.' },

  // 2. 능동 부저 MH-FMD (4~6)
  { id: 4, group: '2. 능동 부저 (MH-FMD)', type: '암-수', color: 'red', from: 'buz:VCC', to: 'top+:23', fromLabel: '부저 VCC', toLabel: '화면 쪽 + 빨간줄', arc: 14, tip: '부저 전원(+)을 3.3V 빨간줄에 연결합니다.' },
  { id: 5, group: '2. 능동 부저 (MH-FMD)', type: '암-수', color: 'black', from: 'buz:GND', to: 'top-:23', fromLabel: '부저 GND', toLabel: '화면 쪽 - 파란줄', arc: 12, tip: '부저 접지(-)를 파란줄에 연결합니다.' },
  { id: 6, group: '2. 능동 부저 (MH-FMD)', type: '암-수', color: 'purple', from: 'buz:IO', to: 'a26', fromLabel: '부저 I/O', toLabel: 'a26 (GPIO 3)', arc: 18, tip: 'LOW 신호에서 소리가 나는 능동 부저 신호선입니다.' },

  // 3. MPU-6050 모션 센서 (7~10)
  { id: 7, group: '3. MPU-6050 센서', type: '수-수', color: 'red', from: 'b21', to: 'top+:21', fromLabel: 'b21 (VCC)', toLabel: '화면 쪽 + 빨간줄', arc: 11, tip: '반드시 3.3V에 연결하세요.' },
  { id: 8, group: '3. MPU-6050 센서', type: '수-수', color: 'black', from: 'b20', to: 'top-:20', fromLabel: 'b20 (GND)', toLabel: '화면 쪽 - 파란줄', arc: 13, tip: 'MPU-6050 접지선입니다.' },
  { id: 9, group: '3. MPU-6050 센서', type: '수-수', color: 'yellow', from: 'b19', to: 'g23', fromLabel: 'b19 (SCL)', toLabel: 'g23 (GPIO 21)', arc: 19, tip: 'I2C 클럭(SCL) — 클럭 선은 노란색으로 통일합니다.' },
  { id: 10, group: '3. MPU-6050 센서', type: '수-수', color: 'green', from: 'b18', to: 'g24', fromLabel: 'b18 (SDA)', toLabel: 'g24 (GPIO 20)', arc: 22, tip: 'I2C 데이터(SDA) — 데이터 선은 초록색으로 통일합니다.' },

  // 4. 0.96" ST7735S LCD (11~18)
  { id: 11, group: '4. ST7735S LCD', type: '수-수', color: 'black', from: 'b1', to: 'top-:2', fromLabel: 'b1 (GND)', toLabel: '화면 쪽 - 파란줄', arc: 11, tip: 'LCD 접지(GND) 연결입니다.' },
  { id: 12, group: '4. ST7735S LCD', type: '수-수', color: 'red', from: 'b2', to: 'top+:2', fromLabel: 'b2 (VCC)', toLabel: '화면 쪽 + 빨간줄', arc: 13, tip: 'LCD 3.3V 전원 연결입니다.' },
  { id: 13, group: '4. ST7735S LCD', type: '수-수', color: 'yellow', from: 'b3', to: 'a27', fromLabel: 'b3 (SCL)', toLabel: 'a27 (GPIO 4)', arc: 26, tip: 'SPI 클럭(SCK). 모듈에 SCL로 적혀 있어도 SPI 클럭입니다.' },
  { id: 14, group: '4. ST7735S LCD', type: '수-수', color: 'green', from: 'b4', to: 'g29', fromLabel: 'b4 (SDA)', toLabel: 'g29 (GPIO 6)', arc: 30, tip: 'SPI 데이터(MOSI). 모듈에 SDA로 적혀 있어도 정상입니다.' },
  { id: 15, group: '4. ST7735S LCD', type: '수-수', color: 'blue', from: 'b5', to: 'g25', fromLabel: 'b5 (RES)', toLabel: 'g25 (GPIO 10)', arc: 24, tip: 'LCD 리셋(RES) 신호선입니다.' },
  { id: 16, group: '4. ST7735S LCD', type: '수-수', color: 'purple', from: 'b6', to: 'g28', fromLabel: 'b6 (DC)', toLabel: 'g28 (GPIO 7)', arc: 27, tip: '데이터/명령 전환(DC) 신호선입니다.' },
  { id: 17, group: '4. ST7735S LCD', type: '수-수', color: 'white', from: 'b7', to: 'g30', fromLabel: 'b7 (CS)', toLabel: 'g30 (GPIO 5)', arc: 33, tip: '칩 선택(CS) 신호선입니다.' },
  { id: 18, group: '4. ST7735S LCD', type: '수-수', color: 'orange', from: 'b8', to: 'top+:8', fromLabel: 'b8 (BLK)', toLabel: '화면 쪽 + 빨간줄', arc: 11, tip: '백라이트(BLK)를 3.3V에 연결해 화면을 켭니다.' },

  // 5. 택트 스위치 3개 (19~24)
  { id: 19, group: '5. 택트 스위치 3개', type: '수-수', color: 'orange', from: 'f1', to: 'a25', fromLabel: 'f1 (C 버튼 j1)', toLabel: 'a25 (GPIO 2)', arc: 25, tip: 'C 버튼(오른쪽) 신호선입니다.' },
  { id: 20, group: '5. 택트 스위치 3개', type: '수-수', color: 'brown', from: 'f6', to: 'bot-:6', fromLabel: 'f6 (C 버튼 h6)', toLabel: '버튼 쪽 - 파란줄', arc: 11, tip: 'C 버튼 접지선(갈색)입니다.' },
  { id: 21, group: '5. 택트 스위치 3개', type: '수-수', color: 'white', from: 'f8', to: 'a24', fromLabel: 'f8 (B 버튼 j8)', toLabel: 'a24 (GPIO 1)', arc: 21, tip: 'B 버튼(가운데·확인) 신호선입니다.' },
  { id: 22, group: '5. 택트 스위치 3개', type: '수-수', color: 'brown', from: 'f13', to: 'bot-:13', fromLabel: 'f13 (B 버튼 h13)', toLabel: '버튼 쪽 - 파란줄', arc: 11, tip: 'B 버튼 접지선(갈색)입니다.' },
  { id: 23, group: '5. 택트 스위치 3개', type: '수-수', color: 'blue', from: 'f15', to: 'a23', fromLabel: 'f15 (A 버튼 j15)', toLabel: 'a23 (GPIO 0)', arc: 17, tip: 'A 버튼(왼쪽) 신호선입니다.' },
  { id: 24, group: '5. 택트 스위치 3개', type: '수-수', color: 'brown', from: 'f20', to: 'bot-:20', fromLabel: 'f20 (A 버튼 h20)', toLabel: '버튼 쪽 - 파란줄', arc: 11, tip: 'A 버튼 접지선(갈색)입니다. 이제 모든 배선이 끝났습니다!' },
];

// Full ordered curriculum: 6 placement steps + 24 wiring steps = 30 steps
export const STEPS = [
  {
    kind: 'part',
    partId: 'breadboard',
    group: '0. 부품 배치',
    title: '400홀 미니 브레드보드 준비',
    desc: '1번 열이 왼쪽, 30번 열이 오른쪽으로 오도록 가로로 놓습니다.',
    tip: '위쪽 전원 레일은 화면·센서용(+/-), 아래쪽 파란줄은 버튼 접지용으로 사용합니다.',
    cam: { pos: [0, 82, 72], target: [0, 8, 0] },
  },
  {
    kind: 'part',
    partId: 'esp32',
    group: '0. 부품 배치',
    title: 'ESP32-C3 SuperMini 장착 (23~30번 열)',
    desc: 'b23~b30(위)와 f23~f30(아래) 줄에 꽂습니다. USB-C 포트가 30번 열 바깥(오른쪽)을 향하게 놓으세요.',
    tip: '위쪽 b30부터 5V · GND · 3.3V · GPIO4 · 3 · 2 · 1 · 0 순서입니다.',
    cam: { pos: [34, 52, 48], target: [colX(26.5), 12, 0] },
  },
  {
    kind: 'part',
    partId: 'mpu6050',
    group: '0. 부품 배치',
    title: 'MPU-6050 모션 센서 장착 (a21~a14)',
    desc: 'a21~a14 구멍에 일자 핀을 꽂고, 파란 기판이 바깥쪽(위쪽)을 향하게 장착합니다.',
    tip: '왼쪽부터 a21=VCC, a20=GND, a19=SCL, a18=SDA 입니다. 점퍼선은 바로 아래 b줄에 꽂습니다.',
    cam: { pos: [10, 50, 38], target: [colX(17.5), 12, -16] },
  },
  {
    kind: 'part',
    partId: 'lcd',
    group: '0. 부품 배치',
    title: '0.96" ST7735S IPS LCD 장착 (a1~a8)',
    desc: 'a1~a8 구멍에 8핀을 꽂습니다. 화면 기판이 바깥쪽(위쪽)으로 향합니다.',
    tip: 'a1=GND, a2=VCC, a3=SCL, a4=SDA, a5=RES, a6=DC, a7=CS, a8=BLK 순서입니다.',
    cam: { pos: [-26, 52, 42], target: [colX(4.5), 12, -18] },
  },
  {
    kind: 'part',
    partId: 'buttons',
    group: '0. 부품 배치',
    title: '12×12mm 택트 스위치 3개 장착 (h·j 줄)',
    desc: 'C(1~6), B(8~13), A(15~20)번 열의 h·j 줄에 나란히 꽂습니다.',
    tip: '중요! 반드시 대각선 2다리(j1-h6, j8-h13, j15-h20)만 구멍에 꽂고, 나머지 2다리는 바깥으로 접어 상시 합선을 방지하세요.',
    cam: { pos: [-12, 48, 56], target: [colX(10.5), 12, 12] },
  },
  {
    kind: 'part',
    partId: 'buzzer',
    group: '0. 부품 배치',
    title: 'MH-FMD 능동 부저 배치',
    desc: '브레드보드 오른쪽 위 바깥에 놓고 암-수(M-F) 점퍼선 3가닥으로 연결합니다.',
    tip: '3핀(VCC / GND / I/O) Low-Level Trigger 모듈입니다.',
    cam: { pos: [34, 52, 18], target: [26, 12, -36] },
  },
  ...WIRES.map((w) => {
    const p1 = holePos(w.from);
    const p2 = holePos(w.to);
    const mx = (p1[0] + p2[0]) / 2;
    const mz = (p1[2] + p2[2]) / 2;
    const dist = Math.hypot(p2[0] - p1[0], p2[2] - p1[2]);
    return {
      kind: 'wire',
      wire: w,
      group: w.group,
      title: `배선 #${w.id} — ${WIRE_COLORS[w.color].label} (${w.type})`,
      desc: `${w.fromLabel}  →  ${w.toLabel}`,
      tip: w.tip,
      cam: {
        pos: [mx * 0.75, Math.max(46, dist * 0.72 + 24), mz + Math.max(42, dist * 0.65 + 22)],
        target: [mx, 12, mz],
      },
    };
  }),
];
