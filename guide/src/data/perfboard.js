// 5x7 cm (50 x 70 mm) blue double-sided FR-4 perfboard — Dianaping Magic Pact Layout!
// Matches case-magic-pact/magic_pact_front.stl & magic_pact_back.stl to 0.00 mm:
//   Front (+Y):
//     - Top Center (cols 7..12, rows 6..7):    Power/Magic Button (12x12mm, X=0.0, Z=-15.24 -> GPIO1)
//     - Center     (cols 6..13, row 11 pins):  0.96" Landscape IPS LCD (30x24mm, direct solder, BLK->GPIO8)
//     - Bot-Left   (cols 2..7, rows 21..23):   A Button / Select (12x12mm, X=-12.70, Z=+24.13 -> GPIO0)
//     - Bot-Right  (cols 12..17, rows 21..23): B Button / Confirm (12x12mm, X=+12.70, Z=+24.13 -> GPIO2)
//   Back (-Y):
//     - Top    (rows 1..5):   MH-FMD Buzzer (horizontal 32x13mm, aligned with 7-hole back vent)
//     - Mid-L  (rows 10..15): GY-521 MPU-6050 on 8.5mm female socket (cols 2..9, row 10)
//     - Mid-R  (rows 10..16): ESP32-C3 SuperMini on 8.5mm female sockets (cols 10..17, rows 10 & 16, USB-C -> +X)
//   Power: Direct USB-C into ESP32-C3 SuperMini (battery/TP4056 can be added later in empty bottom space!)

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

  // MH-FMD High-Level buzzer (horizontal at back top, Z=-26.5, 3 pins on right side X=+11.5: VCC / I/O / GND)
  'pbuz:VCC': [11.5, PERF_Y - 6.0, -29.04],
  'pbuz:IO': [11.5, PERF_Y - 6.0, -26.5],
  'pbuz:GND': [11.5, PERF_Y - 6.0, -23.96],

  // LiPo 503035 battery leads (mounted last behind the 8.5mm socketed stack)
  'bat:+': [-3.5, PERF_Y - 19.0, 13.0],
  'bat:-': [3.5, PERF_Y - 19.0, 13.0],
};

export function perfHolePos(id) {
  if (NAMED_PINS[id]) return [...NAMED_PINS[id]];
  if (id.startsWith('F')) {
    const [cStr, rStr] = id.slice(1).split('-');
    return [pColX(Number(cStr)), PERF_TOP, pRowZ(Number(rStr))];
  }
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
  if (id.startsWith('F')) {
    const [c, r] = id.slice(1).split('-');
    return { main: `앞면 ${c}열 ${r}행`, sub: note || '만능기판 앞면 소켓 다리 납땜', short: `앞(${c},${r})` };
  }
  if (id.startsWith('P')) {
    const [c, r] = id.slice(1).split('-');
    return { main: `뒷면 ${c}열 ${r}행`, sub: note || '만능기판 뒷면 납땜', short: `뒤(${c},${r})` };
  }
  return { main: id, sub: note, short: id };
}

// Pin map (Dianaping Magic Pact — 3x 12x12mm buttons, direct USB-C power, Deep Sleep ready):
// ESP32-C3 (back Mid-Right, cols 10..17, rows 10 & 16, rotated 180° around X, USB-C facing +X):
//   row 10: P10-10=GPIO21, P11-10=GPIO20, P12-10=GPIO10, P13-10=GPIO9, P14-10=GPIO8, P15-10=GPIO7, P16-10=GPIO6, P17-10=GPIO5
//   row 16: P10-16=GPIO0,  P11-16=GPIO1,  P12-16=GPIO2,  P13-16=GPIO3, P14-16=GPIO4, P15-16=3.3V,  P16-16=GND,   P17-16=5V
// MPU-6050 (back Mid-Left, cols 2..9, row 10):
//   P9-10=VCC, P8-10=GND, P7-10=SCL, P6-10=SDA
// LCD (front Center, upright black 30x24mm PCB, 8 pins along top edge at cols 6..13, row 11):
//   P6-11=GND, P7-11=VCC, P8-11=SCL, P9-11=SDA, P10-11=RES, P11-11=DC, P12-11=CS, P13-11=BLK(->GPIO8)
// Buttons (front, ALL 3 are 12x12mm, diagonal 2 legs soldered):
//   Top Power/Magic (cols 7..12, rows 6..7):   P7-7 (signal -> GPIO1),  P12-6 (GND)
//   Bot-L Select A  (cols 2..7, rows 21..23):  P2-23 (signal -> GPIO0), P7-21 (GND)
//   Bot-R Confirm B (cols 12..17, rows 21..23): P12-23 (signal -> GPIO2), P17-21 (GND)

