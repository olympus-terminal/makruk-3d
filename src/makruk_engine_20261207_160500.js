// Makruk (Thai chess) rules engine for the ExplainerSite learning game.
// Created 2026-12-07. Pure JS, no dependencies, runs in the browser and in Node.
//
// Square index: sq = rank*8 + file, a1 = 0, h8 = 63. White starts on ranks 1-3, moves toward rank 8.
// Pieces (FEN letters follow Fairy-Stockfish "makruk"; uppercase = White, lowercase = Black):
//   K Khun (king)  M Met (queen-like, one step diagonally)  S Khon (one step diagonally or one step forward)
//   N Ma (knight)  R Rua (rook)  P Bia (pawn: one step, captures diagonally, promotes to Met on the 6th rank)
// Rules checked against Fairy-Stockfish 14 by perft (see tests/perft_vs_fairy_20261207_160500.mjs).
// Counting rules (Sak Kradan / Sak Kradan Hak) are automatic and simplified; they are NOT checked against Fairy-Stockfish.

export const FILES = 'abcdefgh';
export const START_FEN = 'rnsmksnr/8/pppppppp/8/8/PPPPPPPP/8/RNSKMSNR w - - 0 1';

export const PIECE_INFO = {
  K: { name: 'Khun', thai: 'ขุน', chess: 'King' },
  M: { name: 'Met', thai: 'เม็ด', chess: 'Queen' },
  S: { name: 'Khon', thai: 'โคน', chess: 'Bishop' },
  N: { name: 'Ma', thai: 'ม้า', chess: 'Knight' },
  R: { name: 'Rua', thai: 'เรือ', chess: 'Rook' },
  P: { name: 'Bia', thai: 'เบี้ย', chess: 'Pawn' },
};

const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ALL8 = [...DIAG, ...ORTH];

export const sqName = (s) => FILES[s & 7] + ((s >> 3) + 1);
export const sqFromName = (n) => (n.charCodeAt(1) - 49) * 8 + (n.charCodeAt(0) - 97);
export const isWhite = (p) => p === p.toUpperCase();
export const colorOf = (p) => (isWhite(p) ? 'w' : 'b');
export const other = (c) => (c === 'w' ? 'b' : 'w');

// Pawns promote on the 6th rank from their own side (rank index 5 for White, 2 for Black).
const promoRank = (white) => (white ? 5 : 2);

export class Position {
  constructor() {
    this.b = new Array(64).fill(null);
    this.turn = 'w';
    this.ply = 0;
    this.count = null; // {mode:'board'|'piece', n, limit, by}
    this.stack = [];
    this.keys = [];
  }

  static fromFEN(fen) {
    const pos = new Position();
    const [rows, turn] = fen.trim().split(/\s+/);
    const ranks = rows.split('/');
    if (ranks.length !== 8) throw new Error('bad FEN: ' + fen);
    for (let i = 0; i < 8; i++) {
      const r = 7 - i;
      let f = 0;
      for (const ch of ranks[i]) {
        if (ch >= '1' && ch <= '8') f += +ch;
        else pos.b[r * 8 + f++] = ch;
      }
    }
    pos.turn = turn === 'b' ? 'b' : 'w';
    pos.keys.push(pos.key());
    return pos;
  }

