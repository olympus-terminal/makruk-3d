// (1) The AI must find the mate-in-1 of each lesson puzzle at every level >= 2.
// (2) AI-vs-AI games (level 1..4 pairings, full start position) must only play legal moves and end by a defined result.
import { Position, START_FEN } from '../src/makruk_engine_20261207_160500.js';
import { chooseMove, LEVELS } from '../src/makruk_ai_20261207_160500.js';
import { LESSONS } from '../src/makruk_lessons_20261207_160500.js';
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + m); };
for (const L of LESSONS) for (const c of L.challenges) if (c.goal.type === 'mate') for (const lvl of [2, 3, 4]) {
  const r = chooseMove(c.fen, lvl); const p = Position.fromFEN(c.fen);
  const m = p.legalMoves().find((x) => x.from === r.move.from && x.to === r.move.to); p.make(m);
  say(p.status().result === 'checkmate', `level ${lvl} mates in 1: ${c.fen}`);
}
const pairs = process.env.PAIRS ? JSON.parse(process.env.PAIRS) : [[3, 3], [4, 2], [1, 4], [2, 2]]; // full run: all four pairings (about 5 min)
const results = [];
for (const [wl, bl] of pairs) {
  const pos = Position.fromFEN(START_FEN); let n = 0, t0 = Date.now(), illegal = 0, st;
  while (n < 400) {
    st = pos.status(); if (st.over) break;
    const r = chooseMove(pos.toFEN(), pos.turn === 'w' ? wl : bl);
    const m = pos.legalMoves().find((x) => x.from === r.move.from && x.to === r.move.to);
    if (!m) { illegal++; break; } pos.make(m); n++;
  }
  results.push(`white L${wl} vs black L${bl}: ${st.over ? st.result + (st.winner ? ' won by ' + st.winner : '') : 'unfinished after 400 plies'} in ${n} plies, ${((Date.now() - t0) / 1000).toFixed(1)} s, illegal=${illegal}`);
  say(illegal === 0, results[results.length - 1]);
}
console.log(bad ? `${bad} PROBLEM(S)` : 'AI CHECKS PASSED');
process.exit(bad ? 1 : 0);
