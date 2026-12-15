// DamageSystem — cálculo puro de dano virtual.
// zone: 'head' | 'chest' | 'stomach' | 'legs'
import { ARMOR } from '../core/config.js';

const ZONE_MULT = { head: null, chest: 1.0, stomach: 1.25, legs: 0.75 };

export function computeDamage(weapon, zone, distance, target) {
  let dmg = weapon.damage;
  // queda de dano por distância (a cada 10 m)
  if (weapon.falloff && weapon.category !== 'melee') dmg *= Math.pow(weapon.falloff, distance / 10);
  dmg *= zone === 'head' ? weapon.headMult : (ZONE_MULT[zone] ?? 1);

  let armorLoss = 0;
  const protectedZone = zone === 'head' ? target.helmet : (zone === 'chest' || zone === 'stomach');
  if (protectedZone && target.armor > 0) {
    const reduced = dmg * weapon.armorPen;
    armorLoss = Math.min(target.armor, (dmg - reduced) * ARMOR.absorb);
    dmg = reduced;
  }
  return { health: Math.max(1, Math.round(dmg)), armor: Math.round(armorLoss) };
}

// Aplica o dano no alvo (objeto com health/armor/helmet/alive). Retorna {killed, dealt}.
export function applyDamage(target, result) {
  if (!target.alive) return { killed: false, dealt: 0 };
  const dealt = Math.min(target.health, result.health);
  target.health -= result.health;
  target.armor = Math.max(0, target.armor - result.armor);
  if (target.armor === 0) target.helmet = false;
  if (target.health <= 0) { target.health = 0; target.alive = false; return { killed: true, dealt }; }
  return { killed: false, dealt };
}
