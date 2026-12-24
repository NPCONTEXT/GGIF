// lessgif 在上限内找最高画质（fast.js fitQuality）的快测试：不真压，用实测的「画质值 → 体积」曲线当假编码器（12-13）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitQuality } from '../src/fast.js';

/** 按几个实测点在对数体积上插值的假编码器；记下每一次试了哪些画质值 */
function fakeEncoder(points) {
  const tried = [];
  const size = (q) => {
    const ps = [...points].sort((a, b) => a[0] - b[0]);
    if (q <= ps[0][0]) return ps[0][1];
    for (let i = 1; i < ps.length; i++) {
      const [q0, b0] = ps[i - 1];
      const [q1, b1] = ps[i];
      if (q <= q1) return Math.round(Math.exp(Math.log(b0) + ((q - q0) / (q1 - q0)) * (Math.log(b1) - Math.log(b0))));
    }
    return ps.at(-1)[1];
  };
  return { tried, encode: async (q) => { tried.push(q); return { ok: true, bytes: size(q), file: `/假/${q}.gif` }; } };
}

// 样本甲（一段录屏），900×10、195 帧，lessgif 实测（单位字节）
const SEG3 = [[45, 2520982], [46, 2558316], [52, 2817039], [73, 4837705], [78, 5367031], [82, 6021291], [89, 7596042], [94, 11387931], [97, 14195893], [100, 21223714]];
const LIMIT = 9.9e6;

test('推算偏低、两轮试完远没用满上限：再插值一轮，不停在低画质（12-13：原来停在画质值 52、2.82MB）', async () => {
  const f = fakeEncoder(SEG3);
  const r = await fitQuality(f.encode, LIMIT, { floor: 45, qPred: 45.5, rounds: 2 });
  assert.ok(r.best, '要有装得下的');
  assert.ok(r.best.q >= 85 && r.best.bytes <= LIMIT, `应该到画质值 85 以上：${r.best.q}，${r.best.bytes} 字节`);
  assert.equal(f.tried.length, 7, `三轮共 7 次：${f.tried.join(',')}`);
});

test('平常的段（第二轮就贴近上限）：不多试一轮', async () => {
  // 样本乙（另一段录屏）：第二轮试到画质值 68、9.26MB 就停
  const f = fakeEncoder([[53, 6229480], [59, 7563573], [65, 8972257], [68, 9259201], [69, 9382555], [100, 17850116]]);
  const r = await fitQuality(f.encode, LIMIT, { floor: 45, qPred: 59, rounds: 2 });
  assert.ok(r.best.bytes >= LIMIT * 0.9, `贴近上限：${r.best.q}，${r.best.bytes}`);
  assert.ok(f.tried.length <= 5, `最多两轮 5 次：${f.tried.join(',')}`);
});

test('画质值 100 都装得下：到顶就停，不多试', async () => {
  const f = fakeEncoder([[62, 2670003], [68, 2992871], [74, 3174475], [100, 8354632]]);
  const r = await fitQuality(f.encode, LIMIT, { floor: 45, qPred: 68, rounds: 2 });
  assert.equal(r.best.q, 100);
  assert.ok(f.tried.length <= 5, `${f.tried.join(',')}`);
});
