# Relatório de desempenho

Ambiente de medição: contêiner sem GPU, Chrome headless com WebGL por software (SwiftShader).
**FPS medido aqui (~3) não representa hardware real** — é CPU emulando a GPU. Por isso as medições abaixo
separam custo de CPU (confiável) de carga de GPU (contagem de chamadas).

| Métrica (7v7, preset Alto) | Valor medido (v0.2) |
|---|---|
| Atualização da simulação (CPU, sem render, inclui IK e animação) | **1,0–1,7 ms por frame** (meta de 60 FPS = 16,7 ms) |
| Draw calls por frame (mundo + sombras + viewmodel) | ~1.230 (v0.1: 840; sem a junção de malhas da v0.2 seriam 2.137) |
| Triângulos por frame | ~316 mil (v0.1: ~128 mil) |
| Carregamento (texturas procedurais + mapa) | ~3,4 s na máquina de teste |

## Otimizações implementadas
Geometria do mapa mesclada por material; palmeiras e barris mesclados; peças pequenas sem sombra; armas
dos bots sem sombra; preset Baixo/Muito baixo desliga sombra dos personagens; percepção dos bots a cada 0,1 s
e decisão a cada 0,15–0,75 s (escalonadas); pools de partículas/decals/traçantes com limites; grade espacial
para colisão e raycast; poeira e escala de resolução por preset.

## Pendências (Fase 10)
Medir em GPU real (PC intermediário e celular). Próximos ganhos prováveis: instancing/merge dos personagens
(maior fonte de draw calls), LOD para personagens distantes, cascata de sombras menor no celular.
