// Dados de gameplay (data-driven). Adicionar uma arma/dificuldade/perfil = adicionar um objeto aqui.
// Todos os valores são exclusivamente de balanceamento de jogo.

// Padrões por categoria; cada arma só declara o que muda. Valores apenas de balanceamento de jogo.
const CAT = {
  pistol: { slot: 2, auto: false, pellets: 1, range: 60, falloff: 0.82, headMult: 4.0, armorPen: 0.5, spreadBase: 0.010, spreadMove: 0.045, spreadJump: 0.12, spreadCrouch: 0.7, spreadPerShot: 0.018, spreadRecover: 0.10, maxSpread: 0.07, moveSpeed: 0.98, equipTime: 0.45, killReward: 300 },
  smg:    { slot: 1, auto: true, pellets: 1, range: 60, falloff: 0.84, headMult: 4.0, armorPen: 0.6, spreadBase: 0.008, spreadMove: 0.035, spreadJump: 0.14, spreadCrouch: 0.8, spreadPerShot: 0.005, spreadRecover: 0.08, maxSpread: 0.05, moveSpeed: 0.96, equipTime: 0.5, killReward: 600 },
  shotgun:{ slot: 1, auto: false, pellets: 9, range: 30, falloff: 0.55, headMult: 2.0, armorPen: 0.5, spreadBase: 0.05, spreadMove: 0.02, spreadJump: 0.08, spreadCrouch: 0.9, spreadPerShot: 0.0, spreadRecover: 0.1, maxSpread: 0.05, moveSpeed: 0.9, equipTime: 0.7, killReward: 900, perShellReload: true },
  rifle:  { slot: 1, auto: true, pellets: 1, range: 120, falloff: 0.97, headMult: 4.0, armorPen: 0.78, spreadBase: 0.004, spreadMove: 0.07, spreadJump: 0.18, spreadCrouch: 0.75, spreadPerShot: 0.006, spreadRecover: 0.09, maxSpread: 0.05, moveSpeed: 0.9, equipTime: 0.6, killReward: 300 },
  sniper: { slot: 1, auto: false, pellets: 1, range: 200, falloff: 0.99, headMult: 3.0, armorPen: 0.97, spreadBase: 0.0006, spreadUnscoped: 0.085, spreadMove: 0.11, spreadJump: 0.25, spreadCrouch: 0.8, spreadPerShot: 0.03, spreadRecover: 0.25, maxSpread: 0.15, moveSpeed: 0.82, equipTime: 0.9, killReward: 100 },
  special:{ slot: 1, auto: false, pellets: 1, range: 200, falloff: 1, headMult: 2.5, armorPen: 0.7, spreadBase: 0.002, spreadMove: 0.03, spreadJump: 0.1, spreadCrouch: 0.8, spreadPerShot: 0.004, spreadRecover: 0.2, maxSpread: 0.03, moveSpeed: 0.92, equipTime: 0.7, killReward: 600 },
  heavy:  { slot: 1, auto: true, pellets: 1, range: 110, falloff: 0.97, headMult: 4.0, armorPen: 0.75, spreadBase: 0.009, spreadMove: 0.09, spreadJump: 0.2, spreadCrouch: 0.6, spreadPerShot: 0.004, spreadRecover: 0.1, maxSpread: 0.06, moveSpeed: 0.78, equipTime: 1.0, killReward: 300 },
};
const RIFLE_PATTERN = [
  [0.012, 0], [0.014, 0.001], [0.016, -0.001], [0.018, 0.002], [0.018, 0.003], [0.016, 0.004], [0.014, 0.006], [0.010, 0.007], [0.008, 0.005], [0.006, -0.004],
  [0.005, -0.008], [0.004, -0.009], [0.004, -0.007], [0.003, -0.004], [0.003, 0.004], [0.003, 0.008], [0.003, 0.009], [0.003, 0.006], [0.003, -0.003], [0.003, -0.007],
];
const scalePattern = (k, yawK = k) => RIFLE_PATTERN.map(([p, y]) => [p * k, y * yawK]);
const W = (id, category, o) => ({ id, category, ...CAT[category], ...o });

