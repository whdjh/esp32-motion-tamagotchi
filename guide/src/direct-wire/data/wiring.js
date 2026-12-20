// ============================================================================
// 무기판 직결 배선 가이드 — 3D 실물 배치 및 배선 데이터
// - 케이스: 68 × 72 × 28 mm 타원형 (앞면 +Y, 뒷면 -Y, 위쪽 -Z, 아래쪽 버튼 +Z)
// - 부품: 1.54" ST7789, ESP32-C3 SuperMini, MPU-6050, 12mm 압전 부저,
//         AAA 3구 배터리 홀더(4.5V), 12×12mm 택트 스위치 3개
// ============================================================================

export const KORI_Y = 20; // 케이스 중심 Y (앞면 = +34, 분할면 = +23, 뒷면 = +6)
export const CASE_TAB_LABEL = '무기판 직결';
export const CASE_SUBTITLE = '무기판 직결 · 1.54" ST7789 · AAA 3구 · 28단계';
export const CASE_OVERVIEW_DESC =
  '만능기판 없이 3D 케이스(68×72×28mm) 안에 1.54" 화면, ESP32-C3, MPU-6050, 12mm 부저, AAA 3구 홀더, 12×12mm 스위치 3개를 직접 배치하고 20가닥 직결 납땜한 완성 모습이에요.';

// CAD 좌표 (x_cad, y_cad, z_cad) -> Three.js 월드 좌표 (x, y, z)
export const cadToWorld = (xc, yc, zc) => [xc, KORI_Y + (14.0 - zc), -yc];

// ----------------------------------------------------------------------------
// 1. 각 부품의 실제 3D 핀 좌표 (mm)
// ----------------------------------------------------------------------------
// ESP32-C3 SuperMini: 중심 (-11.5, +4.0, z=9.8), 세로 22.5mm × 가로 18.0mm
// 왼쪽 열 (x = -19.12): 5V, GND, 3V3, GPIO4, GPIO3, GPIO2, GPIO1, GPIO0 (위→아래, 2.54mm 간격)
// 오른쪽 열 (x = -3.88): GPIO5, GPIO6, GPIO7, GPIO8, GPIO9, GPIO10, GPIO20, GPIO21
const ESP_CX = -11.5;
const ESP_CY = 4.0;
const ESP_PIN_Z = 11.6; // 보드 뒷면 납땜 패드 높이
const PITCH = 2.54;

const espLeftNames = ['5V', 'GND', '3V3', 'GPIO4', 'GPIO3', 'GPIO2', 'GPIO1', 'GPIO0'];
const espRightNames = ['GPIO5', 'GPIO6', 'GPIO7', 'GPIO8', 'GPIO9', 'GPIO10', 'GPIO20', 'GPIO21'];

const PIN_MAP = {};

espLeftNames.forEach((name, i) => {
  const yc = ESP_CY + (3.5 - i) * PITCH;
  PIN_MAP[`esp:${name}`] = {
    pos: cadToWorld(ESP_CX - 7.62, yc, ESP_PIN_Z),
    short: `ESP ${name}`,
    main: `ESP32-C3 ${name}`,
    sub: `좌측 ${i + 1}번 핀`,
  };
});

espRightNames.forEach((name, i) => {
  const yc = ESP_CY + (3.5 - i) * PITCH;
  PIN_MAP[`esp:${name}`] = {
    pos: cadToWorld(ESP_CX + 7.62, yc, ESP_PIN_Z),
    short: `ESP ${name}`,
    main: `ESP32-C3 ${name}`,
    sub: `우측 ${i + 1}번 핀`,
  };
});

// 1.54" ST7789 IPS TFT: PCB 중심 (0, +6.51), 상단 8핀 헤더 (yc = +26.5, z = 6.8)
const lcdPins = ['GND', 'VCC', 'SCL', 'SDA', 'RES', 'DC', 'CS', 'BLK'];
lcdPins.forEach((name, i) => {
  const xc = (i - 3.5) * PITCH;
  PIN_MAP[`lcd:${name}`] = {
    pos: cadToWorld(xc, 26.2, 6.8),
    short: `LCD ${name}`,
    main: `1.54" LCD ${name}`,
    sub: `상단 헤더 ${i + 1}번`,
  };
});

