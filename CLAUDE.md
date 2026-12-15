# CLAUDE.md — TACTICAL STRIKE

Leia este arquivo e `docs/DEVELOPMENT_STATUS.md` antes de alterar o projeto. Não reinicie do zero.

## Objetivo
FPS tático 3D offline, jogado no navegador (PC e celular), contra bots com IA. Inspirado na sensação de
FPS competitivos (CS2, Insurgency) sem copiar códigos, mapas, modelos, sons ou interfaces.

## Decisão de plataforma (dez/2026)
O prompt original pedia Godot 4 + .exe Windows. Por decisão do Rick, o projeto é **WebGL com three.js**,
publicado como site estático (GitHub Pages), igual aos jogos Overdrive 9X e TypeAway. Motivos: roda no
PC e no celular sem instalar, testável de forma automatizada aqui, sem dependência de editor externo.
Equivalências: NavigationMesh → `NavGrid` (A* em grade gerada dos colisores); Resources (.tres) →
objetos de dados em `src/core/config.js`; cenas (.tscn) → módulos ES que constroem grupos three.js.

## Regras permanentes
- Nunca declarar sistema como pronto/testado sem execução real (ver `docs/TEST_REPORT.md`).
- Nada de botões decorativos: tudo que aparece na interface precisa funcionar.
- Placeholders são marcados como placeholders (`docs/ASSET_LICENSES.md`).
- Toda interface precisa funcionar também no celular (toque, paisagem).
- Bots seguem as mesmas regras do jogador (sem ver através de paredes, munição finita, recuo).
- Sem dependências de servidor: tudo local; `vendor/three.module.js` é versionado (funciona offline).

## Arquitetura (resumo — detalhes em docs/ARCHITECTURE.md)
- `src/core/` config (dados), world (colisão AABB + raycast), round_manager (regras), game (orquestração)
- `src/player/` input (teclado/mouse/toque, remapeável), player (controlador FPS, câmera, viewmodel)
- `src/ai/` bot (percepção, utility + FSM, mira, coordenação), navgrid (A*), character_model
- `src/weapons/` weapon_state (lógica pura), weapon_models (modelos procedurais)
- `src/combat/` actor (vida/colete/inventário/granadas/dinheiro), damage, economy (compra e recompensas)
- `src/core/bomb.js` modo bomba · `src/weapons/grenades.js` granadas · `src/ui/buymenu.js` loja
- `src/effects/` partículas, decals, traçantes, cápsulas (pools com limites)
- `src/audio/` áudio sintetizado 3D (WebAudio + HRTF, barramentos, reverb)
- `src/maps/` definição de dados do mapa, construtor visual, texturas procedurais PBR
- `src/settings/` configurações e estatísticas versionadas (localStorage)
- `src/ui/` HUD e menus

## Convenções
- ES modules, sem build. Lógica pura sem DOM/three quando possível (testável em Node).
- Comentários e textos em português. Nomes de código em inglês.
- Eixos: Y para cima; yaw 0 olha para -Z; frente = (-sin yaw, 0, -cos yaw). Atacantes a oeste (-X).
- Unidades em metros e segundos.

## Como rodar e testar
- Jogar local: `python3 -m http.server 8080` na raiz e abrir http://localhost:8080 (file:// não funciona com módulos).
- `npm test` — testes Node (colisão, armas, dano, navegação, rounds, persistência).
- `python3 tests/browser_features.py` — testes funcionais no Chrome headless.
- `python3 tests/browser_smoke.py` e `python3 tests/ai_soak.py` — fumaça e partidas longas da IA.
- `python3 tools/screenshot.py` — capturas para revisão visual.

## Publicar nova versão
1. Aumentar `VERSION` em `src/core/updater.js` (e `package.json`, CHANGELOG).
2. `python3 tools/make_version.py` (gera `version.json`).
3. Commit + push em `main` → GitHub Pages (rsaesm-byte/tactical-strike). O botão Atualizar avisa os jogadores.

## Critérios de qualidade
Jogabilidade > estabilidade > IA > performance > imersão > gráficos > som > interface > conteúdo > expansão.