  toFEN() {
    const rows = [];
    for (let r = 7; r >= 0; r--) {
      let s = '', e = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.b[r * 8 + f];
        if (!p) e++;
        else { if (e) s += e; e = 0; s += p; }
      }
      if (e) s += e;
      rows.push(s);
    }
    return rows.join('/') + ' ' + this.turn + ' - - 0 ' + (1 + (this.ply >> 1));
  }

  clone() {
    const p = new Position();
    p.b = this.b.slice();
    p.turn = this.turn;
    p.ply = this.ply;
    p.count = this.count ? { ...this.count } : null;
    p.keys = this.keys.slice();
    return p;
  }

  key() { return this.b.map((x) => x || '.').join('') + this.turn; }

  kingSq(color) {
    const k = color === 'w' ? 'K' : 'k';
    for (let s = 0; s < 64; s++) if (this.b[s] === k) return s;
    return -1;
  }

  // ---------- attacks ----------
  // Is square `sq` attacked by any piece of `by`?
  attacked(sq, by) {
    const b = this.b, w = by === 'w';
    const r = sq >> 3, f = sq & 7;
    const at = (r2, f2) => (r2 < 0 || r2 > 7 || f2 < 0 || f2 > 7 ? null : b[r2 * 8 + f2]);
    const K = w ? 'K' : 'k', M = w ? 'M' : 'm', S = w ? 'S' : 's', N = w ? 'N' : 'n', R = w ? 'R' : 'r', P = w ? 'P' : 'p';
    for (const [dr, df] of KNIGHT) if (at(r + dr, f + df) === N) return true;
    for (const [dr, df] of ALL8) if (at(r + dr, f + df) === K) return true;
    for (const [dr, df] of DIAG) {
      const q = at(r + dr, f + df);
      if (q === M || q === S) return true;
    }
    const back = w ? -1 : 1; // an attacker of colour `by` that attacks "forward" stands one step toward its own side
    if (at(r + back, f) === S) return true;
    if (at(r + back, f - 1) === P || at(r + back, f + 1) === P) return true;
    for (const [dr, df] of ORTH) {
      let r2 = r + dr, f2 = f + df;
      while (r2 >= 0 && r2 < 8 && f2 >= 0 && f2 < 8) {
        const q = b[r2 * 8 + f2];
        if (q) { if (q === R) return true; break; }
        r2 += dr; f2 += df;
      }
    }
    return false;
  }

  inCheck(color) {
    const k = this.kingSq(color);
    return k >= 0 && this.attacked(k, other(color));
  }

  // ---------- move generation ----------
  genFrom(s, out) {
    const b = this.b, p = b[s], w = isWhite(p), t = p.toUpperCase();
    const r = s >> 3, f = s & 7, fwd = w ? 1 : -1;
    const add = (r2, f2) => {
      if (r2 < 0 || r2 > 7 || f2 < 0 || f2 > 7) return false;
      const to = r2 * 8 + f2, q = b[to];
      if (q && isWhite(q) === w) return false;
      out.push({ from: s, to, piece: p, cap: q || null, promo: false });
      return !q;
    };
    switch (t) {
      case 'P': {
        const r2 = r + fwd;
        if (r2 < 0 || r2 > 7) break;
        const promo = r2 === promoRank(w);
        if (!b[r2 * 8 + f]) out.push({ from: s, to: r2 * 8 + f, piece: p, cap: null, promo });
        for (const df of [-1, 1]) {
          const f2 = f + df;
          if (f2 < 0 || f2 > 7) continue;
          const q = b[r2 * 8 + f2];
          if (q && isWhite(q) !== w) out.push({ from: s, to: r2 * 8 + f2, piece: p, cap: q, promo });
        }
        break;
      }
      case 'N': for (const [dr, df] of KNIGHT) add(r + dr, f + df); break;
      case 'K': for (const [dr, df] of ALL8) add(r + dr, f + df); break;
      case 'M': for (const [dr, df] of DIAG) add(r + dr, f + df); break;
      case 'S':
        for (const [dr, df] of DIAG) add(r + dr, f + df);
        add(r + fwd, f);
        break;
      case 'R':
        for (const [dr, df] of ORTH) {
          let r2 = r + dr, f2 = f + df;
          while (add(r2, f2)) { r2 += dr; f2 += df; }
        }
        break;
    }
  }

  pseudoMoves(color = this.turn) {
    const out = [];
    for (let s = 0; s < 64; s++) {
      const p = this.b[s];
      if (p && colorOf(p) === color) this.genFrom(s, out);
    }
    return out;
  }

  // Fully legal moves for the side to move (own Khun may not be left attacked).
  legalMoves(onlySq = -1) {
    const color = this.turn, out = [];
    const hasKing = this.kingSq(color) >= 0;
    const cand = [];
    if (onlySq >= 0) { if (this.b[onlySq] && colorOf(this.b[onlySq]) === color) this.genFrom(onlySq, cand); }
    else for (let s = 0; s < 64; s++) { const p = this.b[s]; if (p && colorOf(p) === color) this.genFrom(s, cand); }
    if (!hasKing) return cand;
    for (const m of cand) {
      this._do(m);
      const k = this.kingSq(color);
      const bad = k >= 0 && this.attacked(k, other(color));
      this._undo(m);
      if (!bad) out.push(m);
    }
    return out;
  }

  // Free-practice moves for a piece of either colour, ignoring turn and check (used by lessons).
  freeMoves(sq) {
    const out = [];
    if (this.b[sq]) this.genFrom(sq, out);
    return out;
  }

  _do(m) {
    const w = isWhite(m.piece);
    this.b[m.to] = m.promo ? (w ? 'M' : 'm') : m.piece;
    this.b[m.from] = null;
  }
  _undo(m) {
    this.b[m.from] = m.piece;
    this.b[m.to] = m.cap;
  }

  // Play a move with full bookkeeping (turn, counting, repetition keys). free=true: lesson mode, turn does not change.
  make(m, free = false) {
    const rec = { m, free, prevTurn: this.turn, prevCount: this.count ? { ...this.count } : null };
    this._do(m);
    if (!free) {
      this.turn = other(this.turn);
      this.ply++;
      this._updateCount();
      this.keys.push(this.key());
    }
    this.stack.push(rec);
  }

  unmake() {
    const rec = this.stack.pop();
    if (!rec) return null;
    this._undo(rec.m);
    if (!rec.free) {
      this.turn = rec.prevTurn;
      this.ply--;
      this.count = rec.prevCount;
      this.keys.pop();
    }
    return rec.m;
  }

  // ---------- counting (simplified, automatic) ----------
  tally() {
    const t = { w: { P: 0, M: 0, S: 0, N: 0, R: 0, K: 0 }, b: { P: 0, M: 0, S: 0, N: 0, R: 0, K: 0 } };
    for (const p of this.b) if (p) t[colorOf(p)][p.toUpperCase()]++;
    return t;
  }

  static pieceLimit(c) {
    if (c.R >= 2) return 8;
    if (c.R === 1) return 16;
    if (c.S >= 2) return 22;
    if (c.N >= 2) return 32;
    if (c.S === 1) return 44;
    return 64;
  }

  _updateCount() {
    const t = this.tally();
    const wo = t.w.M + t.w.S + t.w.N + t.w.R, bo = t.b.M + t.b.S + t.b.N + t.b.R;
    if (t.w.P || t.b.P) { this.count = null; return; }
    let want = null;
    if (wo === 0 && bo === 0) want = 'bare';
    else if (wo === 0 || bo === 0) want = 'piece';
    else want = 'board';
    if (want === 'bare') { this.count = { mode: 'bare', n: 0, limit: 0, by: null }; return; }
    if (!this.count || this.count.mode !== want) {
      if (want === 'piece') {
        const by = wo ? 'w' : 'b';
        this.count = { mode: 'piece', n: 0, limit: Position.pieceLimit(t[by]) * 2, by };
      } else this.count = { mode: 'board', n: 0, limit: 128, by: null };
    }
    this.count.n++;
  }

  // ---------- game status ----------
  status() {
    const color = this.turn;
    const moves = this.legalMoves();
    const check = this.inCheck(color);
    if (moves.length === 0) {
      return check
        ? { over: true, result: 'checkmate', winner: other(color), check: true }
        : { over: true, result: 'stalemate', winner: null, check: false };
    }
    const t = this.tally();
    const nonK = (c) => c.P + c.M + c.S + c.N + c.R;
    if (nonK(t.w) === 0 && nonK(t.b) === 0) return { over: true, result: 'bare', winner: null, check };
    if (this.count && this.count.mode !== 'bare' && this.count.n >= this.count.limit) return { over: true, result: 'count', winner: null, check };
    const k = this.key();
    let rep = 0;
    for (const x of this.keys) if (x === k) rep++;
    if (rep >= 3) return { over: true, result: 'repetition', winner: null, check };
    return { over: false, check };
  }

  // Describe a move as short text, e.g. "Nc3", "Pxd5", "Pd6=M+".
  notate(m, legalList) {
    const t = m.piece.toUpperCase();
    let s = t === 'P' ? '' : t;
    if (t !== 'P' && legalList) {
      const rivals = legalList.filter((x) => x.to === m.to && x.piece === m.piece && x.from !== m.from);
      if (rivals.length) s += rivals.some((x) => (x.from & 7) === (m.from & 7)) ? sqName(m.from)[1] : sqName(m.from)[0];
    }
    if (m.cap) s += (t === 'P' ? sqName(m.from)[0] : '') + 'x';
    s += sqName(m.to);
    if (m.promo) s += '=M';
    return s;
  }
}

export function perft(pos, depth) {
  if (depth === 0) return 1;
  const moves = pos.legalMoves();
  if (depth === 1) return moves.length;
  let n = 0;
  for (const m of moves) {
    pos._do(m); pos.turn = other(pos.turn);
    n += perft(pos, depth - 1);
    pos.turn = other(pos.turn); pos._undo(m);
  }
  return n;
}