// MPU-6050 (GY-521): 중심 (+12.0, +4.0, z=9.8), 왼쪽 4핀 사용 (VCC, GND, SCL, SDA)
const mpuPins = ['VCC', 'GND', 'SCL', 'SDA'];
mpuPins.forEach((name, i) => {
  const yc = 4.0 + (3.5 - i) * PITCH;
  PIN_MAP[`mpu:${name}`] = {
    pos: cadToWorld(12.0 - 6.0, yc, 11.2),
    short: `MPU ${name}`,
    main: `MPU-6050 ${name}`,
    sub: `센서 ${name} 핀`,
  };
});

// 전면 12×12mm 택트 스위치 3개 (A: 왼쪽, B: 가운데 단추/Deep Sleep, C: 오른쪽)
const btnDefs = [
  { id: 'A', label: 'A 버튼 (왼쪽)', xc: -13.0, yc: -21.0 },
  { id: 'B', label: 'B 버튼 (가운데 단추)', xc: 0.0, yc: -21.5 },
  { id: 'C', label: 'C 버튼 (오른쪽)', xc: 13.0, yc: -21.0 },
];
btnDefs.forEach(({ id, label, xc, yc }) => {
  PIN_MAP[`btn${id}:SIG`] = {
    pos: cadToWorld(xc - 4.5, yc + 4.5, 7.2),
    short: `버튼${id} 신호`,
    main: `${label} 신호 다리`,
    sub: '12×12 스위치 대각선 한쪽',
  };
  PIN_MAP[`btn${id}:GND`] = {
    pos: cadToWorld(xc + 4.5, yc - 4.5, 7.2),
    short: `버튼${id} GND`,
    main: `${label} GND 다리`,
    sub: '12×12 스위치 반대쪽 대각선',
  };
});

// 12mm 압전 세라믹 부저: 후면 하단 (0, -25.0, z=23.0)
PIN_MAP['buz:POS'] = {
  pos: cadToWorld(-2.0, -22.0, 22.5),
  short: '부저 (+)',
  main: '12mm 부저 빨간선 (+)',
  sub: '후면 하단 사운드 홀 위',
};
PIN_MAP['buz:NEG'] = {
  pos: cadToWorld(2.0, -22.0, 22.5),
  short: '부저 (-)',
  main: '12mm 부저 검은선 (-)',
  sub: '후면 하단 사운드 홀 위',
};

// AAA 3구 배터리 홀더 (4.5V): 후면 중앙 (0, +0.8, z=19.7)
PIN_MAP['bat:POS'] = {
  pos: cadToWorld(-22.0, -14.5, 16.0),
  short: 'AAA +4.5V',
  main: 'AAA 3구 홀더 빨간선 (+4.5V)',
  sub: '반드시 ESP32 5V 핀에 연결',
};
PIN_MAP['bat:NEG'] = {
  pos: cadToWorld(-18.0, -14.5, 16.0),
  short: 'AAA GND',
  main: 'AAA 3구 홀더 검은선 (GND)',
  sub: '공통 접지',
};

export function koriPinPos(id) {
  return PIN_MAP[id]?.pos || [0, KORI_Y, 0];
}

export function koriHoleLabel(id, note) {
  const p = PIN_MAP[id];
  if (!p) return { short: id, main: id, sub: note || '' };
  return { short: p.short, main: p.main, sub: note || p.sub };
}

