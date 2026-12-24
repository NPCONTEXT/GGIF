// 菜单栏面板的悬停预览卡（12-13 作者：「鼠标放在预览图或者快速查看按钮上，就自动弹出预览，移开就关掉，原本点开也保留」）。
// 主进程发来要放的文件：在后面先载好、量出画面多大，换上去，再把卡片该多大告诉主进程，主进程摆好位置才亮出来（换图时不闪白）。
// 录屏还没压的一段：放原录像里这一段、循环。
const P = window.peek;
const media = document.getElementById('media');
const cap = document.getElementById('cap');
const PAD = 8; // 和 peek.css 的 body padding 一样
const CAP_H = 26;
let token = 0;

function stopOld() {
  for (const v of media.querySelectorAll('video')) {
    v.pause();
    v.removeAttribute('src');
    v.load(); // 放掉解码器
  }
}
function clear() {
  token++;
  stopOld();
  media.replaceChildren();
  cap.textContent = '';
}

P.onLoad((j) => {
  token = j.token;
  const mine = j.token;
  const isVideo = j.kind === 'video';
  const el = document.createElement(isVideo ? 'video' : 'img');
  const done = (w, h) => {
    if (mine !== token) return; // 已经换了别的
    if (!w || !h) return fail();
    const fit = Math.min(1, j.maxW / w, j.maxH / h); // 不放大超过原尺寸
    const dw = Math.max(1, Math.round(w * fit));
    const dh = Math.max(1, Math.round(h * fit));
    el.style.width = `${dw}px`;
    el.style.height = `${dh}px`;
    stopOld();
    media.replaceChildren(el);
    cap.textContent = j.caption ? j.caption.replace('{wh}', `${w}×${h}`) : '';
    P.ready({ token: mine, width: dw + PAD * 2, height: dh + PAD * 2 + (cap.textContent ? CAP_H : 0) });
  };
  const fail = () => {
    if (mine !== token) return;
    stopOld();
    const d = document.createElement('div');
    d.className = 'err';
    d.textContent = '这个文件预览不了，点「快速查看」用系统的看';
    media.replaceChildren(d);
    cap.textContent = '';
    P.ready({ token: mine, width: 220 + PAD * 2, height: 60 + PAD * 2 });
  };
  if (isVideo) {
    el.muted = true;
    el.playsInline = true;
    el.autoplay = true;
    el.loop = !j.range;
    const r = j.range;
    if (r) {
      // 只放这一段：每一帧看一眼，过了段尾就跳回段头（#t= 只管从哪开始；按帧看比 timeupdate 每秒四次准）
      const back = () => { el.currentTime = r.start; if (el.paused) el.play().catch(() => {}); };
      const watch = (_now, meta) => {
        if (mine !== token) return;
        if (meta.mediaTime >= r.end - 0.01) back();
        el.requestVideoFrameCallback(watch);
      };
      el.requestVideoFrameCallback(watch);
      el.addEventListener('ended', back);
    }
    el.addEventListener('loadedmetadata', () => done(el.videoWidth, el.videoHeight), { once: true });
    el.addEventListener('error', fail, { once: true });
    el.src = r ? `${j.url}#t=${r.start}` : j.url;
  } else {
    el.decoding = 'async';
    el.alt = '';
    el.addEventListener('load', () => done(el.naturalWidth, el.naturalHeight), { once: true });
    el.addEventListener('error', fail, { once: true });
    el.src = j.url;
  }
});
P.onClear(clear);
