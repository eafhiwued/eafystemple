const $ = s => document.querySelector(s);
const cv = $("#v8"), g = cv.getContext("2d");

// id: [name, x, y, width, height]
const P = {
  radiator:["Radiator",250,14,400,42], fan:["Radiator fan",370,62,160,44], thermostat:["Thermostat",560,70,110,36],
  alternator:["Alternator",150,100,120,60], pspump:["Power steering pump",630,120,150,50],
  waterpump:["Water pump",385,125,130,55], accomp:["AC compressor",640,205,140,55], belt:["Serpentine belt",150,190,120,34],
  airfilter:["Air filter",16,70,110,70], throttlebody:["Throttle body",385,190,130,34], timing:["Timing chain",370,232,160,30],
  plugs:["Spark plugs",200,270,80,250], coils:["Ignition coils",105,270,85,250], injectors:["Fuel injectors",620,270,85,250],
  manifold:["Exhaust manifold",715,270,80,250], battery:["Battery",16,160,110,75], ecu:["ECU computer",16,255,80,60],
  starter:["Starter motor",290,530,120,42], oilpump:["Oil pump",420,530,90,42], oilfilter:["Oil filter",520,530,90,42],
  fuelpump:["Fuel pump",790,545,100,40], fuelfilter:["Fuel filter",660,545,105,40],
  cat:["Catalytic converter",790,330,100,90], muffler:["Muffler",790,440,100,70], pcv:["PCV valve",16,335,80,45]
};

// no: "crank" won't turn over, "fire" cranks but won't start
const faults = [
  {part:"battery", no:"crank", say:"Turning the key only gets rapid clicking.", see:"The battery reads 9.4 V and won't hold a charge.", code:"P0562 low system voltage"},
  {part:"starter", no:"crank", say:"One loud clunk, then nothing.", see:"The starter motor is burnt out.", code:"No stored codes"},
  {part:"alternator", drain:1, say:"The battery light is on.", see:"The alternator has no charging output.", code:"P0620 charging circuit"},
  {part:"belt", drain:1, hot:1, say:"There was a slap and the pulleys stopped.", see:"The belt is snapped.", code:"P0562 low system voltage"},
  {part:"waterpump", hot:1, say:"Coolant is dripping behind the pulley.", see:"The water pump impeller has failed.", code:"P0217 engine over temperature"},
  {part:"thermostat", hot:1, say:"The temperature climbs fast.", see:"The thermostat is stuck closed.", code:"P0217 engine over temperature"},
  {part:"fan", hot:1, idleOnly:1, say:"It runs hot while idling.", see:"The fan motor doesn't spin.", code:"P0480 fan control circuit"},
  {part:"oilpump", noOil:1, say:"Heavy knocking and the oil light is on.", see:"The pump gears are stripped.", code:"P0524 oil pressure too low"},
  {part:"oilfilter", lowOil:1, say:"Oil pressure is low and the valves tick.", see:"The oil filter is clogged solid.", code:"P0521 oil pressure range"},
  {part:"fuelpump", no:"fire", noFuel:1, say:"It cranks but never catches.", see:"The fuel pump is silent and makes no pressure.", code:"P0230 fuel pump circuit"},
  {part:"ecu", no:"fire", say:"It cranks but never catches.", see:"The computer has a burnt circuit.", code:"Scanner can't connect to the ECU"},
  {part:"fuelfilter", stumble:1, say:"It stumbles and dies when you give it gas.", see:"The fuel filter is packed with dirt.", code:"P0087 fuel pressure too low"},
  {part:"airfilter", cap:3000, say:"It feels choked and won't rev.", see:"The air filter is black with dirt.", code:"P0101 airflow range"},
  {part:"cat", cap:2500, say:"No power and a rotten egg smell.", see:"The converter is melted and blocked.", code:"P0420 catalyst efficiency"},
  {part:"throttlebody", surge:1, say:"The idle surges up and down.", see:"The throttle plate is gummed with carbon.", code:"P0507 idle control"},
  {part:"pcv", surge:1, say:"The idle hunts and there's a hiss.", see:"The PCV valve is stuck open.", code:"P0171 running lean"},
  {part:"timing", no:"fire", say:"It spins over unusually fast and won't start.", see:"The timing chain has jumped.", code:"P0016 cam and crank mismatch"},
  {part:"plugs", miss:1, say:"It shakes and sounds uneven.", see:"One spark plug is cracked and fouled."},
  {part:"coils", miss:1, say:"It shakes and sounds uneven.", see:"One coil is dead."},
  {part:"injectors", miss:1, say:"It shakes and sounds uneven.", see:"One injector is clogged."},
  {part:"manifold", tick:1, say:"There's a sharp ticking from one side.", see:"The manifold is cracked.", code:"P0131 oxygen sensor reading"},
  {part:"muffler", loud:1, say:"It's extremely loud.", see:"The muffler has rusted through.", code:"No stored codes"},
  {part:"pspump", tone:700, say:"A whine rises with the revs.", see:"The power steering pump bearing is failing.", code:"No stored codes"},
  {part:"accomp", tone:1800, drag:1, say:"The belt squeals and the idle is low.", see:"The AC compressor is seizing.", code:"No stored codes"},
  {part:"radiator", hot:1, say:"There's a puddle of coolant up front.", see:"The radiator core is split.", code:"P0217 engine over temperature"}
];