export const WEAPONS = {
  knife: { id: 'knife', name: 'Faca Tática TS-1', slot: 3, category: 'melee', damage: 40, rpm: 110, magSize: Infinity, reserve: Infinity, reloadTime: 0, auto: true, range: 1.9, headMult: 1.5, armorPen: 0.85, moveSpeed: 1.0, equipTime: 0.35, price: 0, killReward: 1500 },
  // ---- pistolas ----
  pistol: W('pistol', 'pistol', { name: 'K-17 Sentinel', desc: 'Pistola padrão, equilibrada', damage: 32, rpm: 380, magSize: 12, reserve: 48, reloadTime: 2.0, recoil: { pitch: 0.022, yaw: 0.006, recover: 7 }, price: 200, sound: { base: 520, body: 0.9, crack: 0.8, tail: 0.25, low: 110 }, model: { kind: 'pistol' } }),
  p9: W('p9', 'pistol', { name: 'P-9 Warden', desc: 'Precisa e com bom pente, menos dano', damage: 29, rpm: 400, magSize: 15, reserve: 45, reloadTime: 2.1, spreadBase: 0.007, spreadPerShot: 0.014, recoil: { pitch: 0.018, yaw: 0.005, recover: 8 }, price: 300, sound: { base: 560, body: 0.85, crack: 0.75, tail: 0.22, low: 115 }, model: { kind: 'pistol', color: 'olive', long: 0.02 } }),
  magnum: W('magnum', 'pistol', { name: 'R-50 Magnum', desc: 'Pistola pesada: mata com um tiro na cabeça', damage: 62, rpm: 267, magSize: 7, reserve: 35, reloadTime: 2.2, armorPen: 0.93, falloff: 0.92, spreadBase: 0.012, spreadPerShot: 0.05, maxSpread: 0.11, spreadMove: 0.08, recoil: { pitch: 0.06, yaw: 0.015, recover: 4 }, moveSpeed: 0.92, price: 700, sound: { base: 330, body: 1.3, crack: 1.2, tail: 0.5, low: 70 }, model: { kind: 'pistol', color: 'steel', long: 0.07, big: 1.25 } }),
  mpistol: W('mpistol', 'pistol', { name: 'M-18 Tormenta', desc: 'Pistola automática, rajada rápida', damage: 24, rpm: 900, auto: true, magSize: 20, reserve: 60, reloadTime: 2.2, spreadBase: 0.014, spreadPerShot: 0.01, maxSpread: 0.07, recoil: { pitch: 0.014, yaw: 0.01, recover: 7 }, price: 500, sound: { base: 600, body: 0.8, crack: 0.7, tail: 0.2, low: 120 }, model: { kind: 'pistol', color: 'fde', extMag: true } }),
  // ---- submetralhadoras ----
  smg_u45: W('smg_u45', 'smg', { name: 'U-45 Ursa', desc: 'SMG de calibre grosso, boa contra colete', damage: 35, rpm: 666, magSize: 25, reserve: 100, reloadTime: 3.0, armorPen: 0.65, recoilPattern: scalePattern(0.75), recoil: { pitch: 0.01, yaw: 0.004, recover: 6 }, price: 1200, sound: { base: 430, body: 1.0, crack: 0.8, tail: 0.3, low: 90 }, model: { kind: 'smg', color: 'polymer', stock: 'fold' } }),
  smg_v9: W('smg_v9', 'smg', { name: 'V-9 Viper', desc: 'SMG clássica, controlável e móvel', damage: 27, rpm: 800, magSize: 30, reserve: 120, reloadTime: 2.6, recoilPattern: scalePattern(0.55), recoil: { pitch: 0.008, yaw: 0.003, recover: 7 }, price: 1250, sound: { base: 500, body: 0.85, crack: 0.7, tail: 0.25, low: 100 }, model: { kind: 'smg', color: 'polymer', curved: true } }),
  smg_k90: W('smg_k90', 'smg', { name: 'K-90 Kestrel', desc: 'Pente de 50, cadência altíssima', damage: 26, rpm: 860, magSize: 50, reserve: 100, reloadTime: 3.3, recoilPattern: scalePattern(0.5), recoil: { pitch: 0.007, yaw: 0.003, recover: 7 }, price: 2350, sound: { base: 520, body: 0.85, crack: 0.75, tail: 0.25, low: 100 }, model: { kind: 'smg', color: 'olive', bullpup: true } }),
  // ---- escopetas ----
  shot_s12: W('shot_s12', 'shotgun', { name: 'S-12 Breacher', desc: 'Escopeta de bomba: devastadora de perto', damage: 26, rpm: 68, magSize: 8, reserve: 32, reloadTime: 0.5, recoil: { pitch: 0.05, yaw: 0.01, recover: 5 }, price: 1050, sound: { base: 260, body: 1.4, crack: 0.6, tail: 0.5, low: 65 }, model: { kind: 'shotgun', color: 'wood', pump: true } }),
  shot_a8: W('shot_a8', 'shotgun', { name: 'A-8 Tempest', desc: 'Escopeta semiautomática, menos pellets', damage: 20, pellets: 7, rpm: 240, magSize: 7, reserve: 32, reloadTime: 0.45, recoil: { pitch: 0.04, yaw: 0.012, recover: 6 }, price: 2000, sound: { base: 280, body: 1.3, crack: 0.6, tail: 0.45, low: 70 }, model: { kind: 'shotgun', color: 'polymer' } }),
  // ---- fuzis ----
  f2: W('f2', 'rifle', { name: 'F-2 Falcon', desc: 'Fuzil barato, pente de 25', damage: 30, rpm: 666, magSize: 25, reserve: 90, reloadTime: 2.3, spreadBase: 0.006, recoilPattern: scalePattern(0.8), recoil: { pitch: 0.011, yaw: 0.004, recover: 6 }, price: 2050, sound: { base: 400, body: 1.0, crack: 0.9, tail: 0.3, low: 90 }, model: { kind: 'rifle', color: 'polymer', short: true } }),
  k47: W('k47', 'rifle', { name: 'K-47 Ravager', desc: 'Fuzil potente: 1 tiro na cabeça mesmo com capacete', damage: 36, rpm: 600, magSize: 30, reserve: 90, reloadTime: 2.5, headMult: 4.0, armorPen: 0.775, spreadBase: 0.005, recoilPattern: scalePattern(2.0, 2.6), recoil: { pitch: 0.026, yaw: 0.01, recover: 4 }, kickShake: 0.5, price: 2700, sound: { base: 340, body: 1.2, crack: 1.1, tail: 0.4, low: 78 }, model: { kind: 'rifle', color: 'wood', ak: true } }),
  rifle: W('rifle', 'rifle', { name: 'AR-7 Vanguard', desc: 'Fuzil preciso com mira holográfica', damage: 35, rpm: 600, magSize: 30, reserve: 90, reloadTime: 2.45, recoilPattern: RIFLE_PATTERN, recoil: { pitch: 0.012, yaw: 0.004, recover: 5 }, price: 2900, sound: { base: 380, body: 1.1, crack: 1.0, tail: 0.35, low: 85 }, model: { kind: 'rifle', color: 'fde' } }),
  g3: W('g3', 'rifle', { name: 'G-3 Bastion', desc: 'Fuzil com luneta de 2x', damage: 34, rpm: 600, magSize: 30, reserve: 90, reloadTime: 2.6, spreadBase: 0.003, recoilPattern: scalePattern(0.9), recoil: { pitch: 0.011, yaw: 0.004, recover: 5 }, scope: { fov: 42, moveMult: 0.75, overlay: 'dot' }, price: 3300, sound: { base: 370, body: 1.1, crack: 1.0, tail: 0.35, low: 82 }, model: { kind: 'rifle', color: 'olive', bullpup: true, scope: true } }),
  // ---- snipers ----
  scout: W('scout', 'sniper', { name: 'S-08 Pardal', desc: 'Sniper leve: atira em movimento e é barata', damage: 88, rpm: 48, magSize: 10, reserve: 90, reloadTime: 2.9, armorPen: 0.85, spreadUnscoped: 0.05, spreadMove: 0.06, moveSpeed: 0.95, recoil: { pitch: 0.04, yaw: 0.01, recover: 4 }, scope: { fov: 30, fov2: 12, moveMult: 0.8 }, price: 1700, killReward: 300, sound: { base: 290, body: 1.25, crack: 1.3, tail: 0.5, low: 70 }, model: { kind: 'sniper', color: 'polymer', light: true } }),
  sniper: W('sniper', 'sniper', { name: 'LR-50 Longbow', desc: 'Sniper pesada: 1 tiro no peito', damage: 112, rpm: 42, magSize: 5, reserve: 20, reloadTime: 3.5, recoil: { pitch: 0.06, yaw: 0.01, recover: 3 }, scope: { fov: 25, fov2: 9, moveMult: 0.6 }, price: 4750, sound: { base: 240, body: 1.5, crack: 1.4, tail: 0.6, low: 60 }, model: { kind: 'sniper', color: 'olive' } }),
  // ---- especiais (projéteis reais: queda, tempo de voo) ----
  bow: W('bow', 'special', { name: 'Arco Recurvo Ventania', desc: 'Segure para puxar a corda; silencioso; 1 flecha na cabeça mata', projectile: 'arrow', draw: 0.9, damage: 100, rpm: 70, magSize: 1, reserve: 16, reloadTime: 0.55, speedMin: 22, speedMax: 68, recoil: { pitch: 0.008, yaw: 0, recover: 5 }, moveSpeed: 0.96, price: 1500, silent: true, killReward: 900, sound: null, model: { kind: 'bow' } }),
  xbow: W('xbow', 'special', { name: 'Besta de Repetição Gralha', desc: 'Besta automática: dispara virotes em sequência', projectile: 'bolt', damage: 48, rpm: 220, auto: true, magSize: 10, reserve: 30, reloadTime: 3.0, speedMax: 58, headMult: 3.0, recoil: { pitch: 0.012, yaw: 0.004, recover: 6 }, price: 2200, silent: true, killReward: 600, sound: null, model: { kind: 'xbow' } }),
  gl: W('gl', 'special', { name: 'Lança-granadas Trovão', desc: 'Granada explode no impacto (dano em área); 6 tiros', projectile: 'gl', damage: 95, radius: 5.5, rpm: 90, magSize: 6, reserve: 6, reloadTime: 4.2, speedMax: 30, recoil: { pitch: 0.05, yaw: 0.01, recover: 4 }, moveSpeed: 0.85, equipTime: 0.9, price: 4000, killReward: 300, sound: { base: 160, body: 1.6, crack: 0.2, tail: 0.5, low: 50 }, model: { kind: 'gl' } }),
  // ---- metralhadora ----
  lmg: W('lmg', 'heavy', { name: 'M-60 Juggernaut', desc: 'Metralhadora: 100 balas, lenta para recarregar', damage: 32, rpm: 750, magSize: 100, reserve: 200, reloadTime: 5.7, recoilPattern: scalePattern(0.8, 1.6), recoil: { pitch: 0.012, yaw: 0.006, recover: 4 }, price: 5200, sound: { base: 350, body: 1.25, crack: 1.0, tail: 0.45, low: 72 }, model: { kind: 'lmg', color: 'polymer' } }),
};

