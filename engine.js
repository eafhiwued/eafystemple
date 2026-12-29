const $ = s => document.querySelector(s);
const c = $("#engine"), g = c.getContext("2d");
const parts = {
  plug: {name:"Spark plug", area:[192,142,36,58]},
  intake: {name:"Intake valve", area:[154,78,42,120]},
  exhaust: {name:"Exhaust valve", area:[224,78,42,120]},
  piston: {name:"Piston", area:[142,220,136,58]},
  rod: {name:"Connecting rod", area:[190,282,40,130]}
};
let broken = new Set(), timer = 15 + Math.random()*25;
const ratios = {1:3.6, 2:2.2, 3:1.5, 4:1.1, 5:.85, R:3.5};
let gear = "N", speed = 0, shifting = 0, turn = 0;
let press = 0, pedalPress = 0, clutchPress = 0, clutchPointer = false, clutch = 0, brake = 0;
let throttle = 0, angle = 0, rpm = 0, running = false, paused = false, slow = true, muted = false, last = performance.now();
let audio, source, filter, volume;

const strokes = [
  ["Intake", "The intake valve opens and the falling piston pulls in air and fuel."],
  ["Compression", "Both valves close and the rising piston squeezes the mixture."],
  ["Combustion", "The spark plug fires and the burning gas pushes the piston down."],
  ["Exhaust", "The exhaust valve opens and the rising piston pushes out burnt gas."]
];

// One exhaust thump, looped faster as the revs rise
function makeSound(){
  audio = new (window.AudioContext || window.webkitAudioContext)();
  const rate = audio.sampleRate, buf = audio.createBuffer(1, rate/12, rate), d = buf.getChannelData(0);
  for (let i=0;i<d.length;i++){
    const t = i/rate;
    d[i] = (Math.sin(2*Math.PI*70*t)*.8 + (Math.random()*2-1)*.35) * Math.exp(-t*55) * Math.min(1, i/100);
  }
  source = audio.createBufferSource(); source.buffer = buf; source.loop = true;
  filter = audio.createBiquadFilter(); volume = audio.createGain(); volume.gain.value = 0;
  source.connect(filter).connect(volume).connect(audio.destination);
  source.start();
}

