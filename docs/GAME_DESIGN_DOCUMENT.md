# Game Design Document — TACTICAL STRIKE

## Visão
FPS tático de equipes, offline, contra bots. Sensação de jogo competitivo: tempo para matar curto, recuo que
exige controle, informação por som, posicionamento e uso de cobertura. Identidade militar contemporânea e realista.

## Pilares
1. **Precisão justa** — o mesmo modelo de dispersão, recuo e dano vale para jogador e bots.
2. **Informação** — passos, tiros e rádio dão pistas; andar em silêncio e agachar são escolhas táticas.
3. **Bots convincentes** — erram como humanos nas dificuldades baixas e jogam em equipe nas altas.
4. **Rodadas curtas e tensas** — eliminação, sem respawn no modo clássico.

## Loop principal
Escolher lado/dificuldade → congelamento (escolha de arma) → round de até 1:55 → fim do round → próximo.
Partida termina quando uma equipe atinge os rounds para vencer. Estatísticas são registradas.

## Modo clássico (implementado: eliminação)
- Atacantes nascem a oeste e avançam; defensores nascem a leste, seguram posições e depois caçam.
- Vitória do round: eliminar a outra equipe. Tempo esgotado ou eliminação mútua: defensores vencem.
- Pendente: objetivo de instalar/desarmar dispositivo, economia, troca de lados no intervalo.

## Armas (dados em `src/core/config.js`)
| Arma | Tipo | Dano | Cadência | Pente | Destaque |
|---|---|---|---|---|---|
| K-17 Sentinel | Pistola semi | 32 | 380 rpm | 12/48 | Precisa parado, ótima de perto |
| AR-7 Vanguard | Fuzil auto | 35 | 600 rpm | 30/90 | Padrão de recuo fixo (aprendível) |
| LR-50 Longbow | Precisão | 112 | 42 rpm | 5/20 | Elimina com 1 tiro no peito sem colete; impreciso sem luneta |
| Faca TS-1 | Corpo a corpo | 40 | — | — | Alcance 1,9 m |

Multiplicadores: cabeça ×4 (sniper ×3), abdômen ×1,25, pernas ×0,75. Colete absorve conforme penetração da arma.

## Movimento
Andar 5,4 m/s · silêncio 2,7 m/s (sem som de passo) · agachado 1,9 m/s (mais preciso) · pulo ~0,98 m.
Mover-se aumenta a dispersão; pular aumenta muito. Peso da arma muda a velocidade.

## IA — dificuldades
Recruta, Fácil, Normal, Difícil, Veterano, Elite, Lendário — variam reação (0,95 s → 0,18 s), erro de mira,
velocidade de giro, controle de recuo, campo de visão, audição, memória, agressividade, velocidade de decisão,
frequência de erros e coordenação.

## IA — personalidades
Agressivo, Defensivo, Cauteloso, Impulsivo, Especialista em precisão (prefere sniper), Líder, Equilibrado.
Mudam agressividade, vida para recuar, preferência de arma, frequência de peek e tendência a cobertura.

## Mapa 01 — Desert Compound
Complexo murado 89×56 m. Mercado coberto central com 4 portas; rua norte com feira e becos entre prédios;
travessa norte de flanco; pátio sul com muretas; travessa sul; portões nos spawns. Rotas: norte, meio, sul e
dois flancos. 16 pontos estratégicos nomeados (usados pela IA e pelo rádio).

## Futuro (roadmap)
Granadas, economia e loja, mais armas, Deathmatch, TDM, Arms Race, Survival, Treino, mais 4 mapas, progressão.
