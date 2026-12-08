// Monsoon Cup — tournament flow: semi-final, then the final against a
// different team, penalties when a match ends level, and match statistics
// (shots and possession) for the full-time screen.

import { TEAMS, MATCH_SECONDS, PENALTY_ROUNDS } from './config.js';

export function makeTournament() {
  return {
    stage: 'semi', // 'semi' | 'final'
    opponentKey: 'semi',
    score: { player: 0, opp: 0 },
    stats: { shots: { player: 0, opp: 0 }, possession: { player: 0, opp: 0 } },
    penalties: null,
  };
}

export function opponentTeam(t) {
  return TEAMS[t.opponentKey];
}

export function resetStats(t) {
  t.stats = { shots: { player: 0, opp: 0 }, possession: { player: 0, opp: 0 } };
}

export function resetScore(t) {
  t.score = { player: 0, opp: 0 };
}

// --- Penalties ---------------------------------------------------------------
export function beginPenalties(t) {
  t.penalties = {
    round: 1, // rounds 1..5, then sudden death
    turn: 'playerKick', // 'playerKick' | 'oppKick'
    kicks: { player: 0, opp: 0 },
    scored: { player: 0, opp: 0 },
    aim: 1, // 0 left, 1 centre, 2 right — the player's current aim / keeper spot
    lastResult: null, // text shown after each kick
    suddenDeath: false,
    winner: null,
  };
  return t.penalties;
}

// Resolve one kick. `aim` is the shooter's zone, `keeper` the keeper's zone.
// A kick scores unless the keeper guessed the same zone (centre is easier
// to save). Returns true when the shootout has a winner.
export function resolvePenaltyKick(t, aim, keeper, rng) {
  const p = t.penalties;
  const shooter = p.turn === 'playerKick' ? 'player' : 'opp';
  const saveChance = aim === 1 ? 0.45 : 0.18;
  const saved = aim === keeper && rng() < (0.55 + saveChance);
  const scored = !saved;
  p.kicks[shooter]++;
  if (scored) p.scored[shooter]++;
  p.lastResult = scored
    ? (shooter === 'player' ? 'GOAL! You score from the spot.' : 'Opponent scores the penalty.')
    : (shooter === 'player' ? 'SAVED! The keeper reads your penalty.' : 'SAVED! You keep it out!');
  p.turn = p.turn === 'playerKick' ? 'oppKick' : 'playerKick';
  if (p.turn === 'playerKick') p.round++;
  return checkPenaltyWinner(t);
}

function checkPenaltyWinner(t) {
  const p = t.penalties;
  const kp = p.kicks.player, ko = p.kicks.opp;
  const sp = p.scored.player, so = p.scored.opp;
  const remaining = (side) => PENALTY_ROUNDS - (side === 'player' ? kp : ko);
  if (!p.suddenDeath) {
    if (kp >= PENALTY_ROUNDS && ko >= PENALTY_ROUNDS) {
      if (sp !== so) { p.winner = sp > so ? 'player' : 'opp'; return true; }
      p.suddenDeath = true;
      return false;
    }
    if (sp > so + remaining('opp')) { p.winner = 'player'; return true; }
    if (so > sp + remaining('player')) { p.winner = 'opp'; return true; }
    return false;
  }
  // Sudden death: after both have kicked in the round, a lead decides.
  if (kp === ko && kp > PENALTY_ROUNDS && sp !== so) {
    p.winner = sp > so ? 'player' : 'opp';
    return true;
  }
  return false;
}

// --- Match endings -----------------------------------------------------------
// Called when the clock hits zero. Returns 'penalties' | 'won' | 'lost'.
export function finishMatch(t) {
  if (t.score.player === t.score.opp) return 'penalties';
  return t.score.player > t.score.opp ? 'won' : 'lost';
}

// Called when a shootout ends. Returns 'won' | 'lost'.
export function finishPenalties(t) {
  return t.penalties.winner === 'player' ? 'won' : 'lost';
}

// Move the tournament on after a won semi-final.
export function advanceToFinal(t) {
  t.stage = 'final';
  t.opponentKey = 'final';
  resetScore(t);
  resetStats(t);
  t.penalties = null;
}

export function possessionPct(t) {
  const total = t.stats.possession.player + t.stats.possession.opp;
  if (total <= 0) return 50;
  return Math.round((t.stats.possession.player / total) * 100);
}

export { MATCH_SECONDS };