// ----------------------------------------------------------------------------
// 2. 전체 배선 20가닥 (시야 가림 없이 배선 먼저 완료 후 배터리 연결!)
// ----------------------------------------------------------------------------
export const KORI_WIRES = [
  // 1. 1.54" ST7789 디스플레이 (8선)
  { id: 1, group: '1. 1.54" ST7789 화면', color: 'black', type: '직결 납땜', from: 'lcd:GND', to: 'esp:GND', lift: 2.5 },
  { id: 2, group: '1. 1.54" ST7789 화면', color: 'red', type: '직결 납땜', from: 'lcd:VCC', to: 'esp:3V3', lift: 2.8 },
  { id: 3, group: '1. 1.54" ST7789 화면', color: 'yellow', type: '직결 납땜', from: 'lcd:SCL', to: 'esp:GPIO4', lift: 2.6 },
  { id: 4, group: '1. 1.54" ST7789 화면', color: 'green', type: '직결 납땜', from: 'lcd:SDA', to: 'esp:GPIO6', lift: 2.6 },
  { id: 5, group: '1. 1.54" ST7789 화면', color: 'blue', type: '직결 납땜', from: 'lcd:RES', to: 'esp:GPIO10', lift: 2.8 },
  { id: 6, group: '1. 1.54" ST7789 화면', color: 'purple', type: '직결 납땜', from: 'lcd:DC', to: 'esp:GPIO7', lift: 2.4 },
  { id: 7, group: '1. 1.54" ST7789 화면', color: 'white', type: '직결 납땜', from: 'lcd:CS', to: 'esp:GPIO5', lift: 2.4 },
  { id: 8, group: '1. 1.54" ST7789 화면', color: 'orange', type: '직결 납땜', from: 'lcd:BLK', to: 'esp:GPIO8', lift: 3.0 },

  // 2. MPU-6050 센서 (4선)
  { id: 9, group: '2. MPU-6050 모션 센서', color: 'red', type: '직결 납땜', from: 'mpu:VCC', to: 'esp:3V3', lift: 3.2 },
  { id: 10, group: '2. MPU-6050 모션 센서', color: 'black', type: '직결 납땜', from: 'mpu:GND', to: 'esp:GND', lift: 3.0 },
  { id: 11, group: '2. MPU-6050 모션 센서', color: 'yellow', type: '직결 납땜', from: 'mpu:SCL', to: 'esp:GPIO21', lift: 2.5 },
  { id: 12, group: '2. MPU-6050 모션 센서', color: 'green', type: '직결 납땜', from: 'mpu:SDA', to: 'esp:GPIO20', lift: 2.5 },

  // 3. 전면 12×12mm 버튼 3개 (신호 3선 + 공통 GND)
  { id: 13, group: '3. 전면 버튼 3개', color: 'blue', type: '직결 납땜', from: 'btnA:SIG', to: 'esp:GPIO0', lift: 2.6 },
  { id: 14, group: '3. 전면 버튼 3개', color: 'white', type: '직결 납땜', from: 'btnB:SIG', to: 'esp:GPIO1', lift: 3.0 },
  { id: 15, group: '3. 전면 버튼 3개', color: 'orange', type: '직결 납땜', from: 'btnC:SIG', to: 'esp:GPIO2', lift: 3.2 },
  { id: 16, group: '3. 전면 버튼 3개', color: 'brown', type: '공통 GND', from: 'btnB:GND', to: 'esp:GND', lift: 3.5 },

  // 4. 12mm 압전 부저 (2선)
  { id: 17, group: '4. 12mm 압전 부저', color: 'purple', type: '직결 납땜', from: 'buz:POS', to: 'esp:GPIO3', lift: 3.5 },
  { id: 18, group: '4. 12mm 압전 부저', color: 'black', type: '직결 납땜', from: 'buz:NEG', to: 'esp:GND', lift: 3.2 },

  // 5. 배터리 전원 (AAA 4.5V -> 5V, 마지막에 연결)
  { id: 19, group: '5. 배터리 전원 (4.5V)', color: 'red', type: '직결 납땜', from: 'bat:POS', to: 'esp:5V', lift: 3.5 },
  { id: 20, group: '5. 배터리 전원 (4.5V)', color: 'black', type: '직결 납땜', from: 'bat:NEG', to: 'esp:GND', lift: 3.0 },
];

// 카메라 프리셋
const CAM_FRONT = { pos: [0, 96, 62], target: [0, KORI_Y + 4, 0] };
const CAM_BACK = { pos: [0, -56, 58], target: [0, KORI_Y - 2, 0] };
const CAM_BACK_TOP = { pos: [-8, -50, -34], target: [-4, KORI_Y + 2, -14] };
const CAM_BACK_MID = { pos: [4, -48, 22], target: [0, KORI_Y + 2, 0] };
const CAM_BACK_BOT = { pos: [0, -48, 46], target: [0, KORI_Y, 18] };

