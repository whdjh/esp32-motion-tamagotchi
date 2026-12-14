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

// The buzzer module rests on the desk beside the board (PCB lifted 1 mm by its solder
// joints, 1.6 mm PCB, 2.5 mm header spacer). Wires plug onto the top of the spacer.
export const BUZZER_PCB_Y = 1.0;
export const BUZZER_HEADER_TOP = BUZZER_PCB_Y + 1.6 + 2.5;
const BUZZER_PINS = {
  'buz:VCC': [29.0, BUZZER_HEADER_TOP, -34.5],
  'buz:IO': [26.46, BUZZER_HEADER_TOP, -34.5],
  'buz:GND': [23.92, BUZZER_HEADER_TOP, -34.5],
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

// Human-friendly name for a hole id, used by the step card and 3D labels
export function holeLabel(id, note = '') {
  if (id.startsWith('buz:')) {
    const pin = id.slice(4) === 'IO' ? 'I/O' : id.slice(4);
    return { main: `부저 ${pin}`, sub: note || '부저 모듈 핀', short: `부저 ${pin}` };
  }
  if (id.includes(':')) {
    const [rail, col] = id.split(':');
    const plus = rail.endsWith('+');
    const side = rail.startsWith('top') ? '위쪽(화면 쪽)' : '아래쪽(버튼 쪽)';
    return {
      main: plus ? '빵판 + 줄' : '빵판 − 줄',
      sub: note || `${side} · ${col}열 근처`,
      short: plus ? '+ 줄' : '− 줄',
    };
  }
  return { main: id, sub: note, short: id };
}

export const WIRE_COLORS = {
  red: { hex: 0xe53935, label: '빨간색', short: '빨' },
  orange: { hex: 0xfb8c00, label: '주황색', short: '주' },
  black: { hex: 0x262a30, label: '검은색', short: '검' },
  brown: { hex: 0x795548, label: '갈색', short: '갈' },
  yellow: { hex: 0xfdd835, label: '노란색', short: '노' },
  green: { hex: 0x43a047, label: '초록색', short: '초' },
  blue: { hex: 0x1e88e5, label: '파란색', short: '파' },
  purple: { hex: 0x8e24aa, label: '보라색', short: '보' },
  white: { hex: 0xf1f5f9, label: '흰색', short: '흰' },
};

// Default model transforms (editable live in dev calibration mode: ?dev=1)
// ESP32-C3 header pins sit in b23~b30 and f23~f30, so the board is centred on
// column 26.5 and on row e (midway between rows b and f).
export const MODEL_TRANSFORMS = {
  breadboard: { pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 },
  esp32: { pos: [colX(26.5), BB_HEIGHT + 2.5, rowZ('e')], rot: [0, 0, 0], scale: 1 },
  mpu6050: { pos: [colX(17.5), BB_HEIGHT + 2.5, rowZ('a') - 6.5], rot: [0, Math.PI / 2, 0], scale: 1 },
  lcd: { pos: [colX(4.5), BB_HEIGHT + 3.3, rowZ('a') - 10.2], rot: [0, 0, 0], scale: 1 },
  buzzer: { pos: [26.46, BB_HEIGHT + 1.6, -42.0], rot: [-Math.PI / 2, 0, 0], scale: 1 },
  // Switch body sits 0.8 mm above the board; its two straight legs go ~2 mm into the holes
  btnC: { pos: [colX(3.5), BB_HEIGHT - 2.16, (rowZ('h') + rowZ('j')) / 2], rot: [0, 0, 0], scale: 1 },
  btnB: { pos: [colX(10.5), BB_HEIGHT - 2.16, (rowZ('h') + rowZ('j')) / 2], rot: [0, 0, 0], scale: 1 },
  btnA: { pos: [colX(17.5), BB_HEIGHT - 2.16, (rowZ('h') + rowZ('j')) / 2], rot: [0, 0, 0], scale: 1 },
};

// All 24 verified wires from hardware/pinout.md
// fromNote/toNote describe what the hole is connected to (rails are described automatically).
export const WIRES = [
  // 1. 공통 전원 레일 및 양쪽 접지 다리 (1~3)
  { id: 1, group: '1. 공통 전원 레일', type: '수-수', color: 'red', from: 'a28', to: 'top+:28', fromNote: '보드 3.3V', arc: 12, title: '3.3V 전원을 + 줄로 보내요', tip: '모든 부품이 함께 쓰는 3.3V 전원 줄을 만들어요.' },
  { id: 2, group: '1. 공통 전원 레일', type: '수-수', color: 'black', from: 'a29', to: 'top-:29', fromNote: '보드 GND', arc: 15, title: 'GND를 − 줄로 보내요', tip: '화면·센서·부저가 함께 쓰는 접지(GND) 줄이에요.' },
  { id: 3, group: '1. 공통 전원 레일', type: '수-수', color: 'white', from: 'top-:25', to: 'bot-:25', arc: 24, title: '위아래 − 줄을 이어요', tip: '화면 쪽 − 줄과 버튼 쪽 − 줄을 꼭 이어주세요. 빠뜨리면 버튼이 동작하지 않아요.', warn: true },

  // 2. 능동 부저 MH-FMD (4~6)
  { id: 4, group: '2. 능동 부저 (MH-FMD)', type: '암-수', color: 'red', from: 'buz:VCC', to: 'top+:23', arc: 14, title: '부저에 전원을 연결해요', tip: '부저 전원(+)을 화면 쪽 3.3V + 줄에 연결해요.' },
  { id: 5, group: '2. 능동 부저 (MH-FMD)', type: '암-수', color: 'black', from: 'buz:GND', to: 'top-:23', arc: 12, title: '부저 접지를 연결해요', tip: '부저 접지(−)를 화면 쪽 − 줄에 연결해요.' },
  { id: 6, group: '2. 능동 부저 (MH-FMD)', type: '암-수', color: 'purple', from: 'buz:IO', to: 'a26', toNote: 'GPIO 3', arc: 18, title: '부저 가운데 I/O 핀을 GPIO 3에 꽂아요', tip: '구매한 High-Level 능동 부저는 가운데가 I/O 핀이며 HIGH 신호에서 소리가 나요.' },

  // 3. MPU-6050 모션 센서 (7~10)
  { id: 7, group: '3. MPU-6050 센서', type: '수-수', color: 'red', from: 'b21', to: 'top+:22', fromNote: '센서 VCC', arc: 11, title: '센서에 3.3V 전원을 연결해요', tip: '반드시 3.3V에 연결해 주세요. 센서 기판 밑의 + 줄은 가려지니, 기판 바로 옆 22열에 꽂아요.', warn: true },
  { id: 8, group: '3. MPU-6050 센서', type: '수-수', color: 'black', from: 'b20', to: 'top-:22', fromNote: '센서 GND', arc: 13, title: '센서 접지를 연결해요', tip: 'MPU-6050 접지선이에요. 기판에 가려지지 않는 22열 − 줄에 꽂아요.' },
  { id: 9, group: '3. MPU-6050 센서', type: '수-수', color: 'yellow', from: 'b19', to: 'g23', fromNote: '센서 SCL', toNote: 'GPIO 21', arc: 19, title: '센서 SCL을 GPIO 21에 이어요', tip: 'I2C 클럭(SCL)이에요. 클럭 선은 노란색으로 맞춰요.' },
  { id: 10, group: '3. MPU-6050 센서', type: '수-수', color: 'green', from: 'b18', to: 'g24', fromNote: '센서 SDA', toNote: 'GPIO 20', arc: 22, title: '센서 SDA를 GPIO 20에 이어요', tip: 'I2C 데이터(SDA)예요. 데이터 선은 초록색으로 맞춰요.' },

  // 4. 0.96" ST7735S LCD (11~18)
  { id: 11, group: '4. ST7735S LCD', type: '수-수', color: 'black', from: 'b1', to: 'top-:10', fromNote: 'LCD GND', arc: 12, title: 'LCD 접지를 연결해요', tip: 'LCD 접지(GND) 연결이에요. 1~9열 − 줄은 LCD 기판에 가려지니, 비어 있는 10열에 꽂아요.' },
  { id: 12, group: '4. ST7735S LCD', type: '수-수', color: 'red', from: 'b2', to: 'top+:10', fromNote: 'LCD VCC', arc: 14, title: 'LCD에 3.3V 전원을 연결해요', tip: 'LCD 3.3V 전원 연결이에요. LCD에 가려지지 않는 10열 + 줄에 꽂아요.' },
  { id: 13, group: '4. ST7735S LCD', type: '수-수', color: 'yellow', from: 'b3', to: 'a27', fromNote: 'LCD SCL', toNote: 'GPIO 4', arc: 26, title: 'LCD 클럭을 GPIO 4에 이어요', tip: 'SPI 클럭(SCK)이에요. 모듈에 SCL이라고 적혀 있어도 SPI 클럭이 맞아요.' },
  { id: 14, group: '4. ST7735S LCD', type: '수-수', color: 'green', from: 'b4', to: 'g29', fromNote: 'LCD SDA', toNote: 'GPIO 6', arc: 30, title: 'LCD 데이터를 GPIO 6에 이어요', tip: 'SPI 데이터(MOSI)예요. 모듈에 SDA라고 적혀 있어도 괜찮아요.' },
  { id: 15, group: '4. ST7735S LCD', type: '수-수', color: 'blue', from: 'b5', to: 'g25', fromNote: 'LCD RES', toNote: 'GPIO 10', arc: 24, title: 'LCD 리셋을 GPIO 10에 이어요', tip: 'LCD 리셋(RES) 신호선이에요.' },
  { id: 16, group: '4. ST7735S LCD', type: '수-수', color: 'purple', from: 'b6', to: 'g28', fromNote: 'LCD DC', toNote: 'GPIO 7', arc: 27, title: 'LCD DC를 GPIO 7에 이어요', tip: '데이터와 명령을 구분하는(DC) 신호선이에요.' },
  { id: 17, group: '4. ST7735S LCD', type: '수-수', color: 'white', from: 'b7', to: 'g30', fromNote: 'LCD CS', toNote: 'GPIO 5', arc: 33, title: 'LCD CS를 GPIO 5에 이어요', tip: '칩 선택(CS) 신호선이에요.' },
  { id: 18, group: '4. ST7735S LCD', type: '수-수', color: 'orange', from: 'b8', to: 'top+:11', fromNote: 'LCD BLK', arc: 11, title: '백라이트를 켜요', tip: '백라이트(BLK)를 3.3V에 연결하면 화면이 켜져요. 10열 바로 옆 11열 + 줄에 꽂아요.' },

  // 5. 택트 스위치 3개 (19~24)
  { id: 19, group: '5. 택트 스위치 3개', type: '수-수', color: 'orange', from: 'f1', to: 'a25', fromNote: 'C 버튼 (j1 다리)', toNote: 'GPIO 2', arc: 25, title: 'C 버튼을 GPIO 2에 이어요', tip: 'C 버튼(오른쪽) 신호선이에요.' },
  { id: 20, group: '5. 택트 스위치 3개', type: '수-수', color: 'brown', from: 'f6', to: 'bot-:6', fromNote: 'C 버튼 (h6 다리)', arc: 11, title: 'C 버튼 접지를 연결해요', tip: 'C 버튼 접지선(갈색)이에요.' },
  { id: 21, group: '5. 택트 스위치 3개', type: '수-수', color: 'white', from: 'f8', to: 'a24', fromNote: 'B 버튼 (j8 다리)', toNote: 'GPIO 1', arc: 21, title: 'B 버튼을 GPIO 1에 이어요', tip: 'B 버튼(가운데·확인) 신호선이에요.' },
  { id: 22, group: '5. 택트 스위치 3개', type: '수-수', color: 'brown', from: 'f13', to: 'bot-:13', fromNote: 'B 버튼 (h13 다리)', arc: 11, title: 'B 버튼 접지를 연결해요', tip: 'B 버튼 접지선(갈색)이에요.' },
  { id: 23, group: '5. 택트 스위치 3개', type: '수-수', color: 'blue', from: 'f15', to: 'a23', fromNote: 'A 버튼 (j15 다리)', toNote: 'GPIO 0', arc: 17, title: 'A 버튼을 GPIO 0에 이어요', tip: 'A 버튼(왼쪽) 신호선이에요.' },
  { id: 24, group: '5. 택트 스위치 3개', type: '수-수', color: 'brown', from: 'f20', to: 'bot-:20', fromNote: 'A 버튼 (h20 다리)', arc: 11, title: 'A 버튼 접지를 연결해요', tip: 'A 버튼 접지선(갈색)이에요. 이제 모든 배선이 끝났어요!' },
];

// Full ordered curriculum: 6 placement steps + 24 wiring steps = 30 steps
export const STEPS = [
  {
    kind: 'part',
    partId: 'breadboard',
    group: '0. 부품 배치',
    title: '브레드보드를 준비해요',
    desc: '1번 열이 왼쪽, 30번 열이 오른쪽에 오도록 가로로 놓아주세요.',
    tip: '위쪽 +/− 줄은 화면·센서용, 아래쪽 − 줄은 버튼 접지용으로 써요. 3D 화면은 손가락이나 마우스로 돌려볼 수 있어요!',
    cam: { pos: [0, 82, 72], target: [0, 8, 0] },
  },
  {
    kind: 'part',
    partId: 'esp32',
    group: '0. 부품 배치',
    title: 'ESP32-C3 보드를 꽂아요',
    desc: 'b23~b30(위)과 f23~f30(아래) 줄에 꽂아주세요. USB-C 포트는 30번 열 바깥(오른쪽)을 향해야 해요.',
    tip: '위쪽은 b30부터 5V · GND · 3.3V · GPIO 4 · 3 · 2 · 1 · 0 순서예요.',
    cam: { pos: [34, 52, 48], target: [colX(26.5), 12, 0] },
  },
  {
    kind: 'part',
    partId: 'mpu6050',
    group: '0. 부품 배치',
    title: 'MPU-6050 센서를 꽂아요',
    desc: 'a21~a14 구멍에 일자 핀을 꽂고, 파란 기판이 바깥쪽(위쪽)을 향하게 해주세요.',
    tip: '왼쪽부터 a21=VCC, a20=GND, a19=SCL, a18=SDA예요. 점퍼선은 바로 아래 b줄에 꽂아요.',
    cam: { pos: [10, 50, 38], target: [colX(17.5), 12, -16] },
  },
  {
    kind: 'part',
    partId: 'lcd',
    group: '0. 부품 배치',
    title: 'LCD 화면을 꽂아요',
    desc: '0.96인치 ST7735S LCD의 8핀을 a1~a8 구멍에 꽂아주세요. 화면 기판은 바깥쪽(위쪽)을 향해요.',
    tip: 'a1=GND, a2=VCC, a3=SCL, a4=SDA, a5=RES, a6=DC, a7=CS, a8=BLK 순서예요.',
    cam: { pos: [-26, 52, 42], target: [colX(4.5), 12, -18] },
  },
  {
    kind: 'part',
    partId: 'buttons',
    group: '0. 부품 배치',
    title: '버튼 3개를 꽂아요',
    desc: 'h·j 줄의 1~6열, 8~13열, 15~20열에 12×12mm 버튼 3개를 나란히 꽂아주세요. (왼쪽부터 게임용 C · B · A 버튼)',
    tip: '각 버튼의 대각선 2다리(j1-h6, j8-h13, j15-h20)만 구멍에 꽂고, 나머지 2다리는 바깥으로 접어주세요. 그래야 합선이 생기지 않아요.',
    warn: true,
    cam: { pos: [-12, 48, 56], target: [colX(10.5), 12, 12] },
  },
  {
    kind: 'part',
    partId: 'buzzer',
    group: '0. 부품 배치',
    title: '부저를 놓아요',
    desc: 'MH-FMD 능동 부저를 브레드보드 오른쪽 위 바깥에 놓아주세요. 암-수 점퍼선 3가닥으로 연결해요.',
    tip: 'VCC · GND · I/O 3핀짜리 Low-Level Trigger 모듈이에요.',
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
      title: w.title,
      desc: '',
      tip: w.tip,
      warn: Boolean(w.warn),
      cam: {
        pos: [mx * 0.75, Math.max(46, dist * 0.72 + 24), mz + Math.max(42, dist * 0.65 + 22)],
        target: [mx, 12, mz],
      },
    };
  }),
];
