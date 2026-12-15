# Inventário de assets e licenças

| Asset | Autor | Origem | Licença | Restrições | Status |
|---|---|---|---|---|---|
| three.js r170 (`vendor/three.module.js`, `BufferGeometryUtils.js`) | three.js authors | npm `three@0.170.0` | MIT | manter aviso de licença | final |
| Texturas de areia, reboco, arenito, pedra, concreto, madeira, metal | gerado por código (`src/maps/textures.js`) | original | do projeto | — | **placeholder de qualidade** |
| Modelos de armas (K-17, AR-7, LR-50, faca) | gerado por código (`src/weapons/weapon_models.js`) | original | do projeto | — | **placeholder** |
| Personagens (camuflagem procedural, equipamento) e braços/mãos em 1ª pessoa | gerado por código (`src/ai/character_model.js`, `src/weapons/weapon_models.js`) | original | do projeto | — | **placeholder melhorado (v0.2)** |
| Prédios, caixas, barris, palmeiras, toldos | gerado por código (`src/maps/map_builder.js`) | original | do projeto | — | placeholder |
| Todos os sons (tiros, recargas, passos, impactos, ambiente, UI) | síntese Web Audio (`src/audio/audio.js`) | original | do projeto | — | **placeholder** |
| Texturas de decals e partículas (furo, sangue, clarão frontal/lateral, faísca, fumaça) | canvas procedural (`src/effects/effects.js`) | original | do projeto | — | placeholder |
| Ícone (favicon SVG) | original | — | do projeto | — | final |
| Voz "HEAD SHOT" | síntese de fala do sistema operacional (Web Speech API) — nenhum arquivo de voz incluído | — | — | depende das vozes instaladas no aparelho | runtime |
| Cartoon do headshot, modelos de granadas e da bomba | desenhados por código (`hud.js`, `weapon_models.js`, `bomb.js`) | original | do projeto | — | placeholder |

Nenhum asset foi extraído de Counter-Strike ou de outros jogos comerciais.

## Para a Fase 08 (substituições sugeridas, verificar licença individualmente)
Poly Haven / ambientCG (texturas CC0), Freesound (filtrar CC0), Kenney (CC0), modelos próprios em Blender,
Mixamo (animações — conferir termos da Adobe para uso em jogos). Cada inclusão deve entrar nesta tabela com
autor, link, licença e modificações.
