// Dados de gameplay (data-driven). Adicionar uma arma/dificuldade/perfil = adicionar um objeto aqui.
// Todos os valores são exclusivamente de balanceamento de jogo.

export const WEAPONS = {
  knife: {
    id: 'knife', name: 'Faca Tática TS-1', slot: 3, category: 'melee',
    damage: 40, rpm: 110, magSize: Infinity, reserve: Infinity, reloadTime: 0,
    auto: true, range: 1.9, headMult: 1.5, armorPen: 0.85,
    moveSpeed: 1.0, equipTime: 0.35, price: 0,
  },
  pistol: {
    id: 'pistol', name: 'K-17 Sentinel', slot: 2, category: 'pistol',
    damage: 32, rpm: 380, magSize: 12, reserve: 48, reloadTime: 2.0,
    auto: false, pellets: 1, range: 60, falloff: 0.82, headMult: 4.0, armorPen: 0.5,
    spreadBase: 0.010, spreadMove: 0.045, spreadJump: 0.12, spreadCrouch: 0.7,
    spreadPerShot: 0.018, spreadRecover: 0.10, maxSpread: 0.07,
    recoil: { pitch: 0.022, yaw: 0.006, recover: 7 },
    moveSpeed: 0.98, equipTime: 0.45, price: 200,
    sound: { base: 520, body: 0.9, crack: 0.8, tail: 0.25, low: 110 },
  },
  rifle: {
    id: 'rifle', name: 'AR-7 Vanguard', slot: 1, category: 'rifle',
    damage: 35, rpm: 600, magSize: 30, reserve: 90, reloadTime: 2.45,
    auto: true, pellets: 1, range: 120, falloff: 0.97, headMult: 4.0, armorPen: 0.78,
    spreadBase: 0.004, spreadMove: 0.07, spreadJump: 0.18, spreadCrouch: 0.75,
    spreadPerShot: 0.006, spreadRecover: 0.09, maxSpread: 0.05,
    // padrão de recuo (pitch, yaw) por disparo — sobe e depois desvia para os lados
    recoilPattern: [
      [0.012, 0], [0.014, 0.001], [0.016, -0.001], [0.018, 0.002], [0.018, 0.003],
      [0.016, 0.004], [0.014, 0.006], [0.010, 0.007], [0.008, 0.005], [0.006, -0.004],
      [0.005, -0.008], [0.004, -0.009], [0.004, -0.007], [0.003, -0.004], [0.003, 0.004],
      [0.003, 0.008], [0.003, 0.009], [0.003, 0.006], [0.003, -0.003], [0.003, -0.007],
    ],
    recoil: { pitch: 0.012, yaw: 0.004, recover: 5 },
    moveSpeed: 0.9, equipTime: 0.6, price: 2700,
    sound: { base: 380, body: 1.1, crack: 1.0, tail: 0.35, low: 85 },
  },
  sniper: {
    id: 'sniper', name: 'LR-50 Longbow', slot: 1, category: 'sniper',
    damage: 112, rpm: 42, magSize: 5, reserve: 20, reloadTime: 3.5,
    auto: false, pellets: 1, range: 200, falloff: 0.99, headMult: 3.0, armorPen: 0.97,
    spreadBase: 0.0006, spreadUnscoped: 0.085, spreadMove: 0.11, spreadJump: 0.25, spreadCrouch: 0.8,
    spreadPerShot: 0.03, spreadRecover: 0.25, maxSpread: 0.15,
    recoil: { pitch: 0.06, yaw: 0.01, recover: 3 },
    scope: { fov: 18, moveMult: 0.6 },
    moveSpeed: 0.82, equipTime: 0.9, price: 4750,
    sound: { base: 240, body: 1.5, crack: 1.4, tail: 0.6, low: 60 },
  },
};

export const ARMOR = { vestPrice: 650, helmetPrice: 350, armorMax: 100, absorb: 0.5 };