// Modelos de faca (tecla 3) — cosméticos: mesmo dano e alcance; escolha livre e salva no perfil.
export const KNIVES = {
  tactical: { id: 'tactical', name: 'Faca Tática TS-1', desc: 'Lâmina reta com serrilha, cabo emborrachado' },
  karambit: { id: 'karambit', name: 'Karambit Garra', desc: 'Lâmina curva em gancho com anel no cabo' },
  bayonet:  { id: 'bayonet', name: 'Baioneta B-9', desc: 'Lâmina longa com guarda e sulco central' },
  butterfly:{ id: 'butterfly', name: 'Canivete Borboleta', desc: 'Dois cabos que giram em volta da lâmina' },
  machete:  { id: 'machete', name: 'Facão Sertão', desc: 'Lâmina larga e comprida, cabo de madeira' },
};

// Facas de arremesso (tecla 5): projétil com queda; mata com um acerto na cabeça; pode ser recuperada no chão/parede.
export const THROW_KNIFE = { id: 'tknife', name: 'Facas de arremesso', desc: 'Pacote com 3 facas; 1 acerto mata; recupere-as depois', price: 300, packSize: 3, max: 5, damage: 250, headMult: 1, speed: 26, rpm: 80, killReward: 1500 };

// Granadas (slot 4). maxEach: limite por tipo; o total de granadas é limitado em ECONOMY.maxGrenades.
export const GRENADES = {
  he:      { id: 'he', name: 'Granada HE', desc: 'Explode após 1,6 s: dano em área', price: 300, maxEach: 1, fuse: 1.6, damage: 98, radius: 7.5, killReward: 300 },
  flash:   { id: 'flash', name: 'Flashbang', desc: 'Cega quem estiver olhando', price: 200, maxEach: 2, fuse: 1.5, radius: 22 },
  smoke:   { id: 'smoke', name: 'Fumaça', desc: 'Bloqueia a visão por 18 s', price: 300, maxEach: 1, fuse: 1.2, radius: 4.2, duration: 18 },
  molotov: { id: 'molotov', name: 'Incendiária', desc: 'Fogo no chão por 7 s; fumaça apaga', price: 500, maxEach: 1, fuse: 2.0, radius: 3.0, duration: 7, dps: 32, killReward: 300 },
  decoy:   { id: 'decoy', name: 'Chamariz', desc: 'Simula tiros para enganar os inimigos', price: 50, maxEach: 1, fuse: 1.2, duration: 12 },
};

