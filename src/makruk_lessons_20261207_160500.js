// Lesson content for the ExplainerSite. Created 2026-12-07.
// A challenge is {prompt, hint, fen, mode, side, goal}:
//   mode 'free' = practice board: pieces of `side` can be dragged one after another, no turns, no check rules.
//   mode 'real' = full rules and turns (check, checkmate), the student plays `side` and the opponent does not answer.
//   goal: {type:'reach', sq} | {type:'capture', sq} | {type:'promote'} | {type:'mate'} | {type:'legal'}
import { START_FEN } from './makruk_engine_20261207_160500.js';

export const HOW = {
  K: { rule: 'One step in any direction, but never onto a square an enemy piece attacks.', short: 'one step any way' },
  M: { rule: 'One step diagonally, in any of the four diagonal directions. The weakest piece besides the Bia.', short: 'one step diagonally' },
  S: { rule: 'One step diagonally (4 ways) or one step straight forward. It cannot go backward or sideways.', short: 'one step diagonally or forward' },
  N: { rule: 'An L-shape: two squares one way, one square across. It jumps over any piece in between.', short: 'L-shaped jump' },
  R: { rule: 'Any number of squares along a rank or file, but it cannot jump over pieces.', short: 'slides along ranks and files' },
  P: { rule: 'One step straight forward onto an empty square. It captures one step diagonally forward. On the 6th rank it becomes a Met.', short: 'steps forward, captures diagonally' },
};

