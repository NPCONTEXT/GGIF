// 画质分对齐（12-13；11-01 查出的错一帧）：从中段、不在帧上的时刻起剪时，成品和原片要从同一帧对起比。
// 原来原片那一路第一帧时间略大于 0，fps=…:round=up 把它排到第 2 格，成品从第 0 格起，按时间配对就差一格，SSIM / VMAF 被算低，
// 快路子被误判不过线、改走慢的 lessgif（12-13 他定快路子上限放到 60，要靠打分对齐才在主界面剪的段上生效）。
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ffmpeg } from '../src/tools.js';
import { probe, colorPlan } from '../src/probe.js';
import { encodeFromSource } from '../src/frames.js';
import { score } from '../src/quality.js';

let dir;
let video;
let info;
let color;
const PALETTE = 'palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3';
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'gifkit-align-'));
  video = path.join(dir, '图案.mp4');
  await ffmpeg(['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30:duration=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-g', '15', video]);
  info = await probe(video);
  color = colorPlan(info);
});
after(async () => { await rm(dir, { recursive: true, force: true }); });

test('画质分：从中段、不在帧上的时刻起剪，成品和原片按同一帧对齐（原来错开一格，分数被算低）', async () => {
  const out = path.join(dir, '中段.gif');
  await encodeFromSource({ file: video, info, color, start: 0.513, dur: 2, width: 160, fps: 10, palette: PALETTE, out });
  const sc = await score(out, { ref: video, info, color, start: 0.513, dur: 2, fps: 10, vmaf: false });
  const zero = path.join(dir, '从头.gif');
  await encodeFromSource({ file: video, info, color, start: 0, dur: 2, width: 160, fps: 10, palette: PALETTE, out: zero });
  const sc0 = await score(zero, { ref: video, info, color, start: 0, dur: 2, fps: 10, vmaf: false });
  console.log(`中段起 SSIM ${sc.ssim}，从头起 SSIM ${sc0.ssim}`);
  assert.ok(sc.ssim > sc0.ssim - 0.01, `中段起和从头起压法一样，分数应该差不多：${sc.ssim} 对 ${sc0.ssim}`);
});