let fault, state = "off", rpm = 0, temp = 25, volts = 12.6, angle = 0, spin = 0, crank = 0, tries = 0, beat = 0;
let audio, src, filter, vol, whine, whineVol, last = performance.now();
const order = [1,8,4,3,6,5,7,2]; // firing order
const log = t => $("#log").textContent = t;

let list = [];
const has = id => list.some(x => x.part === id);
function merge(){
  if (!list.length) return fault = null;
  const hot = list.filter(x => x.hot), caps = list.filter(x => x.cap).map(x => x.cap);
  fault = Object.assign({}, ...list, {
    no: list.some(x => x.no === "crank") ? "crank" : list.some(x => x.no) ? "fire" : null,
    say: list.map(x => x.say).join(" "), code: list.map(x => x.code).join("; "),
    idleOnly: hot.length && hot.every(x => x.idleOnly), cap: caps.length ? Math.min(...caps) : 0,
    dead: list.filter(x => x.miss).map(x => x.cyl)
  });
}
function newProblem(){
  const count = 2 + Math.floor(Math.random()*2);
  list = [...faults].sort(() => Math.random()-.5).slice(0,count).map(x => {
    const cyl = 1+Math.floor(Math.random()*8);
    return {...x, cyl, code: x.miss ? "P030"+cyl+" cylinder "+cyl+" misfire" : x.code};
  });
  merge();
  state = "off"; rpm = 0; temp = 25; volts = has("battery") ? 9.4 : 12.6; tries = 0;
  $("#symptom").textContent = "Customer brought in a V8. Start it up and find the fault.";
  log("Click a part, then inspect or replace it.");
  if (audio) loadSound();
}

// One full engine cycle of exhaust pulses; a misfiring cylinder is left silent
function loadSound(){
  if (src) src.stop();
  const rate = audio.sampleRate, len = rate*.2, buf = audio.createBuffer(1, len, rate), d = buf.getChannelData(0);
  order.forEach((cyl,n) => {
    if (fault && fault.dead.includes(cyl)) return;
    const at = Math.floor(len*(n + (n%2)*.18)/8);
    for (let i=0;i<rate*.045;i++){
      const t = i/rate;
      d[(at+i)%len] += (Math.sin(2*Math.PI*65*t)*.7 + (Math.random()-.5)*.6) * Math.exp(-t*90) * Math.min(1,i/60);
    }
  });
  src = audio.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(filter); src.start();
}
function initAudio(){
  if (audio) return audio.resume();
  audio = new (window.AudioContext || window.webkitAudioContext)();
  filter = audio.createBiquadFilter(); vol = audio.createGain(); vol.gain.value = 0;
  filter.connect(vol).connect(audio.destination);
  whine = audio.createOscillator(); whine.type = "triangle"; whineVol = audio.createGain(); whineVol.gain.value = 0;
  whine.connect(whineVol).connect(audio.destination); whine.start();
  loadSound();
}
function knock(freq, loud){
  if (!audio) return;
  const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
  o.type = "square"; o.frequency.value = freq;
  v.gain.setValueAtTime(loud, t); v.gain.exponentialRampToValueAtTime(.001, t+.06);
  o.connect(v).connect(audio.destination); o.start(); o.stop(t+.07);
}
function stall(why){ state = "off"; $("#symptom").textContent = why; }

