# Arquitetura

```
main.js ──> SettingsManager, StatisticsManager (settings/settings.js)
        ──> AudioManager (audio/audio.js)
        ──> Input (player/input.js) ── teclado, mouse, pointer lock, toque
        ──> Hud (ui/hud.js), Menu (ui/menu.js)
        ──> Game (core/game.js)
               ├─ World (core/world.js) ── colisão AABB, raycast
               ├─ NavGrid (ai/navgrid.js) ── A*
               ├─ RoundManager (core/round_manager.js) ── regras de round (eventos)
               ├─ Player extends Actor (player/player.js)
               ├─ Bot extends Actor (ai/bot.js) + CharacterModel (ai/character_model.js) + Blackboard
               ├─ Actor (combat/actor.js) ── vida, colete, inventário de WeaponState, hitboxes
               ├─ WeaponState (weapons/weapon_state.js) + buildWeaponModel (weapons/weapon_models.js)
               ├─ computeDamage/applyDamage (combat/damage.js)
               ├─ EffectsManager (effects/effects.js)
               └─ buildMap + texturas (maps/)
```

Correspondência com os gerenciadores do prompt:
GameManager/MatchManager/SpawnManager/TeamManager → `Game` · RoundManager → `RoundManager` ·
WeaponManager/InventoryManager → `Actor.inventory` + `WeaponState` · CombatSystem/DamageSystem → `Game.fireWeapon` + `damage.js` ·
BotManager/AIManager → `Bot` + `Blackboard` · NavigationManager → `NavGrid` · AudioManager · EffectsManager ·
SettingsManager · SaveManager/StatisticsManager → `settings.js` · InputManager → `Input` · UIManager → `Hud` + `Menu` ·
MapManager → `maps/` · PerformanceManager → presets gráficos + atualização escalonada dos bots.
EconomyManager e ProgressionManager ainda não existem (Fases 05 e 09) — não foram criados vazios de propósito.

Princípios: lógica pura separada de renderização, dados fora do código de sistemas, sem dependências circulares
(config ← world ← navgrid/actor ← bot/player ← game ← main).
