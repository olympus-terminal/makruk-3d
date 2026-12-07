// Web Worker entry: receives {id, fen, level}, replies {id, result}. Bundled to text and started from a Blob URL
// by makruk_main, so the site also works when index.html is opened straight from disk (file://).
import { chooseMove } from './makruk_ai_20261207_160500.js';

self.onmessage = (e) => {
  const { id, fen, level } = e.data;
  let result = null;
  try { result = chooseMove(fen, level); } catch (err) { result = { error: String(err) }; }
  self.postMessage({ id, result });
};