const Y1 = PERF_Y - 1.0;
const Y2 = PERF_Y - 1.5;
const F1 = PERF_TOP + 0.7;
const F2 = PERF_TOP + 1.2;

export const PERF_WIRES = [
  // =========================================================================
  // 1. 앞면 납땜 (LCD 붙이기 전! 앞면으로 나온 소켓 다리에 바로 납땜!)
  // =========================================================================
  { id: 1, side: 'front', group: '1. 앞면: 소켓끼리 (LCD 장착 전)', type: '전선 (앞면 납땜)', color: 'yellow', from: 'F7-10', to: 'F10-10', fromNote: '센서 SCL (앞면 다리)', toNote: 'GPIO 21 (앞면 다리)', via: [[pColX(8.5), F1, pRowZ(9)]], title: '앞면에서 센서 SCL → GPIO 21을 납땜해요', tip: '뒷면 소켓 다리가 앞면으로 나와 있어요! 앞면 7열 10행 ↔ 10열 10행에 바로 납땜해요.' },
  { id: 2, side: 'front', group: '1. 앞면: 소켓끼리 (LCD 장착 전)', type: '전선 (앞면 납땜)', color: 'green', from: 'F6-10', to: 'F11-10', fromNote: '센서 SDA (앞면 다리)', toNote: 'GPIO 20 (앞면 다리)', via: [[pColX(8.5), F2, pRowZ(8.4)]], title: '앞면에서 센서 SDA → GPIO 20을 납땜해요', tip: '앞면 6열 10행 ↔ 11열 10행을 위쪽 빈 공간으로 살짝 돌아서 납땜해요.' },
  { id: 3, side: 'front', group: '1. 앞면: 소켓끼리 (LCD 장착 전)', type: '전선 (앞면 납땜)', color: 'red', from: 'F9-10', to: 'F15-16', fromNote: '센서 VCC (앞면 다리)', toNote: 'ESP32 3.3V (앞면 다리)', via: [[pColX(9), F1, pRowZ(13)], [pColX(15), F1, pRowZ(13)]], title: '앞면에서 센서 VCC → 3.3V를 납땜해요', tip: '아직 LCD를 안 붙였으니 16행이 훤히 보여요! 반드시 5V가 아닌 3.3V(15열 16행)에 납땜해요.', warn: true },
  { id: 4, side: 'front', group: '1. 앞면: 소켓끼리 (LCD 장착 전)', type: '전선 (앞면 납땜)', color: 'black', from: 'F8-10', to: 'F16-16', fromNote: '센서 GND (앞면 다리)', toNote: 'ESP32 GND (앞면 다리)', via: [[pColX(8), F2, pRowZ(14)], [pColX(16), F2, pRowZ(14)]], title: '앞면에서 센서 GND → ESP32 GND를 납땜해요', tip: '앞면 8열 10행 ↔ 16열 16행을 납땜해요. LCD를 붙이기 전이라 아주 편해요!' },

  // =========================================================================
  // 2. 앞면 16행 → 소켓 피해서 빈 구멍(9행/17행/18열) 통과 → 뒷면 버튼·부저 (LCD 장착 전!)
  // =========================================================================
  { id: 5, side: 'front', group: '2. 16행 → 버튼·부저 (LCD 장착 전)', type: '전선 (앞면 16행 → 9행 통과 → 뒷면)', color: 'white', from: 'F11-16', to: 'P7-7', fromNote: 'GPIO 1 (앞면 11-16)', toNote: '상단 전원 버튼 (뒷면 7-7)', via: [[pColX(11), F1, pRowZ(13)], [pColX(8), F1, pRowZ(9)], [pColX(8), Y1, pRowZ(9)]], title: 'GPIO 1(앞면 11-16) → 상단 전원 버튼(뒷면 7-7)', tip: '소켓을 건너지 않고 앞면으로 쭉 올라가 8열 9행 빈 구멍으로 뒷면 통과 → 상단 버튼 다리(7열 7행)에 납땜해요!' },
  { id: 6, side: 'back', group: '2. 16행 → 버튼·부저 (LCD 장착 전)', type: '전선 (앞면 16행 → 17행 통과 → 뒷면)', color: 'blue', from: 'F10-16', to: 'P2-23', fromNote: 'GPIO 0 (앞면 10-16)', toNote: '좌하단 A 버튼 (뒷면 2-23)', via: [[pColX(10), F1, pRowZ(17.2)], [pColX(10), Y1, pRowZ(17.2)], [pColX(2), Y1, pRowZ(18)]], title: 'GPIO 0(앞면 10-16) → 좌하단 A 버튼(뒷면 2-23)', tip: '앞면 10열 16행에 납땜 → 바로 아래 빈 구멍(10열 17행)으로 뒷면 통과 → 좌하단 버튼(2열 23행)에 납땜해요!' },
  { id: 7, side: 'back', group: '2. 16행 → 버튼·부저 (LCD 장착 전)', type: '전선 (앞면 16행 → 17행 통과 → 뒷면)', color: 'orange', from: 'F12-16', to: 'P12-23', fromNote: 'GPIO 2 (앞면 12-16)', toNote: '우하단 B 버튼 (뒷면 12-23)', via: [[pColX(12), F1, pRowZ(17.2)], [pColX(12), Y1, pRowZ(17.2)]], title: 'GPIO 2(앞면 12-16) → 우하단 B 버튼(뒷면 12-23)', tip: '앞면 12열 16행에 납땜 → 12열 17행 구멍으로 뒷면 통과 → 같은 12열 직선 아래 우하단 버튼(12열 23행)에 연결!' },
  { id: 8, side: 'back', group: '2. 16행 → 버튼·부저 (LCD 장착 전)', type: '전선 (앞면 16행 → 17행 통과 → 뒷면)', color: 'brown', from: 'F16-16', to: 'P17-21', fromNote: 'ESP32 GND (앞면 16-16)', toNote: '우하단 B 버튼 GND (뒷면 17-21)', via: [[pColX(16), F1, pRowZ(17.2)], [pColX(16), Y1, pRowZ(17.2)], [pColX(17), Y1, pRowZ(19)]], title: 'ESP32 GND(앞면 16-16) → 우하단 B 버튼 GND(뒷면 17-21)', tip: '앞면 16열 16행에 납땜 → 16열 17행 구멍으로 뒷면 통과 → 바로 아래 우하단 버튼 대각선 다리(17열 21행)에 연결!' },
  { id: 9, side: 'front', group: '2. 16행 → 버튼·부저 (LCD 장착 전)', type: '전선 (앞면 16행 → 18열 6행 통과 → 뒷면)', color: 'purple', from: 'F13-16', to: 'pbuz:IO', fromNote: 'GPIO 3 (앞면 13-16)', toNote: '부저 I/O (가운데 핀)', via: [[pColX(18), F1, pRowZ(16)], [pColX(18), F1, pRowZ(6)], [pColX(18), Y1, pRowZ(6)], [21.0, Y1, -26.5]], title: 'GPIO 3(앞면 13-16) → 부저 I/O(가운데 핀)', tip: '앞면 오른쪽 끝(18열)으로 쭉 올라가 18열 6행 빈 구멍으로 뒷면 통과 → 부저 가운데 핀에 납땜해요! 소켓 간섭 0%!' },

  // =========================================================================
  // 3. 이제 앞면 12~18행에 절연테이프 1겹 붙이고 LCD 장착! → LCD 8가닥 배선
  // =========================================================================
  { id: 10, side: 'front', group: '3. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 16행 → 12행 통과 → 뒷면 11행)', color: 'yellow', from: 'F14-16', to: 'P8-11', fromNote: 'GPIO 4 (앞면 14-16)', toNote: 'LCD SCL (뒷면 8-11)', via: [[pColX(8), F2, pRowZ(12.2)], [pColX(8), Y2, pRowZ(12.2)]], title: 'GPIO 4(앞면 14-16) → LCD SCL(뒷면 8-11)', tip: 'LCD 붙이기 전에 앞면 14-16에서 8-12 빈 구멍으로 미리 선을 빼두면, LCD 장착 후 뒷면 8-11에 바로 납땜돼요!' },
  { id: 11, side: 'front', group: '3. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'black', from: 'F6-11', to: 'F8-10', fromNote: 'LCD GND (앞면 6-11)', toNote: '센서 GND (앞면 8-10)', via: [[pColX(7), F1, pRowZ(10.5)]], title: 'LCD GND(앞면 6-11) → 센서 GND(앞면 8-10)', tip: '소켓 위쪽(앞면)에서 LCD 핀(11행)과 소켓 다리(10행)가 바로 옆이라 소켓을 넘지 않고 앞면에서 5mm만 이으면 끝!' },
  { id: 12, side: 'front', group: '3. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'red', from: 'F7-11', to: 'F9-10', fromNote: 'LCD VCC (앞면 7-11)', toNote: '센서 3.3V (앞면 9-10)', via: [[pColX(8), F2, pRowZ(10.5)]], title: 'LCD VCC(앞면 7-11) → 센서 3.3V(앞면 9-10)', tip: '앞면 7열 11행(LCD VCC)과 바로 위 9열 10행(3.3V)을 짧게 이어요.' },
  { id: 13, side: 'front', group: '3. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'orange', from: 'F13-11', to: 'F14-10', fromNote: 'LCD BLK (앞면 13-11)', toNote: 'GPIO 8 (앞면 14-10)', via: [[pColX(13.5), F1, pRowZ(10.5)]], title: 'LCD BLK(앞면 13-11) → GPIO 8(앞면 14-10)', tip: '대각선 딱 1칸(앞면 13-11 ↔ 14-10)! GPIO 8에 연결해 슬립 시 백라이트까지 완전히 꺼요.' },
  { id: 14, side: 'front', group: '3. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'blue', from: 'F10-11', to: 'F12-10', fromNote: 'LCD RES (앞면 10-11)', toNote: 'GPIO 10 (앞면 12-10)', via: [[pColX(11), F1, pRowZ(10.5)]], title: 'LCD RES(앞면 10-11) → GPIO 10(앞면 12-10)', tip: '앞면 10-11과 바로 위 12-10을 짧게 이어요.' },
  { id: 15, side: 'front', group: '3. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'purple', from: 'F11-11', to: 'F15-10', fromNote: 'LCD DC (앞면 11-11)', toNote: 'GPIO 7 (앞면 15-10)', via: [[pColX(13), F2, pRowZ(10.5)]], title: 'LCD DC(앞면 11-11) → GPIO 7(앞면 15-10)', tip: '앞면 11-11과 위쪽 15-10을 이어요.' },
  { id: 16, side: 'front', group: '3. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'green', from: 'F9-11', to: 'F16-10', fromNote: 'LCD SDA (앞면 9-11)', toNote: 'GPIO 6 (앞면 16-10)', via: [[pColX(12.5), F2 + 0.5, pRowZ(9.5)]], title: 'LCD SDA(앞면 9-11) → GPIO 6(앞면 16-10)', tip: '앞면 9-11에서 위쪽 16-10으로 이어요.' },
  { id: 17, side: 'front', group: '3. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'white', from: 'F12-11', to: 'F17-10', fromNote: 'LCD CS (앞면 12-11)', toNote: 'GPIO 5 (앞면 17-10)', via: [[pColX(14.5), F1, pRowZ(10.5)]], title: 'LCD CS(앞면 12-11) → GPIO 5(앞면 17-10)', tip: '앞면 12-11에서 오른쪽 끝 17-10으로 이어요.' },

  // =========================================================================
  // 4. 나머지 GND · 부저 전원 마무리 (뒷면 바깥쪽 1열로 소켓 우회!)
  // =========================================================================
  { id: 18, side: 'back', group: '4. GND · 부저 전원 마무리', type: '전선 (뒷면 납땜)', color: 'brown', from: 'P7-21', to: 'P6-11', fromNote: '좌하단 A 버튼 GND (뒷면 7-21)', toNote: 'LCD GND (뒷면 6-11)', via: [[pColX(6.5), Y2, pRowZ(16)]], title: '좌하단 A 버튼 GND(뒷면 7-21) → LCD GND(뒷면 6-11)', tip: '뒷면 왼쪽 빈 공간으로 소켓에 전혀 안 걸리고 직선으로 이어져요.' },
  { id: 19, side: 'back', group: '4. GND · 부저 전원 마무리', type: '전선 (뒷면 1열 우회)', color: 'brown', from: 'P12-6', to: 'P6-11', fromNote: '상단 버튼 GND (뒷면 12-6)', toNote: 'LCD GND (뒷면 6-11)', via: [[pColX(1), Y1, pRowZ(6)], [pColX(1), Y1, pRowZ(12)]], title: '상단 버튼 GND(뒷면 12-6) → LCD GND(뒷면 6-11)', tip: '뒷면 맨 왼쪽 1열(소켓 바깥쪽!)로 돌아 내려와 뒷면 LCD GND(6-11)에 연결해요.' },
  { id: 20, side: 'back', group: '4. GND · 부저 전원 마무리', type: '전선 (뒷면 납땜)', color: 'black', from: 'pbuz:GND', to: 'P12-6', fromNote: '부저 GND', toNote: '상단 버튼 GND (뒷면 12-6)', via: [[19.0, PERF_Y - 6.0, -23.96], [19.0, Y2, -16.51]], title: '부저 GND → 상단 버튼 GND(뒷면 12-6)', tip: '부저 맨 아래쪽 GND 핀을 바로 아래 12열 6행(GND)에 짧게 연결해요.' },
  { id: 21, side: 'back', group: '4. GND · 부저 전원 마무리', type: '전선 (뒷면 1열 우회)', color: 'red', from: 'pbuz:VCC', to: 'P7-11', fromNote: '부저 VCC', toNote: 'LCD 3.3V (뒷면 7-11)', via: [[17.5, PERF_Y - 6.0, -29.04], [pColX(1), Y2, pRowZ(3)], [pColX(1), Y2, pRowZ(12.5)]], title: '부저 VCC → LCD 3.3V(뒷면 7-11)', tip: '뒷면 맨 왼쪽 1열(소켓 바깥쪽!)로 돌아 내려와 뒷면 LCD 3.3V(7-11)에 연결하면 모든 납땜 끝!' },
];

const toWireStep = (w) => {
  const p1 = perfHolePos(w.from);
  const p2 = perfHolePos(w.to);
  const mx = (p1[0] + p2[0]) / 2;
  const mz = (p1[2] + p2[2]) / 2;
  const dist = Math.hypot(p2[0] - p1[0], p2[2] - p1[2]);
  const isFront = w.side === 'front';
  return {
    kind: 'wire',
    wire: w,
    group: w.group,
    title: w.title,
    desc: '',
    tip: w.tip,
    warn: Boolean(w.warn),
    cam: {
      pos: isFront
        ? [mx * 0.35, PERF_TOP + Math.max(76, dist * 1.15 + 48), mz + Math.max(14, dist * 0.25 + 10)]
        : [mx * 0.35, PERF_Y - Math.max(82, dist * 1.15 + 52), mz + Math.max(18, dist * 0.3 + 12)],
      target: [mx * 0.6, isFront ? PERF_TOP + 1 : PERF_Y - 3, mz * 0.85],
    },
  };
};

export const PERF_STEPS = [
  {
    kind: 'part',
    partId: 'perfboard',
    group: '0. 기초 세팅 (LCD 붙이기 전)',
    title: '5×7 파란 만능기판을 준비해요',
    desc: '가로 50 mm × 세로 70 mm (18열 × 24행) 양면 만능기판을 세로로 놓아주세요. 자르지 않고 그대로 써요.',
    tip: '마법 팩트 3D 케이스 치수에 0.00mm 맞춰 설계된 배치예요. 순서대로 따라 하면 암 소켓에 인두기가 걸리지 않아요!',
    warn: true,
    cam: { pos: [0, 96, 68], target: [0, PERF_Y, 0] },
  },
  {
    kind: 'part',
    partId: 'sockets',
    group: '0. 기초 세팅 (LCD 붙이기 전)',
    title: '뒷면에서 8핀 암 소켓 3개를 꽂고 앞면에서 납땜해요',
    desc: '1×40P 암 소켓을 8핀씩 3개로 잘라 뒷면에 꽂고, 앞면으로 나온 다리를 납땜해요. 오른쪽 2줄(10~17열 10·16행)은 ESP32용, 왼쪽 1줄(2~9열 10행)은 MPU-6050용이에요.',
    tip: 'LCD를 아직 붙이지 않은 상태라 앞면 소켓 다리가 훤히 다 보여요!',
    warn: true,
    cam: { pos: [0, -68, 36], target: [0, PERF_Y - 5, 2] },
  },
  {
    kind: 'part',
    partId: 'buttons',
    group: '0. 기초 세팅 (LCD 붙이기 전)',
    title: '앞면에 12×12mm 버튼 3개를 꽂고 뒷면에서 납땜해요',
    desc: '상단 중앙(7~12열 6~7행) 전원 버튼, 좌하단(2~7열 21~23행) A 버튼, 우하단(12~17열 21~23행) B 버튼을 꽂고 뒷면에서 대각선 2다리씩만 납땜해요.',
    tip: '나머지 2다리는 바깥으로 접어 합선을 막아주세요. 아직 중앙 LCD 자리는 비어 있어요!',
    warn: true,
    cam: { pos: [0, 82, 62], target: [0, PERF_TOP + 3, 6] },
  },
  {
    kind: 'part',
    partId: 'buzzer',
    group: '0. 기초 세팅 (LCD 붙이기 전)',
    title: '뒷면 맨 위에 High-Level 부저를 가로로 붙여요',
    desc: 'MH-FMD 능동 부저(32×13mm)를 뒷면 맨 위 7홀 사운드 벤트 위치에 양면테이프로 고정해요. 핀 순서는 위부터 VCC · I/O(가운데) · GND예요.',
    tip: '상단 흰색 스티커(REMOVE SEAL)를 떼면 소리가 훨씬 커져요.',
    cam: { pos: [14, -56, -12], target: [0, PERF_Y - 5, -24] },
  },
  // Phase 1 & 2 wires (BEFORE LCD is mounted — 16행이 앞면에서 100% 개방!)
  ...PERF_WIRES.slice(0, 9).map(toWireStep),
  {
    kind: 'part',
    partId: 'lcd',
    group: '3. 0.96" LCD 장착 & 배선',
    title: '앞면 12~18행에 절연테이프 1겹 붙이고 LCD를 직납땜해요',
    desc: '앞면 16행 납땜 부위(다리 끝은 니퍼로 1mm 이하로 바짝 자르기!) 위에 절연테이프를 1겹 붙인 뒤, 0.96" LCD의 상단 8핀을 앞면 6~13열 11행에 꽂아 뒷면에서 납땜해요.',
    tip: '※ 다음 단계(GPIO 4 → LCD SCL) 노란 선만 앞면 14-16에서 14-17 구멍으로 미리 빼둔 뒤 LCD를 덮으면 더 편해요!',
    warn: true,
    cam: { pos: [0, 76, 56], target: [0, PERF_TOP + 2, 4] },
  },
  // Phase 3 & 4 wires (AFTER LCD is mounted)
  ...PERF_WIRES.slice(9).map(toWireStep),
  {
    kind: 'part',
    partId: 'esp32',
    group: '5. 마무리: 보드 장착',
    title: '오른쪽 암 소켓 2줄에 ESP32-C3를 꽂아요',
    desc: '모든 납땜이 끝났으면 오른쪽 8핀 암 소켓 2줄(10~17열 10행·16행)에 ESP32-C3 SuperMini를 꾹 눌러 꽂아요.',
    tip: 'USB-C 포트가 오른쪽 바깥(+X)을 향하게 꽂아야 마법 팩트 후면 우측 USB-C 구멍과 딱 맞아요!',
    cam: { pos: [26, -62, 20], target: [8, PERF_Y - 8, 2] },
  },
  {
    kind: 'part',
    partId: 'mpu6050',
    group: '5. 마무리: 보드 장착',
    title: '왼쪽 암 소켓 1줄에 MPU-6050을 꽂으면 완성!',
    desc: '왼쪽 8핀 암 소켓(2~9열 10행)에 일자 핀헤더를 납땜한 GY-521 MPU-6050 센서를 꽂아요.',
    tip: '이제 우측 USB-C에 케이블을 꽂아 동작을 확인하고, 마법 팩트 케이스에 M2 나사 4개로 조립하면 끝!',
    cam: { pos: [-26, -62, 20], target: [-10, PERF_Y - 8, 2] },
  },
];
