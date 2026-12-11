/**
 * The benches' drawn cards and pretend cameras, for tests elsewhere in tScore that put the desk
 * through them (#397: the camera swaying in the wind). Bench and tests only; the app never uses
 * it. Invented scores only.
 */
export {
  BENCH_CARDS,
  BENCH_COLUMN,
  BENCH_FRAME,
  benchFrames,
  type BenchCard,
  type BenchFrame,
} from './camera-bench.js';
export { simulateCamera, type CameraSetting, type CameraStep } from './camera-sim.js';
