// 5x7 cm (50 x 70 mm) blue double-sided FR-4 perfboard — Magic Pact (Ihyun 5yo Edition)
// Same 3D case footprint (case-magic-pact), simplified hardware:
//   - MPU-6050 REMOVED (left 8-pin socket & 4 I2C/power wires eliminated!)
//   - MH-FMD 3-pin active buzzer REPLACED with Ø20mm Passive Piezo Disc (Option A: GPIO 3 + GND)
//   - 3x 12x12mm buttons (Top Magic/Home GPIO 1, Bot-L Select A GPIO 0, Bot-R Confirm B GPIO 2)
//   - 0.96" ST7735S IPS LCD (BLK -> GPIO 8)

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

// Named solder pads on the back (-Y) side
const NAMED_PINS = {
  // Passive Piezo Disc (Ø20 mm flat brass disc glued on back top vent at Z = -26.5)
  'piezo:+': [6.0, PERF_Y - 1.2, -26.5],
  'piezo:-': [8.5, PERF_Y - 1.2, -24.0],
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
    'piezo:+': { main: '피에조 빨간선 (+)', sub: note || '피에조 중앙 세라믹(+)', short: '피에조+' },
    'piezo:-': { main: '피에조 검은선 (−)', sub: note || '피에조 황동 테두리(−)', short: '피에조−' },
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

// Pin map (ESP32-C3 back Mid-Right, cols 10..17, rows 10 & 16, USB-C facing +X):
//   row 10: P10-10=GPIO21, P11-10=GPIO20, P12-10=GPIO10, P13-10=GPIO9, P14-10=GPIO8, P15-10=GPIO7, P16-10=GPIO6, P17-10=GPIO5
//   row 16: P10-16=GPIO0,  P11-16=GPIO1,  P12-16=GPIO2,  P13-16=GPIO3, P14-16=GPIO4, P15-16=3.3V,  P16-16=GND,   P17-16=5V
// LCD (front Center, cols 6..13, row 11):
//   P6-11=GND, P7-11=VCC, P8-11=SCL, P9-11=SDA, P10-11=RES, P11-11=DC, P12-11=CS, P13-11=BLK(->GPIO8)
// Buttons (front, 3x 12x12mm):
//   Top Magic/Home (cols 7..12, rows 6..7):   P7-7 (GPIO1),  P12-6 (GND)
//   Bot-L Select A (cols 2..7, rows 21..23):  P2-23 (GPIO0), P7-21 (GND)
//   Bot-R Confirm B(cols 12..17, rows 21..23):P12-23 (GPIO2),P17-21 (GND)

const Y1 = PERF_Y - 1.0;
const Y2 = PERF_Y - 1.5;
const F1 = PERF_TOP + 0.7;
const F2 = PERF_TOP + 1.2;

// 16 wires total (5 fewer than the motion-sensor version!)
export const PERF_WIRES = [
  // =========================================================================
  // 1. 앞면 16행 → 버튼·피에조 신호선 (LCD 붙이기 전!)
  // =========================================================================
  { id: 1, side: 'front', group: '1. 16행 → 버튼·피에조 (LCD 장착 전)', type: '전선 (앞면 16행 → 9행 통과 → 뒷면)', color: 'white', from: 'F11-16', to: 'P7-7', fromNote: 'GPIO 1 (앞면 11-16)', toNote: '상단 매직 버튼 (뒷면 7-7)', via: [[pColX(11), F1, pRowZ(13)], [pColX(8), F1, pRowZ(9)], [pColX(8), Y1, pRowZ(9)]], title: 'GPIO 1(앞면 11-16) → 상단 매직 버튼(뒷면 7-7)', tip: '소켓을 건너지 않고 앞면으로 올라가 8열 9행 빈 구멍으로 뒷면 통과 → 상단 버튼(7열 7행)에 납땜해요!' },
  { id: 2, side: 'back', group: '1. 16행 → 버튼·피에조 (LCD 장착 전)', type: '전선 (앞면 16행 → 17행 통과 → 뒷면)', color: 'blue', from: 'F10-16', to: 'P2-23', fromNote: 'GPIO 0 (앞면 10-16)', toNote: '좌하단 A 버튼 (뒷면 2-23)', via: [[pColX(10), F1, pRowZ(17.2)], [pColX(10), Y1, pRowZ(17.2)], [pColX(2), Y1, pRowZ(18)]], title: 'GPIO 0(앞면 10-16) → 좌하단 A 버튼(뒷면 2-23)', tip: '앞면 10열 16행에 납땜 → 바로 아래 빈 구멍(10열 17행)으로 뒷면 통과 → 좌하단 버튼(2열 23행)에 연결해요.' },
  { id: 3, side: 'back', group: '1. 16행 → 버튼·피에조 (LCD 장착 전)', type: '전선 (앞면 16행 → 17행 통과 → 뒷면)', color: 'orange', from: 'F12-16', to: 'P12-23', fromNote: 'GPIO 2 (앞면 12-16)', toNote: '우하단 B 버튼 (뒷면 12-23)', via: [[pColX(12), F1, pRowZ(17.2)], [pColX(12), Y1, pRowZ(17.2)]], title: 'GPIO 2(앞면 12-16) → 우하단 B 버튼(뒷면 12-23)', tip: '앞면 12열 16행 → 12열 17행 구멍으로 뒷면 통과 → 바로 아래 우하단 버튼(12열 23행)에 직선 연결!' },
  { id: 4, side: 'back', group: '1. 16행 → 버튼·피에조 (LCD 장착 전)', type: '전선 (앞면 16행 → 17행 통과 → 뒷면)', color: 'brown', from: 'F16-16', to: 'P17-21', fromNote: 'ESP32 GND (앞면 16-16)', toNote: '우하단 B 버튼 GND (뒷면 17-21)', via: [[pColX(16), F1, pRowZ(17.2)], [pColX(16), Y1, pRowZ(17.2)], [pColX(17), Y1, pRowZ(19)]], title: 'ESP32 GND(앞면 16-16) → 우하단 B 버튼 GND(뒷면 17-21)', tip: '앞면 16열 16행 → 16열 17행 구멍으로 뒷면 통과 → 우하단 버튼 대각선 다리(17열 21행)에 연결해요.' },
  { id: 5, side: 'front', group: '1. 16행 → 버튼·피에조 (LCD 장착 전)', type: '전선 (앞면 16행 → 18열 6행 통과 → 뒷면)', color: 'purple', from: 'F13-16', to: 'piezo:+', fromNote: 'GPIO 3 (앞면 13-16)', toNote: '피에조 빨간선 (+)', via: [[pColX(18), F1, pRowZ(16)], [pColX(18), F1, pRowZ(6)], [pColX(18), Y1, pRowZ(6)], [16.0, Y1, -26.5]], title: 'GPIO 3(앞면 13-16) → 피에조 빨간선(+)', tip: '앞면 오른쪽 끝(18열)으로 올라가 18열 6행 빈 구멍으로 뒷면 통과 → 피에조 빨간선에 연결해요! (옵션 A: 별도 전원선 불필요)' },

  // =========================================================================
  // 2. 앞면 12~18행 절연테이프 1겹 후 LCD 장착! → LCD 8가닥 배선
  // =========================================================================
  { id: 6, side: 'front', group: '2. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 16행 → 12행 통과 → 뒷면 11행)', color: 'yellow', from: 'F14-16', to: 'P8-11', fromNote: 'GPIO 4 (앞면 14-16)', toNote: 'LCD SCL (뒷면 8-11)', via: [[pColX(8), F2, pRowZ(12.2)], [pColX(8), Y2, pRowZ(12.2)]], title: 'GPIO 4(앞면 14-16) → LCD SCL(뒷면 8-11)', tip: 'LCD 붙이기 전에 앞면 14-16에서 8-12 빈 구멍으로 미리 선을 빼두면 LCD 장착 후 뒷면 8-11에 바로 납땜돼요!' },
  { id: 7, side: 'front', group: '2. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 16행 ↔ 11행 직결)', color: 'black', from: 'F6-11', to: 'F16-16', fromNote: 'LCD GND (앞면 6-11)', toNote: 'ESP32 GND (앞면 16-16)', via: [[pColX(6), F1, pRowZ(14.5)], [pColX(16), F1, pRowZ(14.5)]], title: 'LCD GND(앞면 6-11) → ESP32 GND(앞면 16-16)', tip: '모션 센서가 빠져서 앞면 왼쪽이 텅 비었어요! LCD GND를 ESP32 GND로 바로 이어주면 끝!' },
  { id: 8, side: 'front', group: '2. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 16행 ↔ 11행 직결)', color: 'red', from: 'F7-11', to: 'F15-16', fromNote: 'LCD VCC (앞면 7-11)', toNote: 'ESP32 3.3V (앞면 15-16)', via: [[pColX(7), F2, pRowZ(13.5)], [pColX(15), F2, pRowZ(13.5)]], title: 'LCD VCC(앞면 7-11) → ESP32 3.3V(앞면 15-16)', tip: '반드시 5V가 아닌 3.3V(15열 16행)에 연결해 주세요!', warn: true },
  { id: 9, side: 'front', group: '2. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'orange', from: 'F13-11', to: 'F14-10', fromNote: 'LCD BLK (앞면 13-11)', toNote: 'GPIO 8 (앞면 14-10)', via: [[pColX(13.5), F1, pRowZ(10.5)]], title: 'LCD BLK(앞면 13-11) → GPIO 8(앞면 14-10)', tip: '대각선 딱 1칸! GPIO 8로 슬립 시 백라이트를 완전히 끌 수 있어요.' },
  { id: 10, side: 'front', group: '2. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'blue', from: 'F10-11', to: 'F12-10', fromNote: 'LCD RES (앞면 10-11)', toNote: 'GPIO 10 (앞면 12-10)', via: [[pColX(11), F1, pRowZ(10.5)]], title: 'LCD RES(앞면 10-11) → GPIO 10(앞면 12-10)', tip: '앞면 10-11과 바로 위 12-10을 짧게 이어요.' },
  { id: 11, side: 'front', group: '2. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'purple', from: 'F11-11', to: 'F15-10', fromNote: 'LCD DC (앞면 11-11)', toNote: 'GPIO 7 (앞면 15-10)', via: [[pColX(13), F2, pRowZ(10.5)]], title: 'LCD DC(앞면 11-11) → GPIO 7(앞면 15-10)', tip: '앞면 11-11과 위쪽 15-10을 이어요.' },
  { id: 12, side: 'front', group: '2. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'green', from: 'F9-11', to: 'F16-10', fromNote: 'LCD SDA (앞면 9-11)', toNote: 'GPIO 6 (앞면 16-10)', via: [[pColX(12.5), F2 + 0.5, pRowZ(9.5)]], title: 'LCD SDA(앞면 9-11) → GPIO 6(앞면 16-10)', tip: '앞면 9-11에서 위쪽 16-10으로 이어요.' },
  { id: 13, side: 'front', group: '2. 0.96" LCD 배선 (LCD 장착 후)', type: '전선 (앞면 11행 ↔ 10행 바로 옆 연결)', color: 'white', from: 'F12-11', to: 'F17-10', fromNote: 'LCD CS (앞면 12-11)', toNote: 'GPIO 5 (앞면 17-10)', via: [[pColX(14.5), F1, pRowZ(10.5)]], title: 'LCD CS(앞면 12-11) → GPIO 5(앞면 17-10)', tip: '앞면 12-11에서 오른쪽 끝 17-10으로 이어요.' },

  // =========================================================================
  // 3. 나머지 GND & 피에조 접지 마무리 (뒷면)
  // =========================================================================
  { id: 14, side: 'back', group: '3. GND · 피에조 접지 마무리', type: '전선 (뒷면 납땜)', color: 'brown', from: 'P7-21', to: 'P6-11', fromNote: '좌하단 A 버튼 GND (뒷면 7-21)', toNote: 'LCD GND (뒷면 6-11)', via: [[pColX(6.5), Y2, pRowZ(16)]], title: '좌하단 A 버튼 GND(뒷면 7-21) → LCD GND(뒷면 6-11)', tip: '뒷면 왼쪽에 센서가 없어 뻥 뚫려 있어요! 직선으로 편하게 이어주세요.' },
  { id: 15, side: 'back', group: '3. GND · 피에조 접지 마무리', type: '전선 (뒷면 납땜)', color: 'brown', from: 'P12-6', to: 'P6-11', fromNote: '상단 버튼 GND (뒷면 12-6)', toNote: 'LCD GND (뒷면 6-11)', via: [[pColX(6), Y1, pRowZ(6)]], title: '상단 버튼 GND(뒷면 12-6) → LCD GND(뒷면 6-11)', tip: '왼쪽 소켓이 없으니 1열로 멀리 돌아가지 않고 6열로 바로 내려와 LCD GND(6-11)에 연결해요!' },
  { id: 16, side: 'back', group: '3. GND · 피에조 접지 마무리', type: '전선 (뒷면 납땜)', color: 'black', from: 'piezo:-', to: 'P12-6', fromNote: '피에조 검은선 (−)', toNote: '상단 버튼 GND (뒷면 12-6)', via: [[8.5, Y2, -19.5]], title: '피에조 검은선(−) → 상단 버튼 GND(뒷면 12-6)', tip: '피에조 검은선을 바로 아래 상단 버튼 GND(12열 6행)에 짧게 연결하면 모든 납땜이 끝나요!' },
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

// 6 part steps + 16 wire steps = 22 steps!
export const PERF_STEPS = [
  {
    kind: 'part',
    partId: 'perfboard',
    group: '0. 기초 세팅 (LCD 붙이기 전)',
    title: '5×7 파란 만능기판을 준비해요',
    desc: '가로 50 mm × 세로 70 mm (18열 × 24행) 양면 만능기판을 세로로 놓아주세요. 자르지 않고 그대로 써요.',
    tip: '기존 매직 팩트 3D 케이스 치수에 100% 맞으면서도 모션 센서가 빠져 납땜이 5가닥이나 줄었어요!',
    warn: true,
    cam: { pos: [0, 96, 68], target: [0, PERF_Y, 0] },
  },
  {
    kind: 'part',
    partId: 'sockets',
    group: '0. 기초 세팅 (LCD 붙이기 전)',
    title: '뒷면 오른쪽에 8핀 암 소켓 2줄만 꽂고 납땜해요',
    desc: '1×40P 암 소켓을 8핀씩 2개로 잘라 뒷면 오른쪽(10~17열 10·16행, ESP32-C3용)에 꽂고 앞면에서 납땜해요.',
    tip: '모션 센서가 없으므로 왼쪽 소켓은 꽂지 않아요! 왼쪽 공간이 넓게 비어 추후 배터리 넣기도 아주 편해요.',
    warn: true,
    cam: { pos: [12, -68, 36], target: [8, PERF_Y - 5, 2] },
  },
  {
    kind: 'part',
    partId: 'buttons',
    group: '0. 기초 세팅 (LCD 붙이기 전)',
    title: '앞면에 12×12mm 버튼 3개를 꽂고 뒷면에서 납땜해요',
    desc: '상단 중앙(7~12열 6~7행) 매직/홈 버튼, 좌하단(2~7열 21~23행) A 버튼, 우하단(12~17열 21~23행) B 버튼을 꽂고 뒷면에서 대각선 2다리씩 납땜해요.',
    tip: '나머지 2다리는 바깥으로 접어 합선을 막아주세요.',
    warn: true,
    cam: { pos: [0, 82, 62], target: [0, PERF_TOP + 3, 6] },
  },
  {
    kind: 'part',
    partId: 'piezo',
    group: '0. 기초 세팅 (LCD 붙이기 전)',
    title: '뒷면 맨 위에 황동 피에조 디스크를 붙여요',
    desc: 'Ø20mm 얇은 피에조 디스크를 뒷면 맨 위 사운드 벤트 자리에 양면테이프로 붙여주세요. (빨간선 = GPIO 3, 검은선 = GND)',
    tip: '테두리(황동 링)만 얇게 양면테이프로 고정하고 가운데 하얀 세라믹 면은 울릴 수 있게 비워두면 소리가 훨씬 맑아요!',
    cam: { pos: [14, -56, -12], target: [0, PERF_Y - 3, -24] },
  },
  // Phase 1 wires (before LCD is mounted)
  ...PERF_WIRES.slice(0, 5).map(toWireStep),
  {
    kind: 'part',
    partId: 'lcd',
    group: '2. 0.96" LCD 장착 & 배선',
    title: '앞면 12~18행에 절연테이프 1겹 붙이고 LCD를 장착해요',
    desc: '앞면 16행 납땜 다리를 1mm 이하로 바짝 자른 뒤 절연테이프를 1겹 붙이고, 0.96" LCD의 8핀을 앞면 6~13열 11행에 꽂아 뒷면에서 납땜해요.',
    tip: 'LCD 전원(6-11, 7-11)과 SCL(8-11) 선을 미리 앞면에서 빼두면 더욱 깔끔해요!',
    warn: true,
    cam: { pos: [0, 76, 56], target: [0, PERF_TOP + 2, 4] },
  },
  // Phase 2 & 3 wires (after LCD is mounted)
  ...PERF_WIRES.slice(5).map(toWireStep),
  {
    kind: 'part',
    partId: 'esp32',
    group: '4. 마무리: 보드 장착',
    title: '오른쪽 암 소켓 2줄에 ESP32-C3를 꽂으면 완성!',
    desc: '모든 납땜이 끝났으면 오른쪽 8핀 암 소켓 2줄(10~17열 10행·16행)에 ESP32-C3 SuperMini를 꾹 눌러 꽂아요.',
    tip: 'USB-C 포트가 오른쪽 바깥(+X)을 향하게 꽂아야 매직 팩트 케이스 USB-C 구멍과 딱 맞아요!',
    cam: { pos: [26, -62, 20], target: [8, PERF_Y - 8, 2] },
  },
];
