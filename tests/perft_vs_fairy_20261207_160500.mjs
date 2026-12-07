// Compares perft node counts of the ExplainerSite engine with Fairy-Stockfish 14 (variant makruk).
// Usage: node tests/perft_vs_fairy_20261207_160500.mjs   (writes tests/perft_results_*.txt via stdout redirect)
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { Position, perft, START_FEN } from '../src/makruk_engine_20261207_160500.js';

const FSF = homedir() + '/tools/fairy-stockfish_14_20261019/fairy-stockfish_x86-64-bmi2';
const POSITIONS = [
  ['start', START_FEN, 4],
  ['midgame', 'r1sm1s1r/1n2k1n1/ppp1pppp/3p4/4P3/PPPP1PPP/1N3N2/R1SKMS1R w - - 0 1', 3],
  ['promo white (b5, c5 pawns, Black Rua)', '3k4/8/8/1PP5/8/8/8/r2K4 w - - 0 1', 4],
  ['promo black', '4k3/8/8/8/8/1p1p4/8/3K4 b - - 0 1', 4],
  ['check evasions', '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1', 4],
  ['Khon forward, both sides', '4k3/8/3s4/8/8/3S4/8/4K3 w - - 0 1', 4],
  ['Ma and Met', '4k3/2n5/8/3M4/8/2N5/8/4K3 b - - 0 1', 4],
  ['two Rua endgame', '4k3/8/8/8/8/8/8/R3K2R w - - 0 1', 4],
  ['bare Khuns', '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 5],
];
let bad = 0;
for (const [name, fen, depth] of POSITIONS) {
  const input = `setoption name UCI_Variant value makruk\nposition fen ${fen}\ngo perft ${depth}\nquit\n`;
  const out = spawnSync(FSF, [], { input, encoding: 'utf8' }).stdout;
  const m = out.match(/Nodes searched:\s*(\d+)/);
  const ref = m ? +m[1] : NaN;
  const mine = perft(Position.fromFEN(fen), depth);
  const ok = ref === mine;
  if (!ok) bad++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} depth ${depth}  engine=${mine}  fairy=${ref}  ${name}  [${fen}]`);
}
console.log(bad ? `${bad} MISMATCH(ES)` : 'ALL MATCH');
process.exit(bad ? 1 : 0);