export const ECONOMY = {
  start: 800, max: 16000, winReward: 3250, lossBase: 1400, lossStep: 500, lossMax: 3400, timeoutLossDef: 0,
  buyTime: 20,               // segundos de compra após o fim do congelamento
  maxGrenades: 4,
  vest: 650, vestHelmet: 1000, helmetOnly: 350,
};

// Categorias do menu de compra (ordem = teclas 1..6)
// Miras compráveis (encaixam na arma principal; snipers e G-3 já têm luneta própria)
export const OPTICS = {
  pdot:   { id: 'pdot', name: 'Red Dot de pistola', price: 150, zoom: 0.14, eye: 0.3, pistol: true, desc: 'Mira pequena no ferrolho da pistola: ponto vermelho rápido' },
  iron:   { id: 'iron', name: 'Mira de ferro rebatível', price: 0, zoom: 0.14, eye: 0.3, desc: 'Alça e maça de metal no trilho (troca a mira atual)' },
  reddot: { id: 'reddot', name: 'Red Dot T-1', price: 200, zoom: 0.2, eye: 0.21, desc: 'Ponto vermelho: mira rápida, campo de visão aberto' },
  holo:   { id: 'holo', name: 'Holográfica EX-3', price: 300, zoom: 0.23, eye: 0.22, desc: 'Janela larga com anel de 65 MOA: ótima em movimento' },
  acog:   { id: 'acog', name: 'Luneta 4x Prisma', price: 650, zoom: 0.75, eye: 0.13, adsBonus: 0.12, desc: 'Aproximação 4x com retículo em divisa: média distância' },
  scope8: { id: 'scope8', name: 'Luneta 8x Longa', price: 950, eye: 0.13, scope: { fov: 14, fov2: 7, moveMult: 0.7 }, desc: 'Luneta de atirador 8x (2º clique 16x): longa distância' },
};