function update(dt){
  const f = fault || {}, gas = $("#gas").value/100;
  let target = 0;
  if (state === "crank") {
    target = has("timing") ? 380 : 220; crank -= dt;
    if (crank <= 0) {
      if (f.no) stall(f.say);
      else { state = "run"; $("#symptom").textContent = f.say || "Running smoothly. Nice repair!"; }
    }
  } else if (state === "run") {
    target = 750 + gas*5750;
    if (f.cap) target = Math.min(target, f.cap);
    if (f.miss) target = target*.9 + Math.random()*220 - 110;
    if (f.surge) target += Math.sin(performance.now()/250)*350*(1-gas);
    if (f.drag) target -= 250;
    if (f.stumble && gas > .3) { target = 500 + Math.random()*900; if (gas > .75 && Math.random() < dt*.7) stall("It starved for fuel and stalled."); }
    if (f.drain) { volts -= dt*.14; if (volts < 10) stall("The battery ran flat and the engine died."); }
    if (temp > 125) stall("Overheated! The engine shut down.");
    const knocking = f.noOil || f.lowOil || f.tick;
    if (knocking && (beat -= dt) <= 0) { knock(f.tick ? 1500 : 110, f.noOil ? .25 : .1); beat = Math.max(.09, 130/(rpm+100)); }
    if (f.noOil && rpm > 2500) stall("No oil pressure. The computer cut the engine to save it.");
  }
  rpm += (target-rpm)*Math.min(1, dt*(state === "off" ? 5 : 3));
  if (rpm < 20) rpm = 0;
  const hot = f.hot && !(f.idleOnly && rpm > 2000);
  temp += ((state === "run" ? (hot ? 140 : 90) : 25) - temp) * dt * (state === "run" ? .08 : .05);
  if (!f.drain && !has("battery")) volts += ((state === "run" ? 14.2 : state === "crank" ? 10.8 : 12.6) - volts)*Math.min(1,dt*3);
  if (audio) {
    src.playbackRate.value = Math.max(.1, state === "crank" ? .35+Math.sin(performance.now()/60)*.08 : rpm/600);
    filter.frequency.value = f.loud ? 6000 : 450 + gas*2000;
    vol.gain.value = state === "off" || (has("battery")) ? 0 : (f.loud ? .9 : .35+gas*.3);
    whine.frequency.value = (f.tone || 0) + rpm/8;
    whineVol.gain.value = f.tone && state === "run" ? .04 : 0;
  }
}

function rect(x,y,w,h,fill,stroke){
  g.fillStyle = fill; g.beginPath(); g.roundRect(x,y,w,h,10); g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); }
}
function pulley(x,y,r,a){
  g.strokeStyle = "#c3ccf0"; g.lineWidth = 3;
  g.beginPath(); g.arc(x,y,r,0,7);
  for (let i=0;i<3;i++){ g.moveTo(x,y); g.lineTo(x+Math.cos(a+i*2.09)*r, y+Math.sin(a+i*2.09)*r); }
  g.stroke();
}
function draw(){
  g.clearRect(0,0,900,640);
  rect(285,268,330,255,"#343f78");
  // hoses, fuel line and exhaust pipe
  g.lineWidth = 7; g.strokeStyle = "#566199"; g.beginPath();
  g.moveTo(126,105); g.lineTo(385,205); g.moveTo(840,545); g.lineTo(710,565); g.lineTo(662,520);
  g.moveTo(755,520); g.lineTo(840,510); g.lineTo(840,330); g.stroke();
  if (!(has("belt"))) {
    g.strokeStyle = "#0b0f24"; g.lineWidth = 9; g.beginPath();
    [[210,121],[450,143],[705,136],[710,223],[390,247],[210,121]].forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y));
    g.stroke();
  }
  const pick = $("#pick").value;
  g.textAlign = "center"; g.font = "13px sans-serif";
  for (const [id,[name,x,y,w,h]] of Object.entries(P)) {
    rect(x,y,w,h,"rgba(90,105,170,.55)", id === pick ? "#ffc857" : null);
    g.fillStyle = "#fff";
    const words = w < 100 ? name.split(" ") : [name];
    words.forEach((t,i) => g.fillText(t, x+w/2, y+h-7-(words.length-1-i)*15));
  }
  const belt = has("belt") ? 0 : spin;
  pulley(210,121,16,belt*2); pulley(450,143,14,belt*1.5); pulley(705,136,12,belt*1.7); pulley(710,223,13,belt); pulley(390,247,11,spin);
  pulley(391,84,15,has("fan") ? 0 : spin*2);
  // Eight cylinders: odd numbers on the left bank, even on the right
  for (let n=1;n<=8;n++){
    const x = n%2 ? 345 : 555, y = 300 + Math.floor((n-1)/2)*62;
    const phase = (angle - order.indexOf(n)*90 + 720) % 720;
    const firing = state === "run" && phase < 120 && !(fault && fault.dead.includes(n));
    g.fillStyle = firing ? "#ffb03a" : "#1b2350"; g.beginPath(); g.arc(x,y,28,0,7); g.fill();
    g.fillStyle = "#d7ddf5"; g.beginPath(); g.arc(x,y,13+9*(1+Math.cos(phase*Math.PI/180))/2,0,7); g.fill();
    g.fillStyle = "#151d45"; g.fillText(n,x,y+5);
  }
}

