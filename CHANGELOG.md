# CHANGELOG

## 0.2.1 — 15/12/2026 — Botão Atualizar
- Botão "⟳ Atualizar jogo" no menu principal e na pausa: compara com `version.json` publicado, avisa quando há
  versão nova (botão destacado) e baixa de novo todos os arquivos ignorando o cache antes de recarregar.
- Verificação automática ao abrir o jogo, ao voltar ao menu e a cada 5 minutos fora da partida.
- `tools/make_version.py` gera `version.json`; versão definida em `src/core/updater.js`.

## 0.2.0 — 15/12/2026 — Armas, efeitos de tiro e personagens
- Armas: modelos novos com perfis extrudados e bisel (receptor, guarda-mão com rasgos, carregador curvo,
  mira holográfica, lanterna, coronha thumbhole, luneta torneada, bipé), texturas de rugosidade.
- Mãos em 1ª pessoa com dedos articulados, luvas, punho, relógio; braços orientados ao ombro; manga por equipe.
- Tiro: clarão 3D (estrela + chamas laterais + luz), recuo com giro aleatório, ciclo do ferrolho da sniper (animação e som).
- Efeitos: fumaça/poeira/névoa de sangue texturizadas com rotação, lascas 3D com física (InstancedMesh),
  faíscas aditivas, traçantes que viajam a 420 m/s, furos e manchas de sangue redesenhados, gotas no chão.
- Som: estalo + corpo + grave + cauda + eco (slapback), atraso real pela velocidade do som, tilintar das cápsulas.
- Personagens: uniforme camuflado procedural por equipe, colete com placas e porta-carregadores, rádio com antena,
  mochila, capacete com trilhos/fone/montagem NVG, shemagh/balaclava, rosto, joelheiras, botas; 4 tons de pele.
- Animação: IK de dois ossos (mãos presas à arma, pés plantados no chão), postura de tiro de lado, recarga com a mão
  no carregador, reação a impacto, respiração, queda em duas fases com arma caindo no chão.
- Otimização: junção automática de malhas estáticas (`src/core/merge.js`).

## 0.1.0 — 15/12/2026 — Vertical slice jogável
- Fundação: estrutura modular, documentação, testes automatizados, Git.
- Decisão: WebGL/three.js no lugar de Godot (PC + celular, sem instalação).
- Controlador FPS completo, câmera, viewmodel com animações procedurais.
- Armas: K-17 Sentinel, AR-7 Vanguard, LR-50 Longbow (luneta), faca TS-1.
- Sistema de dano por zonas, colete/capacete, assistências.
- IA tática com percepção, memória, blackboard, utility AI, 7 dificuldades e 7 personalidades.
- Mapa Desert Compound com navegação A*, texturas PBR procedurais, iluminação, sombras, poeira.
- Efeitos: sangue configurável, marcas, fragmentos por material, traçantes, cápsulas, queda dos corpos.
- Áudio 3D sintetizado com barramentos e reverberação.
- HUD, placar, minimapa, kill feed, rádio dos bots, espectador.
- Configurações persistentes (vídeo, áudio, mira, teclas) e estatísticas locais.
- Controles de toque para celular.
