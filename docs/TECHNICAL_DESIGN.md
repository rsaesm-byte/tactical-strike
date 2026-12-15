# Technical Design Document

## Stack
- Renderização: three.js r170 (WebGL 2), PBR (MeshStandardMaterial), sombras PCF suaves, tone mapping ACES,
  mapa de ambiente PMREM gerado do céu, neblina, céu por shader.
- Linguagem: JavaScript ES2022 em módulos nativos, sem bundler (import map aponta `three` para `vendor/`).
- Áudio: Web Audio API (PannerNode HRTF, ConvolverNode, compressor, filtros).
- Persistência: localStorage com versão de esquema e mescla com padrões.
- Testes: `node:test` para lógica; Playwright + Chrome headless (WebGL SwiftShader) para integração.

## Por que não Godot
Pedido do usuário: mesmo padrão dos jogos anteriores (GitHub Pages, PC + celular). Godot exigiria editor
instalado e exportação; a versão web do Godot é pesada no celular. three.js permite testes automáticos aqui.

## Laço de jogo
`requestAnimationFrame` → `Game.frame(dt ≤ 50 ms)` → `update(dt)` (entrada, jogador, bots, rounds, efeitos,
áudio, HUD) → `render()` (cena do mundo + cena do viewmodel com depth limpo, evitando que a arma atravesse paredes).
`debugStep(n)` roda a simulação sem renderizar (testes).

## Colisão e física
- Colisores AABB estáticos com grade espacial (célula 8 m).
- `moveBody`: resolução por eixo (X, Z, Y), subida de degrau até 0,42 m, chão em y=0, limites do mapa.
- Raycast slab contra AABB + plano do chão; hitboxes: esfera (cabeça) + 3 AABB (peito, abdômen, pernas).
- Cápsulas e partículas têm física simples própria (gravidade, arrasto, quique).

## Navegação
`NavGrid`: grade 0,5 m gerada dos colisores, obstáculos inflados pelo raio do agente; A* 8 direções sem cortar
quinas, heap binário, suavização por linha livre; custo dinâmico por área (locais de morte = perigosos).

## IA
- Percepção a cada 0,1 s (frequência variável): cone de visão por dificuldade, visão periférica curta, linha de
  visão para cabeça e peito, acúmulo de detecção dependente de reação, distância, periferia e movimento do alvo.
- Audição: eventos de som com raio (tiro 55–80 m, passo 16 m, recarga 9 m) × fator de audição.
- Decisão por utilidade a cada 0,15–0,75 s; o estado vencedor define o objetivo de navegação.
- Mira: giro limitado por `turnRate`, erro inicial que decai, ruído contínuo, antecipação, escolha cabeça/peito,
  disparo apenas com alinhamento, rajadas por distância, recuo aplicado e compensado por `recoilControl`.
- Coordenação: blackboard por equipe (posições reportadas) e plano de rota compartilhado no round.
- Ganchos prontos: `game.smokeBlocks()` e `game.isBlinded()` (para fumaça e flash, Fase 04/05).

## Efeitos
Pools com limite: 2500 partículas normais + 900 aditivas (shader de pontos), decals circulares (40–320 conforme
preset), 24 traçantes, 6 clarões com luz, 40 cápsulas. Nada é alocado por disparo além de vetores temporários.

## Dados
Armas, dificuldades, personalidades, nomes e padrões de modo em `src/core/config.js`. Mapas em
`src/maps/<mapa>.js` (dados) + `map_builder.js` (visual). Adicionar arma ou mapa não exige mexer nos sistemas centrais.
