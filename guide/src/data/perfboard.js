// 5x7 cm (50 x 70 mm) blue double-sided FR-4 perfboard — Korilakkuma V3 Layout!
// Matches the Korilakkuma case (Pure Face + Red Chest Button B + Tummy LCD + Pink Foot Buttons A & C):
//   Front (+Y):
//     - Chest  (rows 6..7):   B Button (12x12mm, Korilakkuma's red 4-hole chest button!)
//     - Tummy  (row 19 pins): 0.96" Landscape IPS LCD (centered in the white tummy)
//     - Feet   (rows 22..23): A (left 6x6) & C (right 6x6) pink paw buttons
//   Back (-Y):
//     - Top    (rows 1..5):   MH-FMD Buzzer (horizontal 32x13mm, inside Korilakkuma's head)
//     - Mid-L  (rows 10..15): GY-521 MPU-6050 (8 pins at cols 2..9, row 10)
//     - Mid-R  (rows 10..16): ESP32-C3 SuperMini (cols 10..17, rows 10 & 16, USB-C facing +X)
//     - Bot-C  (rows 18..24): TP4056 USB-C (vertical, USB-C pointing down between the feet)
//     - Right  (row 20):      Slide power switch (lever facing +X right side)
//     - Last:                 3.7V LiPo 503035 battery (mounted last!)

export const PITCH = 2.54;
export const PERF_W = 50;
export const PERF_D = 70;
export const PERF_T = 1.6;
export const PERF_Y = 24;
export const PERF_TOP = PERF_Y + PERF_T;

export function pColX(col) {
  return (col - 9.5) * PITCH;
}

export function pRowZ(row) {
  return (row - 12.5) * PITCH;
}

// Named solder pad / pin coordinates [x, y, z] on the back (-Y) side
const NAMED_PINS = {
  // TP4056 USB-C (vertical at bottom center X=0, Z=+22, USB-C at +Z, 4 gold pads on -Y face at Z=+10.5)
  'tp:OUT+': [-6.8, PERF_Y - 3.6, 10.5],
  'tp:B+': [-3.5, PERF_Y - 3.6, 10.5],
  'tp:B-': [3.5, PERF_Y - 3.6, 10.5],
  'tp:OUT-': [6.8, PERF_Y - 3.6, 10.5],

  // Slide power switch (right edge, col 17, rows 19..21, 3 gold pins pointing -X inward)
  'sw:IN': [pColX(17) - 3.2, PERF_Y - 1.6, pRowZ(19)],
  'sw:OUT': [pColX(17) - 3.2, PERF_Y - 1.6, pRowZ(20)],

  // MH-FMD buzzer (horizontal at back top, Z=-24, 3 pins on right side X=+11.5)
  'pbuz:VCC': [11.5, PERF_Y - 6.0, -26.54],
  'pbuz:GND': [11.5, PERF_Y - 6.0, -24.0],
  'pbuz:IO': [11.5, PERF_Y - 6.0, -21.46],

  // LiPo 503035 battery leads (mounted last behind the board)
  'bat:+': [-3.5, PERF_Y - 13.5, 13.0],
  'bat:-': [3.5, PERF_Y - 13.5, 13.0],
};

export function perfHolePos(id) {
  if (NAMED_PINS[id]) return [...NAMED_PINS[id]];
  if (id.startsWith('P')) {
    const [cStr, rStr] = id.slice(1).split('-');
    return [pColX(Number(cStr)), PERF_Y, pRowZ(Number(rStr))];
  }
  return [0, PERF_Y, 0];
}

