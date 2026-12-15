# TACTICAL STRIKE

FPS tático 3D offline, jogado direto no navegador (PC e celular), contra bots com inteligência artificial.
Versão **0.1.0 — vertical slice jogável**: um mapa completo (Desert Compound), 4 armas, 7 dificuldades,
rounds de eliminação até 7v7, HUD completo, áudio 3D, efeitos de combate e controles de toque.

## Como jogar
- **Online:** publique a pasta no GitHub Pages (Settings → Pages → branch `main`, pasta `/root`) e abra o link.
- **Local:** na pasta do projeto rode `python3 -m http.server 8080` e abra http://localhost:8080.
  (Abrir o `index.html` com duplo clique não funciona: navegadores bloqueiam módulos via `file://`.)
- Funciona offline depois de carregado; não há servidor nem conta.

## Controles
WASD mover · Mouse mirar · Botão esq. atirar · Botão dir. luneta · Shift andar em silêncio · Ctrl agachar ·
Espaço pular · R recarregar · 1/2/3 armas · Q última arma · Scroll trocar · F inspecionar · B escolher arma
(no início do round) · TAB placar · ESC pausa. Todas as teclas são remapeáveis em Configurações → Teclas.

No celular (na horizontal): analógico à esquerda, arraste à direita para mirar, botões na tela.

## Testes
```
npm test                              # 17 testes de lógica (Node)
python3 tests/browser_features.py     # 12 testes funcionais no Chrome headless
python3 tests/browser_smoke.py 60     # fumaça + capturas em tests/screens/
python3 tests/ai_soak.py              # partidas completas só de bots
```

## Documentação
`CLAUDE.md` (regras e arquitetura para continuar o desenvolvimento) · `docs/` (GDD, design técnico,
arquitetura, roadmap, status, licenças, desempenho, testes).

## Licenças
Código do projeto: todos os direitos reservados ao autor. three.js: MIT. Nenhum asset de jogos comerciais.