export const LESSONS = [
  {
    id: 'intro', title: 'The board and the armies', icon: '♟',
    blurb: 'Meet all 32 pieces.',
    text: `<p>Makruk is the Thai cousin of chess, played for centuries. Two armies of <b>16 pieces</b> face each other on an 8×8 board. You win by <b>checkmating</b> the enemy Khun (king).</p>
      <p>The <b>Bia</b> (pawns) start on the <b>3rd rank</b>, not the 2nd. The Khun and the Met stand in the center of the back rank, and the setup is rotated 180°, so the two Khuns do <i>not</i> face each other.</p>
      <p>Tap a piece below to see where its kind stands on the board. Then <b>drag</b> any piece to feel how it moves. Use the mouse to orbit and zoom.</p>`,
    tour: true,
    challenges: [{ prompt: 'Explore: drag any White piece and see where it may go.', fen: START_FEN, mode: 'free', side: 'w', goal: { type: 'none' }, practice: true }],
  },
  {
    id: 'khun', title: 'Khun · the king', icon: '♚',
    blurb: 'One step, but stay safe.',
    text: `<p>The <b>Khun</b> (ขุน) steps one square in any direction. Lose it and the game is lost, so it can never step onto a square an enemy piece attacks.</p>`,
    challenges: [
      { prompt: 'Walk the Khun to the glowing square, one step at a time.', fen: '8/8/8/8/8/8/8/3K4 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'reach', sq: 'e4' } },
      { prompt: 'The Black Rua on e8 guards the whole e-file. Get the Khun to c5 without stepping into the Rua\'s fire.', hint: 'Try stepping to e4 or e5 first: the board will tell you why it is not allowed.', fen: '4r2k/8/8/8/3K4/8/8/8 w - - 0 1', mode: 'real', side: 'w', goal: { type: 'reach', sq: 'c5' } },
    ],
  },
  {
    id: 'rua', title: 'Rua · the boat', icon: '♜',
    blurb: 'The strongest piece.',
    text: `<p>The <b>Rua</b> (เรือ, "boat") slides any distance along a rank or file, but cannot jump. It is the most powerful piece in Makruk, worth about two Khon.</p>`,
    challenges: [
      { prompt: 'Reach the glowing square. It takes two moves.', fen: '8/8/8/8/8/8/8/R7 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'reach', sq: 'f6' } },
      { prompt: 'Capture the Black Ma. Your own Bia on d4 blocks the 4th rank, so the Rua must go around it.', hint: 'Slide up the a-file, across the 5th rank, then down onto the Ma.', fen: '8/8/8/8/R2P2n1/8/8/8 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'capture', sq: 'g4' } },
    ],
  },
  {
    id: 'ma', title: 'Ma · the horse', icon: '♞',
    blurb: 'Jumps over everything.',
    text: `<p>The <b>Ma</b> (ม้า, "horse") moves in an L: two squares in one direction and one square across. It is the only piece that <b>jumps over others</b>.</p>`,
    challenges: [
      { prompt: 'Hop the Ma to the glowing square in two jumps.', fen: '8/8/8/8/8/8/8/1N6 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'reach', sq: 'e4' } },
      { prompt: 'The Ma is boxed in by pawns, but jumping ignores them. Capture the Black Rua.', fen: '8/8/4r3/3p4/2PNp3/3P4/8/8 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'capture', sq: 'e6' } },
    ],
  },
  {
    id: 'khon', title: 'Khon · the general', icon: '♝',
    blurb: 'Diagonals plus one step forward.',
    text: `<p>The <b>Khon</b> (โคน) steps one square diagonally in any direction, or one square <b>straight forward</b>. It never moves backward or sideways, except diagonally.</p>`,
    challenges: [
      { prompt: 'March the Khon to the glowing square.', fen: '8/8/8/8/8/2S5/8/8 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'reach', sq: 'e5' } },
      { prompt: 'Capture the Black Rua straight ahead. The Khon may take what is in front of it.', fen: '8/8/8/3r4/3S4/8/8/8 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'capture', sq: 'd5' } },
    ],
  },
  {
    id: 'met', title: 'Met · the minister', icon: '♛',
    blurb: 'One diagonal step.',
    text: `<p>The <b>Met</b> (เม็ด) steps one square diagonally. It is much weaker than the chess queen, which is why the Rua is the big gun in Makruk. A Met only ever reaches squares of its own color.</p>`,
    challenges: [
      { prompt: 'Zigzag the Met to the glowing square.', fen: '8/8/8/8/8/3M4/8/8 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'reach', sq: 'e6' } },
      { prompt: 'Capture the Black Khon with the Met.', fen: '8/8/8/5s2/8/3M4/8/8 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'capture', sq: 'f5' } },
    ],
  },
  {
    id: 'bia', title: 'Bia · the cowrie shell', icon: '♟',
    blurb: 'Forward step, diagonal capture.',
    text: `<p>The <b>Bia</b> (เบี้ย, a cowrie shell once used as money) steps <b>one square forward</b>. There is no double step and no en passant. It captures <b>one square diagonally forward</b>, so a piece directly in front blocks it.</p>`,
    challenges: [
      { prompt: 'Step the Bia forward to the glowing square.', fen: '8/8/8/8/8/3P4/8/8 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'reach', sq: 'd4' } },
      { prompt: 'The Black Bia on d5 blocks you. Capture diagonally instead.', fen: '8/8/8/3pp3/3P4/8/8/8 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'capture', sq: 'e5' } },
    ],
  },
  {
    id: 'promo', title: 'Promotion', icon: '★',
    blurb: 'A Bia becomes a Met.',
    text: `<p>A Bia that reaches the <b>6th rank</b> (counted from its own side) is promoted. It always becomes a <b>Met</b>, never a Rua. Black promotes on the 3rd rank.</p>`,
    challenges: [
      { prompt: 'March the Bia up the board until it promotes.', fen: '8/8/8/8/8/1P6/8/8 w - - 0 1', mode: 'free', side: 'w', goal: { type: 'promote' } },
    ],
  },
  {
    id: 'check', title: 'Check', icon: '!',
    blurb: 'Your Khun is attacked.',
    text: `<p>When a Khun is attacked it is in <b>check</b> and must be rescued at once. There are three ways: <b>move</b> the Khun, <b>capture</b> the attacker, or <b>block</b> the line with another piece. You may never make a move that leaves your own Khun in check.</p>`,
    challenges: [
      { prompt: 'Your Khun is in check from the Black Rua. Make any move that rescues it. There are several.', hint: 'The Ma on d3 can block on e5. The Khun can also step aside.', fen: '4r2k/8/8/8/8/3N4/8/4K3 w - - 0 1', mode: 'real', side: 'w', goal: { type: 'legal' } },
    ],
  },
  {
    id: 'mate', title: 'Checkmate', icon: '#',
    blurb: 'Deliver the final blow.',
    text: `<p><b>Checkmate</b> is check with no escape: the Khun cannot move away, the attacker cannot be captured and the line cannot be blocked. That ends the game. If a player has no legal move but is <i>not</i> in check, it is stalemate, a draw.</p>`,
    challenges: [
      { prompt: 'Mate in one: find the move that traps the Black Khun in the corner.', hint: 'Your Rua can reach the back rank, and your Khun already covers the escape squares.', fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1', mode: 'real', side: 'w', goal: { type: 'mate' } },
      { prompt: 'Mate in one again, with a different corner.', fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1', mode: 'real', side: 'w', goal: { type: 'mate' } },
      { prompt: 'Mate in one with the Ma. The Black Khun is boxed in by its own pieces.', hint: 'Look for a square from where the Ma attacks the Khun and no black piece can take it.', fen: '6rk/6pp/8/4N3/8/8/8/K7 w - - 0 1', mode: 'real', side: 'w', goal: { type: 'mate' } },
    ],
  },
  {
    id: 'draw', title: 'Draws and counting', icon: '=',
    blurb: 'How a long ending is stopped.',
    text: `<p>Without Bia a game could last forever, so Makruk has <b>counting rules</b>. When no Bia are left, a counter starts:</p>
      <p>· <b>Board's honor:</b> if both sides still have pieces, the game is drawn after <b>64 moves each</b>.<br>
      · <b>Piece's honor:</b> if one side is down to a bare Khun, the stronger side must mate within a limit set by its best pieces: <b>two Rua 8</b>, one Rua 16, two Khon 22, two Ma 32, one Khon 44, otherwise 64 moves.</p>
      <p>A draw also comes from stalemate, threefold repetition, or two bare Khuns. This site counts automatically (a simplified version of the official counting) and shows the counter while it runs.</p>`,
    challenges: [],
  },
];
