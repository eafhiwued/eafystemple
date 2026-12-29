const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

// Edit your projects here
const projects = [
  {name:"This website", who:"both", about:"Our home on GitHub Pages."},
  {name:"Project by eafhiwued", who:"eafhiwued", about:"Describe it here."},
  {name:"Project by stemple", who:"stemple", about:"Describe it here."}
];
function show(who){
  $("#list").replaceChildren(...projects.filter(p => who==="all" || p.who===who || p.who==="both").map(p => {
    const li = document.createElement("li"), b = document.createElement("strong");
    b.textContent = p.name; li.append(b, p.about); return li;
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

// Snow
const canvas = $("#sky"), ctx = canvas.getContext("2d"), STEP = 4, MAX = 18;
let snowing = !calm, flakes = [];
const ledges = $$("[data-snow]").map(el => ({el, h:[]}));
function resize(){ canvas.width = innerWidth; canvas.height = innerHeight; }
resize(); addEventListener("resize", resize);
const flake = (x = Math.random()*innerWidth, y = -10) =>
  ({x, y, r:1+Math.random()*2.5, vx:Math.random()*.6-.3, vy:.6+Math.random()*1.2});

function dot(f){ ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
function frame(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--snow");
  if (snowing && flakes.length < 260 && Math.random() < .7) flakes.push(flake());
  const rects = ledges.map(l => {
    const r = l.el.getBoundingClientRect(), n = Math.ceil(r.width/STEP);
    if (l.h.length !== n) l.h = Array(n).fill(0);
    return r;
  });
  flakes = flakes.filter(f => {
    const before = f.y; f.x += f.vx; f.y += f.vy;
    for (let i=0;i<ledges.length;i++){
      const r = rects[i], h = ledges[i].h, c = Math.floor((f.x-r.left)/STEP);
      if (c>=3 && c<h.length-3 && before <= r.top-h[c] && f.y >= r.top-h[c]) {
        for (let d=-3; d<=3; d++) if (h[c+d] !== undefined) h[c+d] = Math.min(MAX, h[c+d] + f.r*(1-Math.abs(d)/4)*.6);
        return false;
      }
    }
    dot(f); return f.y < canvas.height+10;
  });
  ledges.forEach((l,i) => {
    const r = rects[i];
    ctx.beginPath(); ctx.moveTo(r.left+12, r.top+2);
    l.h.forEach((v,c) => { if (c>=3 && c<l.h.length-3) ctx.lineTo(r.left+c*STEP, r.top-v+1); });
    ctx.lineTo(r.right-12, r.top+2); ctx.fill();
  });
  requestAnimationFrame(frame);
}
frame();

addEventListener("pointermove", e => ledges.forEach(l => {
  const r = l.el.getBoundingClientRect();
  if (e.clientY < r.top-30 || e.clientY > r.top+20) return;
  l.h.forEach((v,c) => {
    const x = r.left+c*STEP;
    if (v > 1 && Math.abs(x-e.clientX) < 20) {
      l.h[c] = 0;
      if (flakes.length < 500) flakes.push({...flake(x, r.top+4), vx:Math.random()*4-2});
    }
  });
}));
$(".shelf").onsubmit = e => {
  e.preventDefault();
  $("#echo").textContent = $("#msg").value || "Snow!";
  $("#msg").value = "";
  for (let i=0;i<150;i++) flakes.push(flake(Math.random()*innerWidth, -Math.random()*250));
};
const snowBtn = $("#snowBtn");
snowBtn.setAttribute("aria-pressed", snowing);
snowBtn.onclick = () => {
  snowing = !snowing;
  snowBtn.setAttribute("aria-pressed", snowing);
  if (!snowing) { flakes = []; ledges.forEach(l => l.h.fill(0)); }
};