function gauges(){
  const f = fault || {}, run = state === "run";
  const oil = !run || f.noOil ? 0 : Math.round((f.lowOil ? 9 : 25) + rpm/(f.lowOil ? 500 : 130));
  const fuel = state === "off" || f.noFuel ? 0 : has("fuelfilter") ? 31 : 58;
  $("#gauges").innerHTML = [["RPM",Math.round(rpm),rpm > 6000],["Coolant °C",Math.round(temp),temp > 105],["Volts",volts.toFixed(1),volts < 12],
    ["Oil psi",oil,run && oil < 20],["Fuel psi",fuel,state !== "off" && fuel < 45],["Check engine",fault ? "ON" : "OFF",!!fault]]
    .map(([n,v,bad]) => `<div class="${bad ? "bad" : ""}">${n}<b>${v}</b></div>`).join("");
  $("#start").textContent = state === "off" ? "Start engine" : "Stop engine";
  $("#pct").textContent = $("#gas").value+"%";
}
function frame(now){
  const dt = Math.min(.05,(now-last)/1000); last = now;
  update(dt);
  const speed = Math.min(900, rpm*.35);
  angle = (angle + speed*dt) % 720; spin += speed*dt/60;
  draw(); gauges();
  requestAnimationFrame(frame);
}

$("#pick").innerHTML = Object.entries(P).map(([id,p]) => `<option value="${id}">${p[0]}</option>`).join("");
$("#start").onclick = () => {
  initAudio();
  if (state !== "off") return state = "off";
  if (fault && fault.no === "crank") {
    if (has("battery")) for (let i=0;i<6;i++) setTimeout(() => knock(900,.1), i*120);
    else knock(70,.4);
    return $("#symptom").textContent = fault.say;
  }
  state = "crank"; crank = 1.3; $("#symptom").textContent = "Cranking...";
};
cv.onclick = e => {
  const r = cv.getBoundingClientRect(), s = Math.min(r.width/900, r.height/640);
  const x = (e.clientX-r.left-(r.width-900*s)/2)/s, y = (e.clientY-r.top-(r.height-640*s)/2)/s;
  const hit = Object.entries(P).find(([,[,px,py,w,h]]) => x >= px && x <= px+w && y >= py && y <= py+h);
  if (hit) { $("#pick").value = hit[0]; log("Selected: "+hit[1][0]); }
};
$("#inspect").onclick = () => {
  const id = $("#pick").value, x = list.find(x => x.part === id);
  log(x ? x.see + (x.miss ? " It's on cylinder "+x.cyl+"." : "") : P[id][0]+" looks fine.");
};
$("#scan").onclick = () => log(fault ? "Scanner: "+fault.code : "Scanner: no codes.");
$("#replace").onclick = () => {
  if (state !== "off") return log("Stop the engine before replacing parts.");
  const id = $("#pick").value; tries++;
  if (!has(id)) return log("New "+P[id][0]+" fitted, but that wasn't faulty.");
  list = list.filter(x => x.part !== id); merge();
  volts = has("battery") ? 9.4 : 12.6; temp = 25; if (audio) loadSound();
  log(P[id][0]+" fixed. "+(list.length ? list.length+" more to find." : "All done with "+tries+" parts."));
  $("#symptom").textContent = list.length ? "Still not right. Start it and check." : "Repair complete.";
};
$("#new").onclick = newProblem;
newProblem();
requestAnimationFrame(frame);
