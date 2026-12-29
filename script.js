const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

// Edit your projects here
const projects = [
  {name:"This website", who:"both", about:"Our home on GitHub Pages."},
  {name:"Engine simulator", who:"eafhiwued", about:"Look inside a four-stroke engine and rev it.", link:"engine.html"},
  {name:"Project by stemple", who:"stemple", about:"Describe it here."}
];
function show(who){
  $("#list").replaceChildren(...projects.filter(p => who==="all" || p.who===who || p.who==="both").map(p => {
    const li = document.createElement("li"), b = document.createElement("strong");
    const t = document.createElement(p.link ? "a" : "span");
    t.textContent = p.name; if (p.link) { t.href = p.link; t.style.color = "inherit"; }
    b.append(t); li.append(b, p.about); return li;
  }));
  $$("[data-who]").forEach(x => x.setAttribute("aria-pressed", x.dataset.who===who));
}
$$("[data-who]").forEach(x => x.onclick = () => show(x.dataset.who));
show("all");

[..."eafystemple"].forEach(c => {
  const s = document.createElement("span"); s.textContent = c; s.ariaHidden = "true"; $("h1").append(s);
});
$("#year").textContent = new Date().getFullYear();
$("#theme").onclick = e => {
  const light = document.documentElement.dataset.theme !== "light";
  document.documentElement.dataset.theme = light ? "light" : "dark";
  e.target.textContent = light ? "Dark mode" : "Light mode";
};

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!calm) $$(".card").forEach(card => {
  card.onpointermove = e => {
    const r = card.getBoundingClientRect(), x = (e.clientX-r.left)/r.width, y = (e.clientY-r.top)/r.height;
    card.style.setProperty("--x", x*100+"%"); card.style.setProperty("--y", y*100+"%");
    card.style.transform = `perspective(700px) rotateX(${(.5-y)*8}deg) rotateY(${(x-.5)*8}deg)`;
  };
  card.onpointerleave = () => card.style.transform = "";
});

// Snow: drifts on the wind, piles up, and can be picked up and thrown
const canvas = $("#sky"), ctx = canvas.getContext("2d"), STEP = 4, MAX = 22;
let snowing = !calm, flakes = [], held = null, last = performance.now(), px = 0, py = 0;
const ledges = $$("[data-snow]").map(el => ({el, h:[]}));
function resize(){ canvas.width = innerWidth; canvas.height = innerHeight; }
resize(); addEventListener("resize", resize);
const flake = (x = Math.random()*innerWidth, y = -10) =>
  ({x, y, r:1+Math.random()*2.5, vx:0, vy:1, fall:.6+Math.random()*1.2, p:Math.random()*7});

// Moves snow within reach of (x, y) out of the piles and the air into the hand
function scoop(x, y, out){
  flakes = flakes.filter(f => {
    if (out.length < 220 && Math.hypot(f.x-x, f.y-y) < 34) { out.push(f); return false; }
    return true;
  });
  ledges.forEach(l => {
    const r = l.el.getBoundingClientRect();
    l.h.forEach((v,c) => {
      const sx = r.left+c*STEP;
      if (v > 1 && out.length < 220 && Math.abs(sx-x) < 30 && Math.abs(r.top-v/2-y) < 34) {
        for (let i=0;i<v/4;i++) out.push(flake(sx, r.top-Math.random()*v));
        l.h[c] = 0;
      }
    });
  });
}
const control = e => e.target.closest("button, input, a");
addEventListener("pointerdown", e => {
  if (!snowing || control(e)) return;
  const got = [];
  scoop(e.clientX, e.clientY, got);
  if (!got.length) return;
  e.preventDefault();
  got.forEach(f => { const a = Math.random()*7, d = Math.sqrt(Math.random())*22; f.ox = Math.cos(a)*d; f.oy = Math.sin(a)*d; });
  held = {flakes:got, x:e.clientX, y:e.clientY, vx:0, vy:0, t:e.timeStamp};
});
addEventListener("pointermove", e => {
  const speed = Math.hypot(e.clientX-px, e.clientY-py);
  px = e.clientX; py = e.clientY;
  if (held) {
    const dt = Math.max(8, e.timeStamp-held.t);
    held.vx = held.vx*.4 + (px-held.x)/dt*16*.6;
    held.vy = held.vy*.4 + (py-held.y)/dt*16*.6;
    held.x = px; held.y = py; held.t = e.timeStamp;
  } else if (speed > 22) { // a fast swipe brushes snow off
    const got = [];
    scoop(px, py, got);
    got.forEach(f => { f.vx = Math.random()*6-3; f.vy = -Math.random()*3; flakes.push(f); });
  }
});
function release(e){
  if (!held) return;
  const still = e.timeStamp-held.t > 90; // held still, so just drop it
  held.flakes.forEach(f => {
    f.vx = (still ? 0 : held.vx) + Math.random()*2-1;
    f.vy = (still ? 0 : held.vy) + Math.random()*2-1;
    flakes.push(f);
  });
  held = null;
}
addEventListener("pointerup", release);
addEventListener("pointercancel", release);
// Stops phones from scrolling while you grab snow
addEventListener("touchstart", e => { if (held && !control(e)) e.preventDefault(); }, {passive:false});
addEventListener("touchmove", e => { if (held) e.preventDefault(); }, {passive:false});
addEventListener("selectstart", e => { if (held) e.preventDefault(); });