function wireStep(w) {
  const isPower = w.id === 19;
  const isBlk = w.id === 8;
  const isBtnB = w.id === 14;
  const isBtnGnd = w.id === 16;
  const isBuz = w.id === 17;

  let cam = CAM_BACK_MID;
  if (w.id >= 1 && w.id <= 8) cam = CAM_BACK_TOP;
  else if (w.id >= 13 && w.id <= 18) cam = CAM_BACK_BOT;
  else if (w.id >= 19) cam = CAM_BACK;

  let desc = `${koriHoleLabel(w.from).main}에서 ${koriHoleLabel(w.to).main}로 연결해요.`;
  let tip = '납땜 후 전선이 들뜨지 않게 테이프로 정리하면 나중에 케이스에 넣기 쉬워요.';
  let warn = false;

  if (isPower) {
    desc = 'AAA 3구 홀더 빨간선(+4.5V)을 ESP32-C3의 5V 핀에 납땜해요.';
    tip = '절대 3.3V 핀에 연결하지 마세요! 또한 USB-C로 펌웨어를 올릴 때는 반드시 배터리를 빼두세요.';
    warn = true;
  } else if (isBlk) {
    desc = '디스플레이 백라이트(BLK)를 GPIO 8에 연결해요.';
    tip = 'GPIO 8에 연결하면 Deep Sleep 진입 시 백라이트까지 완전히 꺼서 AAA 배터리가 훨씬 오래가요.';
  } else if (isBtnB) {
    desc = '가운데 버튼(B)을 GPIO 1에 연결해요.';
    tip = 'ESP32-C3는 GPIO 0~5번 핀이 Deep Sleep 깨우기를 지원해 전원 버튼 겸용으로 완벽해요.';
  } else if (isBtnGnd) {
    desc = '버튼 A·B·C의 나머지 대각선 다리 3개를 하나로 묶어 ESP32 GND에 연결해요.';
    tip = '버튼 3개의 GND를 짧은 선으로 서로 이어준 뒤 한 가닥만 보드 GND로 보내면 깔끔해요.';
  } else if (isBuz) {
    desc = '12mm 압전 부저 빨간선(+)을 GPIO 3에 연결해요.';
    tip = '중간에 100Ω 저항을 직렬로 넣어주면 GPIO 핀 보호에 더욱 안전해요.';
  }

  return {
    kind: 'wire',
    wire: w,
    group: w.group,
    title: `${koriHoleLabel(w.from).short} → ${koriHoleLabel(w.to).short}`,
    desc,
    tip,
    warn,
    cam,
  };
}

