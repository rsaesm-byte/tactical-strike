# Relatório de testes — 15/12/2026

## v0.4.1 (15/12/2026)
- `tests/browser_features.py`: 28/28 (nova: execução pelas costas — só por trás, inicia, artéria jorra, termina). Capturas revisadas.

## v0.4.0 (15/12/2026)
- `npm test`: 30/30 passando.
- `tests/browser_features.py`: 27/27 passando, sem erros no console. Novos: teclas 1–5, faca karambit, faca de arremesso
  acerta/recupera, cabeça explode no headshot, arco (puxada 100%), besta (4 disparos seguidos), lança-granadas, zoom duplo.
- Captura visual do headshot (cabeça explodindo + cartoon) revisada.

## Rodada v0.3.0 (compra, granadas, bomba, headshot)
- `npm test`: **27/27** (10 novos: arsenal completo, compra/limites, arma substituída cai, economia e bônus de derrota,
  sobreviventes mantêm itens, troca de granadas, compra dos bots, escopeta cartucho a cartucho, regras da bomba, arremesso).
- `tests/browser_features.py`: **20/20** (novos: menu B compra e desconta, HE causa dano, fumaça bloqueia visão e não bloqueia fora dela,
  flash cega bot olhando, plantar com E + desarme com kit encerra round "Bomba desarmada", cartoon do headshot, minimapa com quem atira).
- Partidas só de bots no modo bomba com economia: 4 partidas completas, bots compraram armas primárias e jogaram 72 granadas,
  4 bombas plantadas; nenhum erro de console, nenhum bot fora do mapa.
- Revisão visual: menu de compra, 6 novos viewmodels, explosão, bomba plantada no site A, fumaça e fogo, cartoon.
- Não testado: voz do headshot em celular real (depende da síntese de fala do aparelho; sem ela toca um jingle).

## Rodada v0.2.1 (botão Atualizar)
- `tests/browser_features.py`: **13/13** — novo teste `botao_atualizar`: mostra "atualizada" sem versão nova; com `version.json` simulado (9.9.9) destaca o botão e, ao clicar, recarrega em `?v=9.9.9`. Sem erros de console.

## Rodada v0.2.0 (armas, efeitos e personagens)
- `npm test`: **17/17** · `tests/browser_features.py`: **12/12** · fumaça: sem erros de console, carregamento 3,5 s.
- Partidas só de bots (`tests/ai_soak.py`): 1x7 → 0–5 · 3x3 → 3–5 · 7x7 → 5–0 · 5x2 → 5–0; todas terminaram, nenhum bot fora do mapa.
- Revisão visual por capturas: viewmodels das 4 armas (`tools/viewmodels.py`), fila de personagens em 6 poses e queda
  (`tools/characters.py`), clarão do jogador e dos bots, impacto em parede.
- Não testado: GPU real (FPS), celular físico.

## Rodada v0.1.0

Todos os resultados abaixo vieram de execuções reais neste ambiente. Nada foi testado em GPU física,
em Windows nem em celular físico (o celular foi emulado no Chrome com toque).

## 1. Testes de lógica — `npm test` (Node 22): **17/17 passaram**
Colisão (parede, degrau, caixa alta, gravidade/pouso), raycast (face/normal/linha de visão/chão),
arma (cadência, munição, recarga, reserva, semiautomática, dispersão e recuperação, luneta),
dano (zonas, colete, queda por distância, morte, morto não recebe dano, sniper vs fuzil), hitboxes,
navegação (caminho entre todos os spawns, todos os 16 pontos estratégicos alcançáveis, caminho sem atravessar
obstáculo), spawns livres, regras de round (eliminação, tempo esgotado, fim de partida), 7 dificuldades monotônicas,
persistência de configurações (incluindo arquivo corrompido) e de estatísticas.

Bugs encontrados e corrigidos por esses testes: spawn atacante dentro de uma palmeira.

## 2. Testes funcionais no navegador — `tests/browser_features.py`: **12/12 passaram**
Configurações persistem após recarregar · luneta reduz FOV (≈18°) e volta · troca 1/2/3/Q ·
disparo consome munição e recarga devolve do reserva · agachar (1,8 → 1,2 m) · pulo e aterrissagem ·
movimento com W · faca elimina bot · fim de partida mostra "Vitória" · estatísticas persistem após recarregar ·
CPU da simulação 7v7 abaixo de 4 ms · celular: interface de toque aparece e botão de pulo funciona.
Erros de console: nenhum.

Bug encontrado e corrigido: bots podiam travar a decisão "investigar" sem som registrado (TypeError).

## 3. Fumaça com capturas — `tests/browser_smoke.py`
Carrega em ~3,4 s, menu → partida → congelamento → disparos → simulação → espectador, sem erros de console.
Capturas revisadas visualmente (menu, configurações, primeira pessoa, combate com headshot e queda, espectador,
vista aérea do mapa).

## 4. Partidas longas só de bots — `tests/ai_soak.py`
| Atacantes x Defensores | Placar | Rounds | Tempo médio do round | Eliminações ATK/DEF | Fora do mapa |
|---|---|---|---|---|---|
| 1 (Recruta) x 7 (Lendário) | 0–5 | 5 | 19 s | 1 / 25 | 0 |
| 3 x 3 | 3–5 | 8 | 42 s | 24 / 33 | 0 |
| 7 x 7 | 3–5 | 8 | 31 s | 25 / 32 | 0 |
| 5 x 2 | 5–0 | 5 | 20 s | 25 / 0 | 0 |

Conclusão: a dificuldade muda o resultado de forma clara; com níveis iguais o equilíbrio é próximo (leve
vantagem defensiva, esperada). Nenhum round terminou por tempo esgotado; nenhum bot saiu do mapa; o
anti-travamento atuou e liberou bots (contador máximo 3).

## Não testado ainda
Sessão manual com mouse real e pointer lock · desempenho em GPU real · Safari/iOS · navegação por longos
períodos (> 30 min reais) · todos os presets gráficos visualmente.
