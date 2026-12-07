// Verifies every lesson challenge with the engine: goals are reachable, mate puzzles have a mate in one,
// and a reach/capture target is reachable by the student's piece in free mode (breadth-first search).
import { Position, sqFromName, sqName, colorOf } from '../src/makruk_engine_20261207_160500.js';
import { LESSONS } from '../src/makruk_lessons_20261207_160500.js';
let bad = 0;
const say = (ok, msg) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + msg); };
for (const L of LESSONS) for (const [i, c] of L.challenges.entries()) {
  const tag = `${L.id}#${i + 1}`;
  const pos = Position.fromFEN(c.fen);
  const g = c.goal;
  if (g.type === 'mate') {
    const mates = pos.legalMoves().filter((m) => { pos.make(m); const st = pos.status(); pos.unmake(); return st.result === 'checkmate'; });
    say(mates.length >= 1, `${tag} mate-in-1 moves: ${mates.map((m) => pos.notate(m)).join(', ') || 'NONE'}`);
  } else if (g.type === 'reach' || g.type === 'capture' || g.type === 'promote') {
    // BFS over states of the student's single mobile piece (other pieces static; captures remove pieces).
    const side = c.side, start = pos.toFEN();
    const seen = new Set([pos.b.join('|')]); let frontier = [pos.clone()], depth = 0, found = -1;
    const free = c.mode === 'free';
    while (frontier.length && found < 0 && depth < 8) {
      depth++; const next = [];
      for (const p of frontier) {
        for (let s = 0; s < 64 && found < 0; s++) {
          const q = p.b[s]; if (!q || colorOf(q) !== side) continue;
          const ms = free ? p.freeMoves(s) : (p.turn = side, p.legalMoves(s));
          for (const m of ms) {
            const hit = (g.type === 'reach' && m.to === sqFromName(g.sq)) || (g.type === 'capture' && m.to === sqFromName(g.sq) && m.cap) || (g.type === 'promote' && m.promo);
            if (hit) { found = depth; break; }
            const n = p.clone(); n._do(m); const k = n.b.join('|');
            if (!seen.has(k)) { seen.add(k); next.push(n); }
          }
        }
      }
      frontier = next;
    }
    say(found > 0, `${tag} ${g.type} ${g.sq || ''} solvable in ${found} move(s)  [${c.mode}]`);
  } else if (g.type === 'legal') {
    say(pos.inCheck(pos.turn) && pos.legalMoves().length > 1, `${tag} in check with ${pos.legalMoves().length} legal replies`);
  } else say(true, `${tag} ${g.type}`);
}
console.log(bad ? `${bad} PROBLEM(S)` : 'ALL LESSON CHALLENGES VERIFIED');
process.exit(bad ? 1 : 0);
