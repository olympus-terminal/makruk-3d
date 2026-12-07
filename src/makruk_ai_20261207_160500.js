// Computer opponent for the ExplainerSite: iterative-deepening alpha-beta with quiescence search.
// Created 2026-12-07. Runs inside a Web Worker (makruk_worker_*.js) so the 3D scene never freezes.
import { Position, isWhite, other } from './makruk_engine_20261207_160500.js';

const VAL = { P: 100, M: 220, S: 280, N: 320, R: 550, K: 0 };
export const LEVELS = {
  1: { name: 'Beginner', maxDepth: 1, ms: 150, noise: 140 },
  2: { name: 'Casual', maxDepth: 2, ms: 300, noise: 60 },
  3: { name: 'Club', maxDepth: 4, ms: 900, noise: 12 },
  4: { name: 'Strong', maxDepth: 7, ms: 2500, noise: 0 },
};

const center = (sq) => {
  const r = sq >> 3, f = sq & 7;
  return 3 - Math.max(Math.abs(r - 3.5) - 0.5, Math.abs(f - 3.5) - 0.5); // 3 in the middle, 0 on the rim
};

// Static evaluation in centipawns from the side-to-move's point of view.
function evaluate(pos) {
  let score = 0, wo = 0, bo = 0, wk = -1, bk = -1, wp = 0, bp = 0;
  for (let s = 0; s < 64; s++) {
    const p = pos.b[s];
    if (!p) continue;
    const w = isWhite(p), t = p.toUpperCase(), r = s >> 3;
    let v = VAL[t];
    if (t === 'P') { const adv = w ? r - 2 : 5 - r; v += adv * 8; if (w) wp++; else bp++; }
    else if (t === 'N') v += center(s) * 7;
    else if (t === 'S') v += center(s) * 3;
    else if (t === 'M') v += center(s) * 2;
    else if (t === 'K') { if (w) wk = s; else bk = s; }
    if (t !== 'P' && t !== 'K') { if (w) wo++; else bo++; }
    score += w ? v : -v;
  }
  // Bare-Khun endings: drive the lone Khun to the rim and bring our Khun close.
  if (!wp && !bp && wk >= 0 && bk >= 0) {
    const dist = Math.max(Math.abs((wk >> 3) - (bk >> 3)), Math.abs((wk & 7) - (bk & 7)));
    if (bo === 0 && wo > 0) score += (3 - center(bk)) * 14 + (8 - dist) * 6;
    if (wo === 0 && bo > 0) score -= (3 - center(wk)) * 14 + (8 - dist) * 6;
  }
  return pos.turn === 'w' ? score : -score;
}

const MATE = 100000;
class Searcher {
  constructor(pos, deadline) { this.pos = pos; this.deadline = deadline; this.nodes = 0; this.stop = false; }

  order(moves) {
    for (const m of moves) {
      m.score = (m.cap ? 10 * VAL[m.cap.toUpperCase()] - VAL[m.piece.toUpperCase()] / 10 : 0) + (m.promo ? 200 : 0);
    }
    moves.sort((a, b) => b.score - a.score);
  }

  tick() {
    if ((++this.nodes & 1023) === 0 && Date.now() > this.deadline) this.stop = true;
    return this.stop;
  }

  quiesce(alpha, beta, qd) {
    if (this.tick()) return 0;
    const pos = this.pos;
    const stand = evaluate(pos);
    if (qd <= 0) return stand;
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    const moves = pos.legalMoves().filter((m) => m.cap || m.promo);
    this.order(moves);
    for (const m of moves) {
      pos._do(m); pos.turn = other(pos.turn);
      const sc = -this.quiesce(-beta, -alpha, qd - 1);
      pos.turn = other(pos.turn); pos._undo(m);
      if (this.stop) return 0;
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  search(depth, alpha, beta, ply) {
    if (this.tick()) return 0;
    const pos = this.pos;
    const moves = pos.legalMoves();
    if (moves.length === 0) return pos.inCheck(pos.turn) ? -MATE + ply : 0;
    if (depth <= 0) return this.quiesce(alpha, beta, 5);
    this.order(moves);
    for (const m of moves) {
      pos._do(m); pos.turn = other(pos.turn);
      const sc = -this.search(depth - 1, -beta, -alpha, ply + 1);
      pos.turn = other(pos.turn); pos._undo(m);
      if (this.stop) return 0;
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }
}

// Returns {move:{from,to,promo}, score, depth} for the side to move in `fen`, or null if no legal move.
export function chooseMove(fen, level = 3) {
  const cfg = LEVELS[level] || LEVELS[3];
  const pos = Position.fromFEN(fen);
  const root = pos.legalMoves();
  if (root.length === 0) return null;
  const deadline = Date.now() + cfg.ms;
  let best = null, bestDepth = 0;
  const noise = () => (cfg.noise ? (Math.random() - 0.5) * 2 * cfg.noise : 0);
  const S = new Searcher(pos, deadline);
  for (let depth = 1; depth <= cfg.maxDepth; depth++) {
    // Root window: a move that fails low returns exactly `alpha`. With alpha = best - (2*noise + 1) such a move can never win
    // after noise (<= noise) is added, so noise only chooses among genuinely near-best moves.
    const margin = 2 * cfg.noise + 1;
    let alpha = -Infinity, curBest = null;
    S.order(root);
    if (best) { const i = root.findIndex((m) => m.from === best.from && m.to === best.to); if (i > 0) root.unshift(root.splice(i, 1)[0]); }
    for (const m of root) {
      pos._do(m); pos.turn = other(pos.turn);
      const sc = -S.search(depth - 1, -Infinity, -alpha, 1);
      pos.turn = other(pos.turn); pos._undo(m);
      if (S.stop) break;
      const noisy = sc + (depth === cfg.maxDepth || cfg.maxDepth <= 2 ? noise() : 0);
      if (!curBest || noisy > curBest.noisy) curBest = { m, sc, noisy };
      alpha = Math.max(alpha, curBest.sc - margin);
    }
    if (S.stop && depth > 1) break;
    if (curBest) { best = curBest.m; bestDepth = depth; best._score = curBest.sc; }
    if (S.stop) break;
    if (Math.abs(curBest.sc) > MATE - 100) break; // found a forced mate
  }
  if (!best) best = root[0];
  return { move: { from: best.from, to: best.to, promo: best.promo }, score: best._score ?? 0, depth: bestDepth };
}
