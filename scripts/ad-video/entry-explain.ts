// LPに置く、サービス説明の動画(筋トレ版)の入口
// 場面の切れ目は、build.mjs が --cuts で受け取った値を window.__cuts に入れて渡す(指定がなければ、音なしの版の長さ)
import { start } from './player';
import { DEFAULT_CUTS, YOYUU, makeExplain, stillsFor } from './lpExplain';

const cuts = (window as unknown as { __cuts?: number[] }).__cuts ?? DEFAULT_CUTS;
start({ draw: makeExplain(YOYUU, cuts), duration: cuts[cuts.length - 1]!, stills: stillsFor(cuts) });