export function perfHoleLabel(id, note = '') {
  const map = {
    'tp:B+': { main: 'TP4056 B+', sub: note || '충전 모듈 배터리(+)', short: 'B+' },
    'tp:B-': { main: 'TP4056 B−', sub: note || '충전 모듈 배터리(−)', short: 'B−' },
    'tp:OUT+': { main: 'TP4056 OUT+', sub: note || '충전 모듈 출력(+)', short: 'OUT+' },
    'tp:OUT-': { main: 'TP4056 OUT−', sub: note || '충전 모듈 출력(−)', short: 'OUT−' },
    'bat:+': { main: '배터리 빨간선 (+)', sub: note || '3.7V LiPo (+)', short: '배터리+' },
    'bat:-': { main: '배터리 검은선 (−)', sub: note || '3.7V LiPo (−)', short: '배터리−' },
    'pbuz:VCC': { main: '부저 VCC', sub: note || '3.3V 전원', short: '부저+' },
    'pbuz:GND': { main: '부저 GND', sub: note || '접지', short: '부저−' },
    'pbuz:IO': { main: '부저 I/O', sub: note || '신호선', short: '부저IO' },
    'sw:IN': { main: '스위치 위쪽 핀', sub: note || '전원 입력', short: 'SW입력' },
    'sw:OUT': { main: '스위치 가운데 핀', sub: note || '전원 출력', short: 'SW출력' },
  };
  if (map[id]) return map[id];
  if (id.startsWith('P')) {
    const [c, r] = id.slice(1).split('-');
    return { main: `${c}열 ${r}행`, sub: note || '만능기판 뒷면 납땜', short: `(${c},${r})` };
  }
  return { main: id, sub: note, short: id };
}

// Pin map (all verified against hardware/pinout.md & firmware/src/main.cpp):
// ESP32-C3 (back Mid-Right, cols 10..17, rows 10 & 16, rotated 180° around X, USB-C facing +X):
//   row 10: P10-10=GPIO21, P11-10=GPIO20, P12-10=GPIO10, P13-10=GPIO9, P14-10=GPIO8, P15-10=GPIO7, P16-10=GPIO6, P17-10=GPIO5
//   row 16: P10-16=GPIO0,  P11-16=GPIO1,  P12-16=GPIO2,  P13-16=GPIO3, P14-16=GPIO4, P15-16=3.3V,  P16-16=GND,   P17-16=5V
// MPU-6050 (back Mid-Left, cols 2..9, row 10):
//   P9-10=VCC, P8-10=GND, P7-10=SCL, P6-10=SDA
// LCD (front Tummy, 8 pins horizontally at cols 6..13, row 19):
//   P6-19=GND, P7-19=VCC, P8-19=SCL, P9-19=SDA, P10-19=RES, P11-19=DC, P12-19=CS, P13-19=BLK
// Buttons (front):
//   Btn B (12x12, chest red button, rows 6..7): P7-7 (signal -> GPIO1), P12-6 (GND)
//   Btn A (6x6, left foot, rows 22..23):        P3-22 (signal -> GPIO0), P5-23 (GND)
//   Btn C (6x6, right foot, rows 22..23):       P14-22 (signal -> GPIO2), P16-23 (GND)

const Y1 = PERF_Y - 1.0;
const Y2 = PERF_Y - 1.5;