function line(x1,y1,x2,y2,w,color){
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = "round";
  g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke();
}
function circle(x,y,r,color){ g.fillStyle = color; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
function box(x,y,w,h,color){ g.fillStyle = color; g.fillRect(x,y,w,h); }

function draw(throttle){
  g.clearRect(0,0,420,560);
  const a = angle*Math.PI/180, stroke = Math.floor(angle/180), t = (angle%180)/180;
  const R = 60, L = 160;
  const pin = 470 - (R*Math.cos(a) + Math.sqrt(L*L - (R*Math.sin(a))**2));
  const top = pin-30, cx = 210+R*Math.sin(a), cy = 470-R*Math.cos(a);

  // Ports, then the gas inside the cylinder
  box(20,120,180,60,"#33407a"); box(220,120,180,60,"#4a3a55");
  g.fillStyle = "#9fb0e8"; g.font = "16px sans-serif";
  g.fillText("Intake", 24, 108); g.fillText("Exhaust", 340, 108);
  const gas = [`rgba(94,200,255,${.25+throttle*.4})`, `rgba(94,200,255,${.35+t*.5})`,
    `rgba(255,${Math.round(100+140*(1-t))},40,${1-t*.6})`, "rgba(160,160,175,.6)"][stroke];
  box(140,190,140,top-190, running || angle ? gas : "#26306a");

  // Flowing gas particles
  if (stroke === 0 || stroke === 3) {
    g.globalAlpha = Math.sin(t*Math.PI);
    for (let i=0;i<8+throttle*18;i++){
      const p = (i*.137 + t*2)%1, wob = (i*37)%36;
      if (stroke === 0) circle(30+p*150, 132+wob+(p>.85 ? (p-.85)*250 : 0), 4, "#7fd8ff");
      else circle(240+p*150, 132+wob+(p<.15 ? (.15-p)*250 : 0), 4, "#c4c4d0");
    }
    g.globalAlpha = 1;
  }

  // Cylinder walls and head
  line(136,185,136,420,8,"#8c9ad0"); line(284,185,284,420,8,"#8c9ad0");
  line(136,185,155,185,8,"#8c9ad0"); line(195,185,225,185,8,"#8c9ad0"); line(265,185,284,185,8,"#8c9ad0");

  // Valves
  const lift = s => stroke === s ? Math.sin(t*Math.PI)*22 : 0;
  [[175,lift(0),"#5eead4"],[245,lift(3),"#ff9b6a"]].forEach(([x,l,color]) => {
    if (broken.has(x < 210 ? "intake" : "exhaust")) return;
    line(x,80,x,188+l,7,color); line(x-19,190+l,x+19,190+l,9,color);
  });

  // Spark plug, spark and flame
  if (!broken.has("plug")) { box(202,150,16,36,"#eef2ff"); line(210,186,210,196,3,"#eef2ff"); }
  if (running && stroke === 2 && t < .45) {
    g.globalAlpha = 1-t*2;
    circle(210,200,14+t*120*(.5+throttle),"#ffc857"); circle(210,200,8+t*50,"#fff6d5");
    for (let i=0;i<9;i++){ const q = i*.7; line(210,198,210+Math.cos(q)*30,198+Math.abs(Math.sin(q))*24,2,"#fff"); }
    g.globalAlpha = 1;
  }

  // Crank, rod and piston
  circle(210,470,78,"#2c376f");
  g.fillStyle = "#5b6ab0"; g.beginPath(); g.moveTo(210,470);
  g.arc(210,470,70,a+Math.PI/2-1,a+Math.PI/2+1); g.fill(); // counterweight
  line(210,470,cx,cy,26,"#8c9ad0"); if (!broken.has("rod")) line(cx,cy,210,pin,18,"#c3ccf0");
  if (!broken.has("piston")) {
    box(142,top,136,58,"#d7ddf5");
    [10,19].forEach(y => box(142,top+y,136,4,"#4a558f"));
  }
  if (!broken.has("piston")) circle(210,pin,10,"#4a558f"); circle(cx,cy,12,"#ffc857"); circle(210,470,14,"#ffc857");

  $("#stroke").textContent = strokes[stroke][0];
  $("#info").textContent = strokes[stroke][1];
  if (broken.size) {
    $("#stroke").textContent = "Broken down";
    $("#info").textContent = "Drag each part onto its dashed outline to rebuild the engine.";
    g.setLineDash([7,5]); g.lineWidth = 3; g.strokeStyle = "#ffc857";
    broken.forEach(id => g.strokeRect(...parts[id].area));
    g.setLineDash([]);
  }
}

function frame(now){
  const dt = Math.min(.05, (now-last)/1000); last = now;
  press = Math.max(pedalPress, keys.has("KeyW") || keys.has("Space") ? 1 : 0);
  clutchPress = clutchPointer || keys.has("KeyC") ? 1 : 0;
  brake = keys.has("KeyS") ? 1 : 0;
  throttle += (press-throttle) * Math.min(1, dt*9);
  $("#pedal span").style.transform = `rotateX(${-throttle*35}deg)`;
  clutch += (clutchPress-clutch) * Math.min(1, dt*12);
  $("#clutch span").style.transform = `rotateX(${-clutch*35}deg)`;
  shifting = Math.max(0, shifting-dt);
  const ratio = gear === "N" ? 0 : ratios[gear];
  const coupled = running && ratio && !shifting ? 1-clutch : 0;
  if (coupled) {
    speed = Math.max(0, speed + (throttle*ratio*14*coupled - speed*speed*.0004 - (1-throttle)*3*coupled - brake*45)*dt);
    speed = Math.min(speed, 7000/(ratio*40));
  } else speed = Math.max(0, speed - dt*(4+brake*45));
  const freeRpm = running ? 800 + throttle*6200 : 0;
  const wheelRpm = ratio ? Math.max(800, speed*ratio*40) : 800;
  const target = running ? freeRpm*(1-coupled)+wheelRpm*coupled : 0;
  rpm += (target-rpm) * Math.min(1, dt*(target > rpm ? 3 : coupled ? 5 : 1.6));
  if (!running && rpm < 30) rpm = 0;
  drawGearbox(dt);
  // Speed on screen is capped so the piston never skips or looks like it runs backwards
  const revs = Math.min(1, rpm/800) * (1 + 3*Math.max(0, rpm-800)/6200); // 1 to 4
  if (running && !paused && (timer -= dt) <= 0) breakDown();
  if (!paused) angle = (angle + revs*dt*(slow ? 120 : 360)) % 720;
  if (audio) {
    source.playbackRate.value = Math.max(.1, rpm/120/12);
    filter.frequency.value = 350 + throttle*2200;
    volume.gain.value = muted || paused ? 0 : Math.min(1, rpm/800)*(.35+throttle*.4);
  }
  $("#rpm").textContent = Math.round(rpm);
  $("#pct").textContent = Math.round(throttle*100)+"%";
  $("#speed").textContent = Math.round(speed);
  draw(throttle);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

$("#start").onclick = e => {
  if (broken.size) return;
  if (!audio) makeSound();
  audio.resume();
  running = !running;
  e.target.textContent = running ? "Stop engine" : "Start engine";
  e.target.classList.toggle("on", running);
};
function toggle(id, set){
  $(id).onclick = e => {
    const on = e.target.getAttribute("aria-pressed") !== "true";
    e.target.setAttribute("aria-pressed", on); set(on);
  };
}
toggle("#slow", v => slow = v);
toggle("#pause", v => paused = v);
toggle("#mute", v => muted = v);
$("#theme").onclick = e => {
  const light = document.documentElement.dataset.theme !== "light";
  document.documentElement.dataset.theme = light ? "light" : "dark";
  e.target.textContent = light ? "Dark mode" : "Light mode";
};

// Pedals
const pedal = $("#pedal");
function push(e){
  const r = pedal.getBoundingClientRect();
  pedalPress = Math.max(.15, Math.min(1, (e.clientY-r.top)/r.height*.9 + .2));
}
pedal.onpointerdown = e => { e.preventDefault(); pedal.setPointerCapture(e.pointerId); push(e); };
pedal.onpointermove = e => { if (pedal.hasPointerCapture(e.pointerId)) push(e); };
pedal.onlostpointercapture = () => pedalPress = 0;
const clutchPedal = $("#clutch");
clutchPedal.onpointerdown = e => { e.preventDefault(); clutchPedal.setPointerCapture(e.pointerId); clutchPointer = true; };
clutchPedal.onlostpointercapture = () => clutchPointer = false;
const keys = new Set();
addEventListener("keydown", e => {
  if (["KeyW","KeyS","KeyC","Space"].includes(e.code)) {
    e.preventDefault();
    keys.add(e.code);
  }
});
addEventListener("keyup", e => {
  keys.delete(e.code);
});
addEventListener("blur", () => { keys.clear(); pedalPress = 0; clutchPointer = false; clutchPress = 0; });

// Random breakdowns and repairs
function wait(){ return 15 + Math.random()*25; } // seconds of running
function breakDown(ids){
  const failures = [["plug"], ["intake"], ["exhaust"], ["piston"], ["rod","piston"], ["plug","exhaust"]];
  ids = ids || failures[Math.floor(Math.random()*failures.length)];
  broken = new Set(ids);
  running = false; rpm = 0; angle = 0; press = 0;
  $("#start").textContent = "Repair first"; $("#start").classList.remove("on");
  if (audio && !muted) { // clunk
    const s = audio.createBufferSource();
    s.buffer = source.buffer; s.playbackRate.value = .5; s.connect(audio.destination); s.start();
  }
  [...ids].sort(() => Math.random()-.5).forEach(addPart);
  $("#bench").hidden = false;
  $("#bench").scrollIntoView({block:"center", behavior:"smooth"});
  say("Something broke!");
}
function say(text){ $("#note").textContent = text; }
function addPart(id){
  const el = document.createElement("button");
  el.textContent = parts[id].name; el.className = "part"; el.dataset.id = id;
  let from;
  el.onpointerdown = e => { from = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => { if (from) el.style.transform = `translate(${e.clientX-from[0]}px,${e.clientY-from[1]}px)`; };
  el.onpointercancel = () => { from = null; el.style.transform = ""; };
  el.onpointerup = e => {
    if (!from) return;
    from = null; el.style.transform = "";
    const r = c.getBoundingClientRect();
    const x = (e.clientX-r.left)*420/r.width, y = (e.clientY-r.top)*560/r.height;
    const [ax,ay,w,h] = parts[id].area;
    if (x < ax-20 || x > ax+w+20 || y < ay-20 || y > ay+h+20) return say("Drop it on its dashed outline.");
    if (id === "piston" && broken.has("rod")) return say("Fit the connecting rod first.");
    broken.delete(id); el.remove(); say(parts[id].name + " fitted.");
    if (!broken.size) {
      timer = wait(); $("#bench").hidden = true;
      $("#start").textContent = "Start engine";
    }
  };
  $("#bench div").append(el);
}

// Transmission
const gx = $("#gearbox").getContext("2d");
function drawGearbox(dt){
  turn += rpm*dt*.03;
  gx.clearRect(0,0,420,500); gx.font = "15px sans-serif";
  const bar = (x,y,w,h,color) => { gx.fillStyle = color; gx.fillRect(x,y,w,h); };
  const text = (t,x,y) => { gx.fillStyle = "#eef2ff"; gx.fillText(t,x,y); };
  const cog = (x,y,w,color) => {
    bar(x-w/2,y,w,30,color);
    for (let i=(turn%12);i<w;i+=12) bar(x-w/2+i,y,3,30,"#2c376f");
  };
  bar(144,10,12,470,"#c3ccf0"); bar(284,95,12,350,"#8c9ad0");
  cog(150,18,190,"#8c9ad0"); text("Flywheel",260,38);
  bar(85,shifting ? 66 : 52,130,12,"#ff9b6a"); text("Clutch",260,66);
  text("Input shaft",30,96); text("Countershaft",305,96); text("Output shaft",165,480);
  ["1","2","3","4","5","R"].forEach((n,i) => {
    const y = 110+i*56, r = ratios[n], a = 140*r/(1+r), on = gear === n && !shifting;
    cog(150,y,a*1.6,on ? "#ffc857" : "#d7ddf5"); cog(290,y,(140-a)*1.6,on ? "#ffc857" : "#8c9ad0");
    text(n === "R" ? "Reverse" : "Gear "+n, 362, y+20);
    if (on) { bar(122,y+30,56,9,"#5eead4"); bar(40,y+31,82,5,"#5eead4"); text("Shift fork",30,y+50); }
  });
}
["R","N","1","2","3","4","5"].forEach(n => {
  const b = document.createElement("button");
  b.textContent = n; b.setAttribute("aria-pressed", n === gear);
  b.onclick = () => {
    if (clutchPress < .8) return say("Hold the clutch pedal to shift.");
    if (n === "R" && speed > 3) return;
    gear = n; shifting = .35; b.blur();
    [...$("#shifter").children].forEach(x => x.setAttribute("aria-pressed", x === b));
  };
  $("#shifter").append(b);
});
