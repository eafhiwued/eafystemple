const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

// Edit your projects here
const projects = [
  {name:"This website", who:"both", about:"Our home on GitHub Pages."},
  {name:"Engine simulator", who:"eafhiwued", about:"Look inside a four-stroke engine and rev it.", link:"engine.html"},
  {name:"V8 mechanic simulator", who:"eafhiwued", about:"Diagnose and repair a faulty V8.", link:"v8.html"},
  {name:"City driver", who:"eafhiwued", about:"Drive, earn money and upgrade your ride.", link:"drive.html"},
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

// Snow: falls and piles up. Hold and drag to roll a snowball, let go to throw it.
const canvas = $("#sky"), ctx = canvas.getContext("2d"), STEP = 4, MAX = 24, BIG = 48;
let snowing = !calm, flakes = [], balls = [], held = null, last = performance.now();
const ledges = $$("[data-snow]").map(el => ({el, h:[], start:0}));
ledges.push({el:null, h:[], start:0}); // the bottom of the screen
function resize(){ canvas.width = innerWidth; canvas.height = innerHeight; }
resize(); addEventListener("resize", resize);
const flake = (x = Math.random()*innerWidth, y = -10) =>
  ({x, y, r:1+Math.random()*2.5, vx:0, vy:1, fall:.6+Math.random()*1.2, p:Math.random()*7});

function measure(){
  ledges.forEach(l => {
    l.r = l.el ? l.el.getBoundingClientRect() : {left:-60, right:canvas.width+60, width:canvas.width+120, top:canvas.height};
    const n = Math.ceil(l.r.width/STEP);
    if (l.h.length !== n) l.h = Array.from({length:n}, (_,i) => l.h[i] ?? (snowing ? l.start : 0));
  });
}
const grow = (b, area) => b.r = Math.min(BIG, Math.sqrt(b.r*b.r + area));

// A ball soaks up the snow it touches
function collect(b){
  ledges.forEach(l => l.h.forEach((v,c) => {
    const x = l.r.left+c*STEP, top = l.r.top;
    if (v > 1 && Math.abs(x-b.x) < b.r*.7 && b.y+b.r >= top-v-6 && b.y < top) {
      const bite = Math.min(v, 4);
      l.h[c] -= bite; grow(b, bite*.9);
    }
  }));
}
function shatter(b){
  for (let i=0;i<b.r*3;i++){
    const f = flake(b.x+(Math.random()-.5)*b.r, b.y+(Math.random()-.5)*b.r);
    f.vx = b.vx*.3+Math.random()*8-4; f.vy = -Math.random()*6;
    flakes.push(f);
  }
  balls = balls.filter(x => x !== b);
}

const control = e => e.target.closest("button, input, a");
addEventListener("pointerdown", e => {
  if (!snowing || held || control(e)) return;
  const x = e.clientX, y = e.clientY;
  measure();
  let b = balls.find(b => Math.hypot(b.x-x, b.y-y) < b.r+16);
  if (!b) {
    const onPile = ledges.some(l => (l.h[Math.floor((x-l.r.left)/STEP)] > 1) && y > l.r.top-45 && y < l.r.top+15);
    if (!onPile && !flakes.some(f => Math.hypot(f.x-x, f.y-y) < 30)) return;
    b = {x, y, r:9, vx:0, vy:0, spin:0};
    balls.push(b);
    if (balls.length > 8) shatter(balls[0]);
  }
  e.preventDefault();
  held = {b, x, y, t:e.timeStamp};
  b.vx = b.vy = 0;
});
addEventListener("pointermove", e => {
  if (!held) return;
  const dt = Math.max(8, e.timeStamp-held.t);
  held.b.vx = held.b.vx*.4 + (e.clientX-held.x)/dt*16*.6;
  held.b.vy = held.b.vy*.4 + (e.clientY-held.y)/dt*16*.6;
  held.x = e.clientX; held.y = e.clientY; held.t = e.timeStamp;
});
function release(e){
  if (!held) return;
  if (e.timeStamp-held.t > 90) held.b.vx = held.b.vy = 0;
  held = null;
}
addEventListener("pointerup", release);
addEventListener("pointercancel", release);
addEventListener("touchstart", e => { if (held && !control(e)) e.preventDefault(); }, {passive:false});
addEventListener("touchmove", e => { if (held) e.preventDefault(); }, {passive:false});
addEventListener("selectstart", e => { if (held) e.preventDefault(); });

function moveBall(b, k){
  if (held && held.b === b) {
    const x = held.x, y = Math.min(held.y, canvas.height-b.r);
    b.spin += (x-b.x)/b.r; b.x = x; b.y = y;
    return collect(b);
  }
  const bottom = b.y+b.r;
  b.vy += .5*k; b.x += b.vx*k; b.y += b.vy*k;
  if ((b.x < b.r && b.vx < 0) || (b.x > canvas.width-b.r && b.vx > 0)) {
    if (Math.abs(b.vx) > 16) return shatter(b);
    b.vx *= -.6;
  }
  for (const l of ledges) {
    const top = l.r.top;
    if (b.vy >= 0 && b.x > l.r.left && b.x < l.r.right && bottom <= top+2 && b.y+b.r >= top) {
      if (b.vy > 17) return shatter(b);
      b.y = top-b.r; b.vy = b.vy > 3 ? -b.vy*.3 : 0; b.vx *= Math.pow(.98, k);
      break;
    }
  }
  b.spin += b.vx*k/b.r;
  if (Math.abs(b.vx) > .3) collect(b);
  if (b.y > canvas.height+100) balls = balls.filter(x => x !== b);
}
function drawBall(b){
  ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(90,120,180,.5)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.stroke();
}
function frame(now){
  const k = Math.min(2, (now-last)/16.7); last = now;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const color = getComputedStyle(document.documentElement).getPropertyValue("--snow");
  ctx.fillStyle = color;
  if (snowing && flakes.length < 320 && Math.random() < .8*k) flakes.push(flake());
  measure();
  const wind = Math.sin(now/4000)*.5, ease = 1-Math.pow(.965, k);
  flakes = flakes.filter(f => {
    const before = f.y;
    f.vx += (wind + Math.sin(now/700+f.p)*.4 - f.vx)*ease;
    f.vy += (f.fall - f.vy)*ease;
    f.x += f.vx*k; f.y += f.vy*k;
    for (const l of ledges) {
      const c = Math.floor((f.x-l.r.left)/STEP), s = l.r.top-l.h[c];
      if (f.vy > 0 && c>=3 && c<l.h.length-3 && before <= s && f.y >= s) {
        for (let d=-2; d<=2; d++) l.h[c+d] = Math.min(MAX, l.h[c+d]+f.r*.5);
        return false;
      }
    }
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
    return f.y < canvas.height+10;
  });
  ledges.forEach(({r, h}) => {
    for (let c=3;c<h.length-4;c++){ // piles slump smoothly
      const d = h[c]-h[c+1];
      if (Math.abs(d) > .8) { const m = (d-Math.sign(d)*.8)*.25; h[c] -= m; h[c+1] += m; }
    }
    if (!h.some(v => v > .5)) return; // no snow, nothing to draw
    ctx.beginPath(); ctx.moveTo(r.left+12, r.top);
    for (let c=3;c<h.length-3;c++)
      ctx.quadraticCurveTo(r.left+c*STEP, r.top-h[c], r.left+(c+.5)*STEP, r.top-(h[c]+h[c+1])/2);
    ctx.lineTo(r.right-12, r.top); ctx.fill();
  });
  [...balls].forEach(b => moveBall(b, k));
  balls.forEach(b => drawBall(b));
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
  if (!snowing) { flakes = []; balls = []; held = null; ledges.forEach(l => l.h.fill(0)); }
};
