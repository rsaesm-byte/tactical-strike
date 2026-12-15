# DEVELOPMENT STATUS

**Versão:** 0.4.0 — teclas 1–5, facas, arco/besta/lança-granadas, headshot explosivo, zoom duplo, sequência de kills · **Data:** 15/12/2026
**Fase atual:** Fases 01–03 concluídas; início parcial da Fase 04 (IA) já entregue.

## Funcionando de verdade (executado e testado)
- v0.4.0: teclas 1 pistola/2 principal/3 faca/4 granadas/5 facas de arremesso; 5 facas escolhíveis; facas de arremesso (1 acerto mata, recuperáveis);
  arco (puxada), besta de repetição e lança-granadas com projéteis reais; cabeça explode no headshot (3D e cartoon);
  zoom duplo nas snipers; bônus por sequência de kills; munição repõe por round + item na loja; tela cheia com Keyboard Lock (Ctrl+W).
- Menu principal com partida, configurações, estatísticas, controles, créditos (sem botões falsos).
- Partida clássica de eliminação contra bots: 0–6 aliados, 1–7 adversários, rounds configuráveis, tempo, fogo amigo.
- Controlador FPS: andar, andar em silêncio (Shift), agachar, pular, aceleração/desaceleração, controle aéreo, colisão, degraus.
- Câmera: sensibilidade, FOV, head bob, tremor, recuo com recuperação, aterrissagem.
- Armas: K-17 (pistola semi), AR-7 (fuzil automático com padrão de recuo), LR-50 (sniper com luneta), faca.
  Munição, recarga com animação, troca 1/2/3/Q/scroll, inspeção (F), sway, bob, cápsulas, clarão, fumaça.
- Dano por zona (cabeça/peito/abdômen/pernas), colete e capacete, queda por distância, assistências.
- IA: percepção visual (cone, linha de visão, tempo de detecção), audição (tiros, passos, recarga), memória,
  blackboard de equipe, decisão por utilidade (engajar, cobrir, recuar, recarregar, caçar, segurar, investigar, avançar),
  rotas de ataque por plano de equipe, defesa com posições, strafe/peek, contra-strafe, rajadas, recuo nos bots,
  anti-travamento, separação, evita locais de morte recente, rádio em texto para o jogador.
- 7 dificuldades + 7 personalidades + dificuldades variadas na mesma partida.
- Mapa Desert Compound completo e jogável (mercado coberto, becos, pátio, muretas, caixas, barris, palmeiras, toldos).
- Efeitos: sangue (4 intensidades), manchas, marcas de tiro, poeira e fragmentos por material, faíscas, traçantes, queda procedural dos corpos.
- Áudio sintetizado 3D (HRTF): tiros por arma (perto/longe/abafado), recarga, passos por material, impactos, zunido de bala, vento ambiente.
- HUD completo: vida, colete, munição, arma, inventário, placar, cronômetro, kill feed, minimapa, mira dinâmica, hitmarker, indicador de dano, FPS, placar TAB.
- Espectador após morte (câmera da morte + 3ª pessoa nos aliados).
- Configurações persistentes (vídeo com 5 presets, áudio por barramento, mira editável, teclas remapeáveis).
- Estatísticas locais versionadas com gráfico e tabela por arma; tela de fim de partida.
- Celular: analógico, mira por arraste, botões de tiro/luneta/pulo/agachar/recarga/troca/escolha/placar/pausa.

## Concluído na 0.3.0
Compra (B) com 17 armas + equipamento + 5 granadas, economia competitiva, granadas completas (jogador e bots), modo bomba
com bots plantando/desarmando, headshot com cartoon e voz, minimapa com tiros, armas no chão.

## Em andamento / próximas tarefas
1. Troca de lados no meio da partida (como no competitivo) e mais um bombsite com rota alternativa.
2. Modo Deathmatch e Team Deathmatch (reaproveitam RoundManager com respawn).
3. Mais mapas: Industrial Blacksite, Urban Lockdown, Frozen Outpost, Training Facility.
6. Progressão (XP, patentes, desafios, skins), perfil.

## Bugs e limitações conhecidos
- Modelos de personagens e armas são procedurais (melhorados na 0.2, ainda placeholders) — não têm acabamento AAA nem rig com skinning.
- Física dos corpos é uma queda procedural em duas fases (joelhos cedem, corpo tomba), não ragdoll com juntas e colisão.
- Sem penetração de paredes; colisores são caixas alinhadas aos eixos.
- Sem oclusão real de áudio por geometria além do teste de linha de visão (lowpass).
- No visualizador de artefatos do claude.ai o pointer lock pode ser recusado; o jogo cai para mira por movimento livre do mouse. No GitHub Pages / servidor local o pointer lock funciona normalmente.
- ~1.230 draw calls e ~316 mil triângulos em 7v7 com sombras de personagens (preset Alto). Em celulares fracos usar Baixo/Muito baixo (sem sombra de personagens). Próximo passo: LOD de personagens distantes.

## Testes realizados (ver TEST_REPORT.md)
- 17/17 testes Node · 12/12 testes funcionais no Chrome headless · fumaça com capturas · 4 partidas completas de IA.

## Decisões arquiteturais
- WebGL/three.js no lugar de Godot (ver CLAUDE.md).
- Mundo de colisão próprio (AABB) em vez de motor físico: determinístico, leve, testável.
- Áudio e texturas 100% procedurais: zero risco de licença, zero download.
- Lógica de jogo independente de renderização (`debugStep`) para testes automatizados.

## Assets pendentes
Modelos humanos com rig e animações (Mixamo/Blender), modelos de armas finais, gravações de áudio reais (Freesound CC0), texturas fotográficas (Poly Haven/ambientCG). Ver ASSET_LICENSES.md.

## Bloqueios técnicos
Publicado em https://rsaesm-byte.github.io/tactical-strike/ (repositório rsaesm-byte/tactical-strike). Nenhum bloqueio. Downloads de assets externos não são possíveis neste ambiente de desenvolvimento (rede restrita); precisam ser adicionados manualmente ao repositório.