export const PERF_WIRES = [
  // 1. 전원 스위치 & 충전 회로 (1~3)
  { id: 1, group: '1. 전원 스위치 & 충전 회로', type: '전선 (양 끝 납땜)', color: 'red', from: 'tp:OUT+', to: 'sw:IN', fromNote: '충전 모듈 출력(+)', toNote: '스위치 입력 핀', via: [[-6.8, PERF_Y - 6.2, 10.5], [11.5, PERF_Y - 6.2, 10.8], [11.5, Y2, 16.5]], title: 'TP4056 OUT+와 전원 스위치를 납땜해요', tip: '전선 양 끝 피복을 2~3mm 벗겨서 TP4056 OUT+ 패드와 스위치 입력 핀에 납땜해요.' },
  { id: 2, group: '1. 전원 스위치 & 충전 회로', type: '전선 (양 끝 납땜)', color: 'red', from: 'sw:OUT', to: 'P17-16', fromNote: '스위치 출력 핀', toNote: 'ESP32 5V 핀', via: [[19.05, Y1, 14.5]], title: '스위치 출력과 ESP32 5V 핀을 납땜해요', tip: '바로 위 ESP32 5V(17열 16행)로 짧게 연결돼요. PC 연결할 땐 스위치를 OFF로 두세요!', warn: true },
  { id: 3, group: '1. 전원 스위치 & 충전 회로', type: '전선 (양 끝 납땜)', color: 'black', from: 'tp:OUT-', to: 'P16-16', fromNote: '충전 모듈 출력(−)', toNote: 'ESP32 GND 핀', via: [[6.8, PERF_Y - 5.2, 10.5], [10.5, PERF_Y - 5.2, 11.2], [16.51, Y2, 11.2]], title: 'TP4056 OUT−와 ESP32 GND를 납땜해요', tip: '바로 오른쪽 위 ESP32 GND(16열 16행)에 연결해요.' },

  // 2. MPU-6050 센서 (4~7) — ESP32와 같은 10행 바로 왼쪽!
  { id: 4, group: '2. MPU-6050 센서', type: '전선 (양 끝 납땜)', color: 'yellow', from: 'P7-10', to: 'P10-10', fromNote: '센서 SCL', toNote: 'GPIO 21', via: [[-2.5, Y1, -8.2]], title: '센서 SCL을 GPIO 21에 납땜해요', tip: '같은 10행에 바로 나란히 있어서 3칸만 건너뛰면 돼요!' },
  { id: 5, group: '2. MPU-6050 센서', type: '전선 (양 끝 납땜)', color: 'green', from: 'P6-10', to: 'P11-10', fromNote: '센서 SDA', toNote: 'GPIO 20', via: [[-2.5, Y2, -9.2]], title: '센서 SDA를 GPIO 20에 납땜해요', tip: 'SCL 바로 옆 핀(6열 10행 → 11열 10행)으로 이어줘요.' },
  { id: 6, group: '2. MPU-6050 센서', type: '전선 (양 끝 납땜)', color: 'red', from: 'P9-10', to: 'P15-16', fromNote: '센서 VCC', toNote: 'ESP32 3.3V', via: [[0.5, Y1, -6.35], [0.5, Y1, 8.89]], title: '센서 VCC를 3.3V에 납땜해요', tip: '반드시 5V가 아닌 3.3V(15열 16행)에 연결해 주세요.', warn: true },
  { id: 7, group: '2. MPU-6050 센서', type: '전선 (양 끝 납땜)', color: 'black', from: 'P8-10', to: 'P16-16', fromNote: '센서 GND', toNote: 'ESP32 GND', via: [[-0.6, Y2, -6.35], [-0.6, Y2, 10.2], [16.51, Y2, 10.2]], title: '센서 GND를 접지에 납땜해요', tip: '센서와 ESP32 사이 빈 틈으로 내려가 GND에 연결해요.' },

  // 3. 0.96" ST7735S LCD (8~15) — 배 중앙, 19행에서 바로 위 ESP32(16행)로 초단거리!
  { id: 8, group: '3. ST7735S LCD', type: '전선 (양 끝 납땜)', color: 'black', from: 'P6-19', to: 'P16-16', fromNote: 'LCD GND', toNote: 'ESP32 GND', via: [[-8.89, Y1, 13.0], [16.51, Y1, 13.0]], title: 'LCD GND를 접지에 납땜해요', tip: 'LCD 맨 왼쪽 핀(6열 19행)을 ESP32 GND에 연결해요.' },
  { id: 9, group: '3. ST7735S LCD', type: '전선 (양 끝 납땜)', color: 'red', from: 'P7-19', to: 'P15-16', fromNote: 'LCD VCC', toNote: 'ESP32 3.3V', via: [[-6.35, Y2, 12.0], [13.97, Y2, 12.0]], title: 'LCD VCC를 3.3V에 납땜해요', tip: 'LCD 전원은 반드시 3.3V(15열 16행)에 연결해요.' },
  { id: 10, group: '3. ST7735S LCD', type: '전선 (양 끝 납땜)', color: 'orange', from: 'P13-19', to: 'P15-16', fromNote: 'LCD BLK', toNote: 'ESP32 3.3V', via: [[11.5, Y1, 12.5]], title: 'LCD 백라이트(BLK)를 3.3V에 이어요', tip: '바로 위 3칸(13열 19행 → 15열 16행)! 초단거리 연결이에요.' },
  { id: 11, group: '3. ST7735S LCD', type: '전선 (양 끝 납땜)', color: 'yellow', from: 'P8-19', to: 'P14-16', fromNote: 'LCD SCL', toNote: 'GPIO 4', via: [[-3.81, Y1, 11.2], [11.43, Y1, 11.2]], title: 'LCD SCL을 GPIO 4에 납땜해요', tip: '바로 위 ESP32 16행(14열 16행)에 연결해요.' },
  { id: 12, group: '3. ST7735S LCD', type: '전선 (양 끝 납땜)', color: 'green', from: 'P9-19', to: 'P16-10', fromNote: 'LCD SDA', toNote: 'GPIO 6', via: [[0.2, Y1, 16.5], [0.2, Y1, -9.8], [16.51, Y1, -9.8]], title: 'LCD SDA를 GPIO 6에 납땜해요', tip: '중앙 빈 틈으로 올라가 GPIO 6(16열 10행)에 연결해요.' },
  { id: 13, group: '3. ST7735S LCD', type: '전선 (양 끝 납땜)', color: 'blue', from: 'P10-19', to: 'P12-10', fromNote: 'LCD RES', toNote: 'GPIO 10', via: [[1.2, Y2, 16.5], [1.2, Y2, -8.5], [6.35, Y2, -8.5]], title: 'LCD RES를 GPIO 10에 납땜해요', tip: '화면 리셋 신호선(12열 10행)이에요.' },
  { id: 14, group: '3. ST7735S LCD', type: '전선 (양 끝 납땜)', color: 'purple', from: 'P11-19', to: 'P15-10', fromNote: 'LCD DC', toNote: 'GPIO 7', via: [[13.97, Y1, 14.0], [22.0, Y1, 14.0], [22.0, Y1, -9.2], [13.97, Y1, -9.2]], title: 'LCD DC를 GPIO 7에 납땜해요', tip: '오른쪽 가장자리를 따라 올라가 GPIO 7(15열 10행)에 연결해요.' },
  { id: 15, group: '3. ST7735S LCD', type: '전선 (양 끝 납땜)', color: 'white', from: 'P12-19', to: 'P17-10', fromNote: 'LCD CS', toNote: 'GPIO 5', via: [[19.05, Y2, 14.8], [23.0, Y2, 14.8], [23.0, Y2, -8.5], [19.05, Y2, -8.5]], title: 'LCD CS를 GPIO 5에 납땜해요', tip: '오른쪽 가장자리를 따라 올라가 GPIO 5(17열 10행)에 연결해요.' },

  // 4. 버튼 3개: 가슴 빨간 단추 B(12x12) + 양쪽 발바닥 A·C(6x6) (16~21)
  { id: 16, group: '4. 조작 버튼 3개', type: '전선 (양 끝 납땜)', color: 'white', from: 'P7-7', to: 'P11-16', fromNote: 'B 버튼 (가슴 빨간 단추)', toNote: 'GPIO 1', via: [[-1.5, Y1, -13.97], [-1.5, Y1, 9.5], [3.81, Y1, 9.5]], title: '가슴 빨간 단추(B)를 GPIO 1에 납땜해요', tip: '코리락쿠마 가슴의 빨간 4구 단추(확인 버튼) 신호선이에요.' },
  { id: 17, group: '4. 조작 버튼 3개', type: '전선 (양 끝 납땜)', color: 'brown', from: 'P12-6', to: 'P8-10', fromNote: 'B 버튼 GND', toNote: '센서 GND (징검다리)', via: [[6.35, Y1, -10.5], [-3.81, Y1, -10.5]], title: '가슴 빨간 단추(B) GND를 센서 GND에 이어요', tip: '바로 아래 센서 GND(8열 10행)에 짧게 징검다리로 연결해요.' },
  { id: 18, group: '4. 조작 버튼 3개', type: '전선 (양 끝 납땜)', color: 'blue', from: 'P3-22', to: 'P10-16', fromNote: 'A 버튼 (왼쪽 발바닥)', toNote: 'GPIO 0', via: [[-16.51, Y1, 13.8], [1.27, Y1, 13.8]], title: '왼쪽 발바닥(A)을 GPIO 0에 납땜해요', tip: '왼쪽 핑크 발바닥 버튼 신호선(10열 16행)이에요.' },
  { id: 19, group: '4. 조작 버튼 3개', type: '전선 (양 끝 납땜)', color: 'brown', from: 'P5-23', to: 'P6-19', fromNote: 'A 버튼 GND', toNote: 'LCD GND (징검다리)', via: [[-11.43, Y2, 21.0]], title: '왼쪽 발바닥(A) GND를 LCD GND에 이어요', tip: '바로 위 LCD GND(6열 19행)에 초단거리로 연결돼요!' },
  { id: 20, group: '4. 조작 버튼 3개', type: '전선 (양 끝 납땜)', color: 'orange', from: 'P14-22', to: 'P12-16', fromNote: 'C 버튼 (오른쪽 발바닥)', toNote: 'GPIO 2', via: [[11.43, Y2, 14.5], [6.35, Y2, 14.5]], title: '오른쪽 발바닥(C)을 GPIO 2에 납땜해요', tip: '오른쪽 핑크 발바닥 버튼 신호선(12열 16행)이에요.' },
  { id: 21, group: '4. 조작 버튼 3개', type: '전선 (양 끝 납땜)', color: 'brown', from: 'P16-23', to: 'P16-16', fromNote: 'C 버튼 GND', toNote: 'ESP32 GND', via: [[16.51, Y1, 21.0], [16.51, Y1, 13.0]], title: '오른쪽 발바닥(C) GND를 ESP32 GND에 이어요', tip: '같은 16열을 따라 바로 위로 직선 연결하면 끝!' },

  // 5. MH-FMD 능동 부저 (22~24) — 맨 위 가로 배치(머리 뒤)
  { id: 22, group: '5. MH-FMD 부저', type: '전선 (양 끝 납땜)', color: 'red', from: 'pbuz:VCC', to: 'P9-10', fromNote: '부저 VCC', toNote: '센서 3.3V (징검다리)', via: [[17.5, PERF_Y - 6.0, -26.54], [17.5, Y1, -13.0], [-1.27, Y1, -13.0]], title: '부저 VCC를 3.3V(센서 VCC)에 이어요', tip: '아래쪽 센서 3.3V(9열 10행)에 징검다리로 연결해요.' },
  { id: 23, group: '5. MH-FMD 부저', type: '전선 (양 끝 납땜)', color: 'black', from: 'pbuz:GND', to: 'P12-6', fromNote: '부저 GND', toNote: 'B 버튼 GND (징검다리)', via: [[19.0, PERF_Y - 6.0, -24.0], [19.0, Y2, -16.51]], title: '부저 GND를 바로 아래 B 버튼 GND에 이어요', tip: '바로 아래 12열 6행(GND)에 아주 짧게 연결돼요!' },
  { id: 24, group: '5. MH-FMD 부저', type: '전선 (양 끝 납땜)', color: 'purple', from: 'pbuz:IO', to: 'P13-16', fromNote: '부저 I/O', toNote: 'GPIO 3', via: [[21.0, PERF_Y - 6.0, -21.46], [21.0, Y1, -12.0], [21.0, Y1, 11.8], [8.89, Y1, 11.8]], title: '부저 I/O를 GPIO 3에 납땜해요', tip: '오른쪽 가장자리를 따라 내려와 GPIO 3(13열 16행)에 연결해요. 회로 납땜 완료!' },

  // 6. 마무리: 배터리 장착 및 연결 (25~26)
  { id: 25, group: '6. 마무리: 배터리 연결', type: '전선 (양 끝 납땜)', color: 'red', from: 'bat:+', to: 'tp:B+', fromNote: '3.7V LiPo (+)', toNote: '충전 모듈 배터리(+)', via: [[-3.5, PERF_Y - 10.5, 11.2], [-3.5, PERF_Y - 5.8, 11.2]], title: '배터리 (+)선을 TP4056 B+에 납땜해요', tip: '전원 스위치가 OFF인지 확인하고, 빨간(+)선과 검은(−)선이 절대 닿지 않게 주의하세요!', warn: true },
  { id: 26, group: '6. 마무리: 배터리 연결', type: '전선 (양 끝 납땜)', color: 'black', from: 'bat:-', to: 'tp:B-', fromNote: '3.7V LiPo (−)', toNote: '충전 모듈 배터리(−)', via: [[3.5, PERF_Y - 10.5, 11.2], [3.5, PERF_Y - 5.8, 11.2]], title: '배터리 (−)선을 TP4056 B−에 납땜해요', tip: '모든 조립이 끝났어요! 전원 스위치를 켜서 화면과 소리를 확인해 보세요.' },
];