// 7 dificuldades. reaction em segundos, aimError em radianos.
export const DIFFICULTIES = [
  { level: 1, name: 'Recruta',  reaction: 0.95, aimError: 0.10,  turnRate: 2.4, recoilControl: 0.15, fov: 90,  hearing: 0.55, memory: 2.0, aggression: 0.35, decision: 0.75, mistakes: 0.35, coordination: 0.0 },
  { level: 2, name: 'Fácil',    reaction: 0.72, aimError: 0.07,  turnRate: 3.2, recoilControl: 0.3,  fov: 95,  hearing: 0.7,  memory: 3.0, aggression: 0.45, decision: 0.6,  mistakes: 0.25, coordination: 0.2 },
  { level: 3, name: 'Normal',   reaction: 0.52, aimError: 0.045, turnRate: 4.5, recoilControl: 0.5,  fov: 105, hearing: 0.85, memory: 4.0, aggression: 0.5,  decision: 0.45, mistakes: 0.16, coordination: 0.4 },
  { level: 4, name: 'Difícil',  reaction: 0.40, aimError: 0.032, turnRate: 6.0, recoilControl: 0.65, fov: 110, hearing: 1.0,  memory: 5.0, aggression: 0.55, decision: 0.35, mistakes: 0.10, coordination: 0.6 },
  { level: 5, name: 'Veterano', reaction: 0.31, aimError: 0.022, turnRate: 7.5, recoilControl: 0.78, fov: 115, hearing: 1.1,  memory: 6.0, aggression: 0.6,  decision: 0.28, mistakes: 0.06, coordination: 0.8 },
  { level: 6, name: 'Elite',    reaction: 0.24, aimError: 0.015, turnRate: 9.0, recoilControl: 0.88, fov: 120, hearing: 1.2,  memory: 7.0, aggression: 0.65, decision: 0.2,  mistakes: 0.03, coordination: 0.9 },
  { level: 7, name: 'Lendário', reaction: 0.18, aimError: 0.010, turnRate: 11,  recoilControl: 0.95, fov: 125, hearing: 1.3,  memory: 8.0, aggression: 0.7,  decision: 0.15, mistakes: 0.015, coordination: 1.0 },
];

// Personalidades modulam a dificuldade base.
export const PERSONALITIES = {
  agressivo:  { label: 'Agressivo',  aggression: +0.3, retreatHp: 10, prefer: 'rifle',  peek: 1.4, coverBias: 0.5 },
  defensivo:  { label: 'Defensivo',  aggression: -0.25, retreatHp: 45, prefer: 'rifle', peek: 0.7, coverBias: 1.6 },
  cauteloso:  { label: 'Cauteloso',  aggression: -0.15, retreatHp: 40, prefer: 'rifle', peek: 0.8, coverBias: 1.3 },
  impulsivo:  { label: 'Impulsivo',  aggression: +0.4, retreatHp: 0,  prefer: 'rifle',  peek: 1.6, coverBias: 0.3 },
  precisao:   { label: 'Especialista em precisão', aggression: -0.1, retreatHp: 35, prefer: 'sniper', peek: 0.9, coverBias: 1.2 },
  lider:      { label: 'Líder',      aggression: +0.1, retreatHp: 25, prefer: 'rifle',  peek: 1.0, coverBias: 1.0 },
  equilibrado:{ label: 'Equilibrado',aggression: 0,    retreatHp: 25, prefer: 'rifle',  peek: 1.0, coverBias: 1.0 },
};

export const BOT_NAMES = [
  'Falcão', 'Vega', 'Rasputin', 'Kodiak', 'Sombra', 'Brasa', 'Orion', 'Tundra', 'Navalha', 'Cobalto',
  'Garra', 'Pardal', 'Íris', 'Zeca', 'Lince', 'Granito', 'Atlas', 'Nômade', 'Ferro', 'Pólvora',
];

export const MODE_DEFAULTS = {
  roundsToWin: 5,
  freezeTime: 5,
  roundTime: 115,
  roundEndDelay: 5,
  startHealth: 100,
  startArmor: 100,
  friendlyFire: false,
};

export const PLAYER = {
  walkSpeed: 5.4,      // velocidade padrão
  quietSpeed: 2.7,     // Shift: caminhar silenciosamente
  crouchSpeed: 1.9,
  accelGround: 60, decelGround: 48, accelAir: 9,
  jumpVelocity: 5.6, gravity: 16,
  radius: 0.36, height: 1.8, crouchHeight: 1.2, eyeOffset: 0.12,
  stepHeight: 0.42,
};

export const TEAMS = { atk: { id: 'atk', name: 'Atacantes', color: 0xc8843a }, def: { id: 'def', name: 'Defensores', color: 0x3f6fae } };