function dot(f){ ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
function frame(now){
  const k = Math.min(3, (now-last)/16.7); last = now;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--snow");
  if (snowing && flakes.length < 320 && Math.random() < .8*k) flakes.push(flake());
  const rects = ledges.map(l => {
    const r = l.el.getBoundingClientRect(), n = Math.ceil(r.width/STEP);
    if (l.h.length !== n) l.h = Array(n).fill(0);
    return r;
  });
  const wind = Math.sin(now/4000)*.5;
  const ease = 1-Math.pow(.965, k);
  flakes = flakes.filter(f => {
    const before = f.y;
    f.vx += (wind + Math.sin(now/700+f.p)*.4 - f.vx)*ease;
    f.vy += (f.fall - f.vy)*ease;
    f.x += f.vx*k; f.y += f.vy*k;
    if ((f.x < 0 && f.vx < 0) || (f.x > canvas.width && f.vx > 0)) f.vx *= -.6;
    for (let i=0;i<ledges.length;i++){
      const r = rects[i], h = ledges[i].h, c = Math.floor((f.x-r.left)/STEP);
      if (f.vy > 0 && c>=3 && c<h.length-3 && before <= r.top-h[c] && f.y >= r.top-h[c]) {
        h[c] = Math.min(MAX, h[c] + f.r*1.2);
        return false;
      }
    }
    dot(f); return f.y < canvas.height+10;
  });
  ledges.forEach((l,i) => {
    const r = rects[i], h = l.h;
    // Tall spots slide into their neighbours, so piles flow
    for (let c=3;c<h.length-4;c++){
      const d = h[c]-h[c+1];
      if (Math.abs(d) > .8) { const m = (d-Math.sign(d)*.8)*.25; h[c] -= m; h[c+1] += m; }
    }
    ctx.beginPath(); ctx.moveTo(r.left+12, r.top+2);
    for (let c=3;c<h.length-3;c++)
      ctx.quadraticCurveTo(r.left+c*STEP, r.top-h[c]+1, r.left+(c+.5)*STEP, r.top-(h[c]+(h[c+1]||0))/2+1);
    ctx.lineTo(r.right-12, r.top+2); ctx.fill();
  });
  if (held) {
    scoop(held.x, held.y, held.flakes);
    held.flakes.forEach(f => {
      if (f.ox === undefined) { f.ox = Math.random()*36-18; f.oy = Math.random()*36-18; }
      f.x += (held.x+f.ox-f.x)*.35; f.y += (held.y+f.oy-f.y)*.35; dot(f);
    });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

$(".shelf").onsubmit = e => {
  e.preventDefault();
  $("#echo").textContent = $("#msg").value || "Snow!";
  $("#msg").value = "";
  if (snowing) for (let i=0;i<150;i++) flakes.push(flake(Math.random()*innerWidth, -Math.random()*250));
};
const snowBtn = $("#snowBtn");
snowBtn.setAttribute("aria-pressed", snowing);
snowBtn.onclick = () => {
  snowing = !snowing;
  snowBtn.setAttribute("aria-pressed", snowing);
  if (!snowing) { flakes = []; held = null; ledges.forEach(l => l.h.fill(0)); }
};