const toWireStep = (w) => {
  const p1 = perfHolePos(w.from);
  const p2 = perfHolePos(w.to);
  const mx = (p1[0] + p2[0]) / 2;
  const mz = (p1[2] + p2[2]) / 2;
  const dist = Math.hypot(p2[0] - p1[0], p2[2] - p1[2]);
  return {
    kind: 'wire',
    wire: w,
    group: w.group,
    title: w.title,
    desc: '',
    tip: w.tip,
    warn: Boolean(w.warn),
    cam: {
      pos: [mx * 0.35, PERF_Y - Math.max(82, dist * 1.15 + 52), mz + Math.max(18, dist * 0.3 + 12)],
      target: [mx * 0.6, PERF_Y - 3, mz * 0.85],
    },
  };
};

export const PERF_STEPS = [
  {
    kind: 'part',
    partId: 'perfboard',
    group: '0. 부품 배치 (앞면)',
    title: '5×7 파란 만능기판을 준비해요',
    desc: '가로 50 mm × 세로 70 mm (18열 × 24행) 양면 만능기판을 세로로 놓아주세요. 자르지 않고 그대로 써요.',
    tip: '이 부품 배치는 사전에 제작한 3D 프린트 케이스에 맞춰 설계된 위치예요. 다른 3D 케이스를 쓰실 경우, 원하시는 케이스의 화면·버튼·충전 구멍 위치에 맞춰 부품 자리를 조정해 주세요!',
    warn: true,
    cam: { pos: [0, 96, 68], target: [0, PERF_Y, 0] },
  },
  {
    kind: 'part',
    partId: 'buttons',
    group: '0. 부품 배치 (앞면)',
    title: '앞면에 가슴 단추(B)와 발바닥 버튼(A·C)을 꽂아요',
    desc: '위쪽 가운데(7~12열 6~7행)에 12×12mm B 버튼, 아래 양옆(3~5열 / 14~16열, 22~23행)에 6×6mm A·C 버튼을 꽂아요.',
    tip: '12×12 스위치는 대각선 2다리(7열 7행, 12열 6행)만 꽂고 나머지 2다리는 바깥으로 접어 합선을 막아주세요.',
    warn: true,
    cam: { pos: [0, 82, 62], target: [0, PERF_TOP + 3, 6] },
  },
  {
    kind: 'part',
    partId: 'lcd',
    group: '0. 부품 배치 (앞면)',
    title: '앞면 배 중앙에 LCD를 가로로 꽂아요',
    desc: '0.96인치 ST7735S LCD의 가로 8핀을 앞면 6~13열 19행에 꽂아 가슴 단추(B)와 발바닥(A·C) 사이에 배치해요.',
    tip: '왼쪽부터 GND · VCC · SCL · SDA · RES · DC · CS · BLK 순서예요. 뒷면 납땜 후 남은 핀은 니퍼로 바짝 잘라주세요.',
    cam: { pos: [0, 76, 56], target: [0, PERF_TOP + 2, 4] },
  },
  {
    kind: 'part',
    partId: 'esp32',
    group: '0. 부품 배치 (뒷면)',
    title: '기판을 뒤집어 오른쪽 가운데에 ESP32-C3를 꽂아요',
    desc: '뒷면 오른쪽 가운데(10~17열, 10행·16행)에 ESP32-C3를 꽂아요. USB-C 포트가 오른쪽 끝을 향해요.',
    tip: '앞면 LCD 핀(19행), 가슴 단추(6~7행), 발바닥 버튼(22~23행)과 구멍이 하나도 안 겹쳐요!',
    cam: { pos: [26, -54, 18], target: [8, PERF_Y - 4, 2] },
  },
  {
    kind: 'part',
    partId: 'mpu6050',
    group: '0. 부품 배치 (뒷면)',
    title: 'ESP32 바로 왼쪽에 MPU-6050을 꽂아요',
    desc: '뒷면 왼쪽 가운데(2~9열 10행)에 GY-521 센서를 ESP32와 나란히 꽂아 평평하게 고정해요.',
    tip: 'ESP32와 같은 10행에 나란히 있어서 SCL·SDA·전원 선이 바로 옆으로 짧게 이어져요.',
    cam: { pos: [-26, -54, 18], target: [-10, PERF_Y - 4, 2] },
  },
  {
    kind: 'part',
    partId: 'buzzer',
    group: '0. 부품 배치 (뒷면)',
    title: '뒷면 맨 위쪽에 부저를 가로로 붙여요',
    desc: 'MH-FMD 능동 부저(32×13mm)를 뒷면 맨 위 빈 공간(머리 뒤쪽)에 가로로 양면테이프 고정해요.',
    tip: '코리락쿠마 뒷통수 쪽에 부저 소리 구멍이 뚫려 있어 소리가 또렷하게 잘 들려요.',
    cam: { pos: [14, -56, -12], target: [0, PERF_Y - 5, -24] },
  },
  {
    kind: 'part',
    partId: 'power',
    group: '0. 부품 배치 (뒷면)',
    title: '아래 중앙에 TP4056, 오른쪽에 스위치를 배치해요',
    desc: '아래 중앙에 TP4056(USB-C가 아래쪽 두 발 사이로), 오른쪽 17열 19~21행에 슬라이드 스위치를 배치해요.',
    tip: 'TP4056 밑에 닿는 LCD 납땜 부위는 절연테이프를 한 겹 붙인 뒤 폼테이프로 고정하면 안전해요.',
    cam: { pos: [10, -56, 52], target: [4, PERF_Y - 4, 20] },
  },
  ...PERF_WIRES.slice(0, 24).map(toWireStep),
  {
    kind: 'part',
    partId: 'battery',
    group: '6. 마무리: 배터리 연결',
    title: '마지막으로 리튬폴리머 배터리를 얹어요',
    desc: '모든 회로 납땜이 끝난 뒤, 3.7V LiPo 503035(500mAh) 배터리를 뒷면(케이스 등판 안쪽)에 양면 폼테이프로 고정해요.',
    tip: '납땜 중 합선 방지를 위해 배터리는 항상 맨 마지막에 붙여요! 튀어나온 핀 끝은 모두 바짝 자르고 절연테이프로 덮어주세요.',
    warn: true,
    cam: { pos: [-26, -54, 42], target: [0, PERF_Y - 12, 2] },
  },
  ...PERF_WIRES.slice(24).map(toWireStep),
];