// ----------------------------------------------------------------------------
// 3. 단계별 조립 + 배선 시나리오 (총 28단계: 배선 완료 후 케이스 조립!)
// ----------------------------------------------------------------------------
export const KORI_STEPS = [
  // 핵심 부품 배치 (1~5 — 케이스/배터리 없이 100% 탁 트인 상태에서 배선 준비)
  {
    kind: 'part',
    partId: 'lcd',
    group: '0. 핵심 부품 배치 (배선 전)',
    title: '1.54" ST7789 디스플레이 준비',
    desc: '먼저 케이스에 넣기 전에 부품을 책상 위에 배치해 배선해요. 디스플레이 뒷면에 캡톤/절연 테이프를 붙여 쇼트를 방지합니다.',
    tip: '케이스에 넣기 전에 모든 납땜과 동작 테스트를 끝내는 것이 훨씬 안전하고 편해요.',
    cam: CAM_BACK_TOP,
  },
  {
    kind: 'part',
    partId: 'buttons',
    group: '0. 핵심 부품 배치 (배선 전)',
    title: '12×12mm 택트 스위치 3개 + 버튼 캡 준비',
    desc: '12×12×7.3mm 스위치에서 기본 컬러 캡을 빼고 3D 출력 버튼 캡을 끼워둡니다. 다리는 대각선 2개만 남기고 접어주세요.',
    tip: '노란 사각 기둥(3.8mm)에 3D 버튼 캡 바닥 홈(4.1mm)이 그대로 끼워집니다.',
    cam: { pos: [0, -52, 48], target: [0, KORI_Y + 4, 20] },
  },
  {
    kind: 'part',
    partId: 'esp32',
    group: '0. 핵심 부품 배치 (배선 전)',
    title: 'ESP32-C3 SuperMini 배치 (좌측)',
    desc: '절연 처리한 디스플레이 뒷면 왼쪽에 ESP32-C3 SuperMini를 양면 폼테이프로 고정해요.',
    tip: '내부 Z 여유가 6.4mm이므로 핀헤더 소켓 대신 28~30AWG 실리콘 전선으로 직결 납땜해 주세요.',
    cam: CAM_BACK_MID,
  },
  {
    kind: 'part',
    partId: 'mpu6050',
    group: '0. 핵심 부품 배치 (배선 전)',
    title: 'MPU-6050 모션 센서 배치 (우측)',
    desc: 'ESP32-C3 바로 오른쪽 나란한 위치에 MPU-6050 센서를 고정해요.',
    tip: '두 보드를 나란히 두면 6.4mm 공간 안에 겹치지 않고 깔끔하게 들어가요.',
    cam: CAM_BACK_MID,
  },
  {
    kind: 'part',
    partId: 'buzzer',
    group: '0. 핵심 부품 배치 (배선 전)',
    title: '12mm 압전 세라믹 부저 배치',
    desc: '하단 중앙에 12mm 압전 부저를 배치해요. 나중에 후면 케이스 하단 사운드 홀 바로 위에 안착됩니다.',
    tip: '노란 황동판이 바깥(사운드 홀 쪽)을 향하게 놓으면 소리가 훨씬 또렷하게 들려요.',
    cam: CAM_BACK_BOT,
  },

  // 배선 1~18 (화면 + 센서 + 버튼 + 부저 — 가림 없이 100% 선명!)
  ...KORI_WIRES.slice(0, 18).map(wireStep),

  // 배터리 홀더 배치 + 전원 2선 연결 (19~20)
  {
    kind: 'part',
    partId: 'battery',
    group: '5. 배터리 전원 (4.5V)',
    title: 'AAA 3구 배터리 홀더 (4.5V) 배치',
    desc: '신호 배선이 끝났으니 이제 AAA 3구 배터리 홀더(50.43×35.22mm)를 보드 뒤쪽에 배치해요.',
    tip: '전선은 하단 노치로 빼서 ESP32-C3 5V·GND 핀으로 연결합니다.',
    cam: CAM_BACK,
  },
  ...KORI_WIRES.slice(18).map(wireStep),

  // 마지막: 케이스에 수납 및 조립 (반투명 쉘)
  {
    kind: 'part',
    partId: 'frontShell',
    group: '6. 케이스 수납 및 마감',
    title: '전면 케이스에 배선 조립체 안착',
    desc: '전원 테스트가 끝나면 배선된 화면·버튼·보드를 전면 케이스 가이드 레일과 버튼 구멍에 맞춰 그대로 얹어줍니다.',
    tip: '버튼 캡 플랜지가 전면 케이스 안쪽에 걸려 빠지지 않고 깔끔하게 자리 잡아요.',
    cam: CAM_FRONT,
  },
  {
    kind: 'part',
    partId: 'backShell',
    group: '6. 케이스 수납 및 마감',
    title: '후면 케이스 닫고 M2 나사 4개 체결',
    desc: '전·후면 2.0mm 단차를 맞춰 닫고, 후면 4코너에 짧은 M2 나사(M2×10~12mm) 4개를 조인 뒤 배터리 커버를 닫으면 완성!',
    tip: '배터리 교체 시 나사를 풀 필요 없이 후면 배터리 커버만 손톱 홈으로 열어 교체할 수 있어요.',
    cam: { pos: [54, 48, 66], target: [0, KORI_Y, 0] },
  },
];