// Tipos de munição (valem para a arma principal e a pistola; ficam até você trocar)
export const AMMO = {
  fmj:    { id: 'fmj', name: 'Comum (FMJ)', price: 0, dmg: 1, desc: 'Munição padrão, sem efeitos' },
  tracer: { id: 'tracer', name: 'Traçante', price: 150, dmg: 1, tracer: 0xff4a1e, desc: 'Todo tiro deixa um risco luminoso vermelho: você vê onde acerta (os inimigos também)' },
  ap:     { id: 'ap', name: 'Perfurante (AP)', price: 450, dmg: 0.92, penAdd: 0.2, wall: true, tracer: null, desc: 'Atravessa colete e paredes finas e caixas (perde 45% do dano do outro lado)' },
  hp:     { id: 'hp', name: 'Expansiva (HP)', price: 300, dmg: 1.25, penMul: 0.6, desc: '+25% de dano em quem está sem colete; pior contra colete' },
  inc:    { id: 'inc', name: 'Incendiária', price: 550, dmg: 0.95, burn: 3, tracer: 0xffa526, desc: 'Põe fogo no alvo por 3 s (dano contínuo) e risca laranja' },
};

export const BUY_MENU = [
  { id: 'pistols', name: 'Pistolas', items: ['pistol', 'p9', 'mpistol', 'magnum'] },
  { id: 'smgs', name: 'Submetralhadoras', items: ['smg_u45', 'smg_v9', 'smg_k90'] },
  { id: 'shotguns', name: 'Escopetas', items: ['shot_s12', 'shot_a8'] },
  { id: 'rifles', name: 'Fuzis', items: ['f2', 'k47', 'rifle', 'g3'] },
  { id: 'snipers', name: 'Snipers e pesadas', items: ['scout', 'sniper', 'lmg'] },
  { id: 'optics', name: 'Miras', items: ['optic:reddot', 'optic:holo', 'optic:acog', 'optic:scope8', 'optic:pdot', 'optic:iron'] },
  { id: 'ammo', name: 'Munição', items: ['ammo:tracer', 'ammo:ap', 'ammo:hp', 'ammo:inc', 'ammo:fmj', 'ammo'] },
  { id: 'specials', name: 'Especiais', items: ['bow', 'xbow', 'gl'] },
  { id: 'gear', name: 'Equipamento e granadas', items: ['vest', 'vestHelmet', 'he', 'flash', 'smoke', 'molotov', 'decoy', 'tknife'] },
  { id: 'knives', name: 'Facas (grátis)', items: Object.keys(KNIVES).map((k) => 'knife:' + k) },
];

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

export const TEAMS = { atk: { id: 'atk', name: 'Terroristas', short: 'TR', color: 0xc8843a }, def: { id: 'def', name: 'Contra-Terroristas', short: 'CT', color: 0x3f6fae } };
