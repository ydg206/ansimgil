/* 안심길 — 공연·축제 안전 경로 추천 */
(function(){
const D = window.SAFE_DATA;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LV = ['정보 없음','여유','보통','약간 붐빔','붐빔'];
const LCOL = ['#9aa4b2','#12b886','#f2b705','#ff7a00','#f04452'];
const SLOW = [1,1,1.15,1.4,1.9];
const RISK = [0,0,1,6,20];
const SPEED = {walk:1.2, wheel:0.8, blind:0.6, deaf:1.2, slow:0.7};

const st = {tab:'general', ev:null, venueKey:null, home:null, homeLabel:'', mode:'transit', when:0, need:'wheel', live:null, ol:null};

/* ---------- 검색: 공연명 → 장소 인식 ---------- */
const norm = s => s.toLowerCase().replace(/\s+/g,'');
function match(q){
  const n = norm(q); if(!n) return [];
  return D.events.map(e => {
    const keys = [e.name, ...e.alias].map(norm);
    let sc = 0;
    for(const k of keys){ if(k===n) sc=Math.max(sc,100); else if(k.startsWith(n)) sc=Math.max(sc,80); else if(k.includes(n)) sc=Math.max(sc,60); else if(n.includes(k)&&k.length>=2) sc=Math.max(sc,50); }
    return {e, sc};
  }).filter(x => x.sc>0).sort((a,b)=>b.sc-a.sc).slice(0,6).map(x=>x.e);
}
const venueOf = e => D.venues[e.venue];
const hub = v => v.parent ? D.venues[v.parent] : v;

const q = $('q'), sug = $('suggest');
let sel = -1, cand = [];
function showSuggest(){
  cand = match(q.value); sel = -1;
  if(!q.value.trim()){ sug.hidden = true; return; }
  const items = cand.map((e,i)=>`<li role="option" data-i="${i}"><span>${esc(e.name)}</span><small>${esc(venueOf(e).name)}</small></li>`);
  items.push(`<li role="option" data-i="new"><span>“${esc(q.value.trim())}” 장소 직접 고르기</span><small>목록에 없을 때</small></li>`);
  sug.innerHTML = items.join(''); sug.hidden = false;
}
q.addEventListener('input', showSuggest);
q.addEventListener('keydown', ev => {
  const lis = [...sug.querySelectorAll('li')]; if(sug.hidden||!lis.length) { if(ev.key==='Enter'&&q.value.trim()){ showSuggest(); pick(cand[0]||null);} return; }
  if(ev.key==='ArrowDown'){ sel=Math.min(lis.length-1,sel+1); ev.preventDefault(); }
  else if(ev.key==='ArrowUp'){ sel=Math.max(0,sel-1); ev.preventDefault(); }
  else if(ev.key==='Enter'){ ev.preventDefault(); const li = lis[sel<0?0:sel]; choose(li.dataset.i); return; }
  else if(ev.key==='Escape'){ sug.hidden=true; return; }
  lis.forEach((l,i)=>l.setAttribute('aria-selected', i===sel));
});
sug.addEventListener('click', ev => { const li = ev.target.closest('li'); if(li) choose(li.dataset.i); });
function choose(i){ sug.hidden = true; pick(i==='new' ? null : cand[+i]); }
const POP = ['sjf','fireworks','bell','arena','halloween-itw','baseball'];
$('chips').innerHTML = POP.map(id => { const e = D.events.find(x=>x.id===id); return `<button class="chip" data-id="${id}">${esc(e.name)}</button>`; }).join('');
$('chips').addEventListener('click', ev => { const b = ev.target.closest('button'); if(!b) return; const e = D.events.find(x=>x.id===b.dataset.id); q.value = e.name; pick(e); });

function pick(e){
  $('flow').hidden = false; $('result').hidden = true;
  if(e){ st.ev = e; st.venueKey = e.venue; $('pickVenue').hidden = true; $('setup').hidden = false; renderEvent(); }
  else {
    st.ev = {id:'custom', name:q.value.trim()||'내 공연', alias:[], venue:null, when:'', last:'', crowd:3};
    st.venueKey = null; $('eventCard').hidden = true; $('pickVenue').hidden = false; $('setup').hidden = true;
    const keys = Object.keys(D.venues);
    $('venueChips').innerHTML = keys.map(k=>`<button class="chip" data-k="${k}">${esc(D.venues[k].name)}</button>`).join('');
  }
  $('flow').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth', block:'start'});
}
$('venueChips').addEventListener('click', ev => { const b = ev.target.closest('button'); if(!b) return; st.venueKey = b.dataset.k; st.ev.venue = b.dataset.k; $('pickVenue').hidden = true; $('setup').hidden = false; renderEvent(); });

/* ---------- 실시간 데이터 ---------- */
async function loadLive(area){
  if(!area) return {source:'none'};
  try{
    const r = await fetch('api/citydata?area='+encodeURIComponent(area));
    if(!r.ok) throw new Error(r.status);
    const j = await r.json(); if(!j.level) throw new Error('no level');
    return j;
  }catch(e){ return {source:'estimate'}; }
}
const badge = (l, txt) => `<span class="badge b${l||0}"><i></i>${esc(txt || LV[l||0])}</span>`;
function srcText(live, e){
  if(live.source==='live') return `서울 실시간 도시데이터 · ${esc(live.time||'')} 기준`;
  if(live.source==='none') return '이 장소는 실시간 혼잡도 미제공 지역 · 행사 규모 기반 예상치';
  return '실시간 연결 전 · 행사 규모 기반 예상치(실시간 아님)';
}
/* ---------- 올림픽공원 공연장별 현황 (한국체육산업개발 공연 일정 + 실시간 방문객 예측) ---------- */
const OLV = ['kspodome','arena','olympichall','muselive','woori','lawn88','lake'];
const KLV = {'원활':1,'여유':1,'보통':2,'혼잡':3,'매우혼잡':4,'매우 혼잡':4};
const isOly = k => !!k && (k==='olympic' || (D.venues[k]||{}).parent==='olympic');
const absOf = (date, m) => Date.parse(date+'T00:00:00+09:00') + m*60000;
const hm = ms => { const d = new Date(ms + 9*3600e3); return String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0'); };
async function loadOlympic(){
  if(st.ol && Date.now()-st.ol._at < 5*60e3) return st.ol;
  try{ const r = await fetch('api/olympic'); if(!r.ok) throw 0; const j = await r.json(); if(!j.ok) throw 0; j._at = Date.now(); st.ol = j; }
  catch(e){ st.ol = {ok:false, shows:[], hours:[], park:null, _at:Date.now()}; }
  return st.ol;
}
// 공연 한 회차의 시각 t(ms) 상태: 입장(시작 2시간 전~시작) · 공연 중 · 퇴장(종료 후 45분)
function phaseOf(sh, t){
  const s = absOf(sh.date, sh.start), e = absOf(sh.date, sh.end), cap = (D.venues[sh.venue]||{}).cap || 1000, full = cap*0.95;
  if(t < s-120*60e3) return {k:'before', people:0, lvl:1, s, e};
  if(t < s){ const f = (t-(s-120*60e3))/(120*60e3); const late = t > s-60*60e3; return {k:'in', people:full*f, lvl: late ? (cap>=10000?3:cap>=3000?2:1) : 1, s, e}; }
  if(t < e) return {k:'show', people:full, lvl:1, s, e};
  if(t < e+45*60e3){ const f = 1-(t-e)/(45*60e3); return {k:'out', people:full*f, lvl: cap>=10000?4:cap>=3000?3:cap>=1000?2:1, s, e}; }
  return {k:'done', people:0, lvl:1, s, e};
}
const PH = {before:'입장 전', in:'입장 중', show:'공연 중', out:'퇴장 중', done:'종료'};
function venueNow(key, t){
  const list = ((st.ol&&st.ol.shows)||[]).filter(x=>x.venue===key);
  let best = null;
  for(const sh of list){ const p = phaseOf(sh, t); if(p.k==='done') continue; if(!best || p.s < best.p.s) best = {sh, p}; }
  if(!best){ const last = list.filter(x=>phaseOf(x,t).k==='done').pop(); return last ? {sh:last, p:phaseOf(last,t)} : null; }
  return best;
}
function surgeAt(t){
  let total = 0; const who = [];
  for(const k of OLV){ const r = venueNow(k, t); if(r && (r.p.k==='out' || (r.p.k==='in' && r.p.s-t < 60*60e3))){ total += r.p.people; who.push({k, r}); } }
  return {total, who, lvl: total>=10000?4 : total>=4000?3 : total>=1500?2 : 1};
}
function parkLvl(t){
  if(!st.ol || !st.ol.hours || !st.ol.hours.length) return 0;
  const h = new Date(t + 9*3600e3).getUTCHours();
  const x = st.ol.hours.find(y=>y.hour===h); return x ? (KLV[String(x.label).replace(/\s/g,'')] || KLV[x.label] || 0) : 0;
}
function renderOlympic(){
  const box = $('olpark');
  if(!isOly(st.venueKey)){ box.hidden = true; return; }
  box.hidden = false;
  const o = st.ol;
  if(!o){ box.innerHTML = '<h2>올림픽공원 공연장별 현황</h2><p class="hint">한국체육산업개발 공연 일정과 실시간 방문객 예측을 불러오는 중…</p>'; return; }
  const t = Date.now() + st.when*60e3;
  const pk = o.park;
  const rows = OLV.map(k => {
    const v = D.venues[k], r = o.ok ? venueNow(k, t) : null;
    let status = '오늘 공연 없음', lvl = 1, ppl = '';
    if(r){
      const when = `${r.sh.date===new Date(Date.now()+9*3600e3).toISOString().slice(0,10)?'오늘':'내일'} ${hm(r.p.s)}${r.sh.timeKnown?'':'(추정)'}`;
      status = `${esc(when)} ${esc(r.sh.title)}`;
      lvl = r.p.k==='before'||r.p.k==='done' ? 1 : r.p.k==='show' ? 2 : r.p.lvl;
      if(r.p.k!=='before' && r.p.k!=='done') ppl = `${PH[r.p.k]} · 약 ${(Math.round(r.p.people/100)*100).toLocaleString()}명${r.p.k==='show'?` · ${hm(r.p.e)} 종료 예정`:''}`;
      else ppl = r.p.k==='done' ? `종료 ${hm(r.p.e)}` : `입장 시작 약 ${hm(r.p.s-120*60e3)}`;
    }
    const on = k===st.venueKey;
    return `<div class="ov${on?' on':''}"><div class="ovm"><b>${esc(v.name)}</b> <span class="s">${esc(v.capNote||'')}</span><div class="s">${status}</div><div class="s">${o.ok?badge(lvl, r&&r.p.k==='show'?'실내 공연 중':(r&&(r.p.k==='in'||r.p.k==='out'))?LV[lvl]:'한산')+' '+esc(ppl):''}</div></div>${(v.draw||[]).length?`<button class="btn sm" data-draw="${k}">구조도</button>`:''}</div>`;
  }).join('');
  const sg = o.ok ? surgeAt(t) : {total:0, who:[]};
  const warn = sg.total>=4000 ? `<div class="alert" style="margin:10px 0 0"><b>${st.when?'이 시간대':'지금'} 공연장 입·퇴장이 겹쳐요 (약 ${(Math.round(sg.total/100)*100).toLocaleString()}명 이동)</b>${sg.who.map(w=>`${esc(D.venues[w.k].name)} ${PH[w.r.p.k]}`).join(' · ')}. 올림픽공원역 한 곳으로 몰리지 않게 몽촌토성역·한성백제역도 고려하세요.</div>` : '';
  box.innerHTML = `<h2>올림픽공원 공연장별 현황</h2>
    <p class="hint">${o.ok ? `한국체육산업개발 공연 일정·실시간 방문객 예측 · ${esc(o.time||'')} 기준${st.when?` · ${st.when}분 뒤 출발 기준`:''}` : '한국체육산업개발 데이터에 연결하지 못했어요. 구조도는 볼 수 있어요.'}</p>
    ${pk ? `<div class="park"><span>공원 전체 예상 방문객 <b>${Number(pk.visitors).toLocaleString()}명</b></span><span>혼잡도 <b>${pk.percent}%</b> ${badge(KLV[String(pk.label).replace(/\s/g,'')]||0, pk.label)}</span><span>주차 <b>${Number(pk.parking).toLocaleString()}대</b></span></div>` : ''}
    ${rows}${warn}
    <p class="hint">공연장별 인원은 공식 수용인원 × 공연 시각으로 낸 <b>추정값</b>이에요(입장 2시간 전부터, 퇴장 45분). 실제 인원은 공연마다 달라요.</p>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-draw]'); if(b) openDraw(b.dataset.draw); });

/* ---------- 구조도 보기: 기관 원본 파일(평면도 PDF·좌석도·3D GLB)을 /kspo/ 경유로 그대로 불러옴 ---------- */
const ORIG = f => 'https://www.ksponco.or.kr/attachFiles/download/kspo/'+f;
let drawCtl = null;
function openDraw(key, idx=0){
  const v = D.venues[key], dl = $('drawer');
  const list = v.draw || []; if(!list.length) return;
  const d = list[idx];
  if(d.type==='link'){ location.href = d.f + (st.tab==='access'?'#access':'#general'); return; }
  dl.querySelector('.dtitle').textContent = `${v.name} 구조도`;
  dl.querySelector('.dtabs').innerHTML = list.map((x,i)=>`<button data-di="${i}" aria-pressed="${i===idx}">${esc(x.t)}</button>`).join('');
  dl.querySelector('.dtabs').onclick = ev => { const b = ev.target.closest('button'); if(b) openDraw(key, +b.dataset.di); };
  dl.querySelector('.dsrc').innerHTML = `출처: 한국체육산업개발(주) 대관&시설자료 원본 · <a href="${ORIG(d.f)}" target="_blank" rel="noopener">원본 파일 열기</a>`;
  const body = dl.querySelector('.dbody'); body.innerHTML = '<p class="hint" style="padding:20px">불러오는 중…</p>';
  if(drawCtl){ try{ drawCtl(); }catch(e){} drawCtl = null; }
  if(!dl.open) dl.showModal();
  const fail = () => { body.innerHTML = `<p class="hint" style="padding:20px">도면을 불러오지 못했어요. <a href="${ORIG(d.f)}" target="_blank" rel="noopener">원본 파일을 새 창으로 열어</a> 확인하세요.</p>`; };
  if(d.type==='img'){ const im = new Image(); im.alt = `${v.name} ${d.t}`; im.onload = () => { body.innerHTML=''; body.appendChild(im); }; im.onerror = fail; im.src = 'kspo/'+d.f; }
  else if(d.type==='pdf') renderPdf(body, 'kspo/'+d.f).catch(fail);
  else if(d.type==='glb') renderGlb(body, 'kspo/'+d.f, d.mb).catch(fail);
}
async function renderPdf(body, url){
  const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument(url).promise, pg = await doc.getPage(1);
  const w0 = pg.getViewport({scale:1}).width, scale = Math.min(4, 2400/w0), vp = pg.getViewport({scale});
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
  await pg.render({canvasContext:c.getContext('2d'), viewport:vp}).promise;
  body.innerHTML = ''; body.appendChild(c);
}
async function renderGlb(body, url, mb){
  body.innerHTML = `<p class="hint" style="padding:20px">3D 모델 받는 중(약 ${mb||5}MB)…</p>`;
  const [THREE, {GLTFLoader}, {OrbitControls}, fflate] = await Promise.all([
    import('three'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/controls/OrbitControls.js'),
    import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js')]);
  const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
  const files = fflate.unzipSync(buf), name = Object.keys(files).find(n=>/\.glb$/i.test(n));
  if(!name) throw new Error('no glb');
  const glb = files[name];
  const gltf = await new Promise((res,rej)=>new GLTFLoader().parse(glb.buffer.slice(glb.byteOffset, glb.byteOffset+glb.byteLength), '', res, rej));
  body.innerHTML = '';
  const W = body.clientWidth || 800, H = Math.max(360, Math.min(560, innerHeight*0.6));
  const r = new THREE.WebGLRenderer({antialias:true}); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(W, H); body.appendChild(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf2f4f6);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2)); const dl2 = new THREE.DirectionalLight(0xffffff, 1.2); dl2.position.set(1,2,1); scene.add(dl2);
  const m = gltf.scene; scene.add(m);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(45, W/H, size.length()/1000, size.length()*10);
  cam.position.copy(ctr).add(new THREE.Vector3(size.length()*0.55, size.length()*0.45, size.length()*0.55));
  const oc = new OrbitControls(cam, r.domElement); oc.target.copy(ctr); oc.update();
  let on = true; (function loop(){ if(!on) return; requestAnimationFrame(loop); oc.update(); r.render(scene, cam); })();
  const tip = document.createElement('p'); tip.className = 'hint'; tip.style.padding = '6px 10px'; tip.textContent = '드래그로 회전 · 휠/두 손가락으로 확대'; body.appendChild(tip);
  drawCtl = () => { on = false; r.dispose(); };
}

async function renderEvent(){
  const e = st.ev, v = D.venues[st.venueKey], h = hub(v);
  const card = $('eventCard'); card.hidden = false;
  card.innerHTML = `<div class="top2"><div><h2>${esc(e.name)}</h2><div class="meta">${esc(v.name)}${e.when?' · '+esc(e.when):''}</div></div><span id="liveBadge">${badge(0,'확인 중')}</span></div>${e.last?`<div class="meta" style="margin-top:8px">${esc(e.last)}</div>`:''}<div class="src" id="liveSrc"></div>`;
  drawMap();
  st.live = await loadLive(v.area || h.area);
  const lvl = st.live.level || e.crowd;
  $('liveBadge').innerHTML = badge(lvl, st.live.source==='live' ? '지금 '+st.live.label : '행사 당일 예상 '+LV[lvl]);
  $('liveSrc').textContent = srcText(st.live, e);
  if(isOly(st.venueKey)){
    renderOlympic(); await loadOlympic(); renderOlympic();
    const r = D.venues[st.venueKey].cap ? venueNow(st.venueKey, Date.now()) : null;
    if(r && st.ol.ok){ const el = document.createElement('div'); el.className = 'meta today'; el.textContent = `${r.sh.date===new Date(Date.now()+9*3600e3).toISOString().slice(0,10)?'오늘':'내일'} ${hm(r.p.s)}${r.sh.timeKnown?'':'(추정)'} ${r.sh.title} · ${PH[r.p.k]}`; $('eventCard').insertBefore(el, $('liveSrc')); }
  } else $('olpark').hidden = true;
}

/* ---------- 출발 정보 ---------- */
$('district').innerHTML = '<option value="">출발 구 선택</option>' + D.districts.map((d,i)=>`<option value="${i}">${d[0]}</option>`).join('');
$('district').addEventListener('change', ev => { const d = D.districts[+ev.target.value]; if(d){ st.home = {lat:d[1], lng:d[2]}; st.homeLabel = d[0]; $('geoMsg').textContent=''; drawMap(); } });
$('geoBtn').addEventListener('click', () => {
  if(!navigator.geolocation){ $('geoMsg').textContent = '이 브라우저에서는 위치를 쓸 수 없어요. 구를 골라 주세요.'; return; }
  $('geoMsg').textContent = '위치 확인 중…';
  navigator.geolocation.getCurrentPosition(p => { st.home = {lat:p.coords.latitude, lng:p.coords.longitude}; st.homeLabel='현재 위치'; $('district').value=''; $('geoMsg').textContent='현재 위치로 계산해요.'; drawMap(); },
    () => { $('geoMsg').textContent = '위치 권한이 없어요. 구를 골라 주세요.'; }, {timeout:8000});
});
const seg = (id, key, cb) => $(id).addEventListener('click', ev => { const b = ev.target.closest('button'); if(!b) return; st[key] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; [...ev.currentTarget.children].forEach(x=>x.setAttribute('aria-pressed', x===b)); cb && cb(); });
seg('mode','mode'); seg('when','when', () => renderOlympic()); seg('need','need');
$('tab').addEventListener('click', ev => { const b = ev.target.closest('button'); if(!b) return; setTab(b.dataset.v); });
function setTab(t){
  st.tab = t; document.body.classList.toggle('access', t==='access');
  [...$('tab').children].forEach(x=>x.setAttribute('aria-selected', x.dataset.v===t));
  $('accessBox').hidden = t!=='access';
  $('heroTitle').textContent = t==='access' ? '계단 적고 덜 붐비는 길로 안내해요' : '어떤 공연·축제에 가세요?';
  $('heroSub').textContent = t==='access' ? '공연 이름을 쓰고 필요한 도움을 고르면, 혼잡을 피하는 역·주차장과 출발 시간을 골라 드려요.' : '공연 이름만 쓰면 장소를 찾아, 지금 덜 붐비는 역·주차장과 출발 시간을 골라 드려요.';
  if(!$('result').hidden) compute();
}

/* ---------- 산출식 ---------- */
const R = d => d*Math.PI/180;
const km = (a,b) => { const dl=R(b.lat-a.lat), dn=R(b.lng-a.lng); const x=Math.sin(dl/2)**2+Math.cos(R(a.lat))*Math.cos(R(b.lat))*Math.sin(dn/2)**2; return 12742*Math.asin(Math.sqrt(x)); };
function levelAt(offsetMin){
  const live = st.live || {}, base = live.level || st.ev.crowd;
  if(live.source==='live' && live.fcst && live.fcst.length && offsetMin>0){
    const t = Date.now() + offsetMin*60000;
    let best = null, bd = Infinity;
    for(const f of live.fcst){ const ft = Date.parse(String(f.time).replace(' ','T')+':00+09:00'); if(isNaN(ft)) continue; const d = Math.abs(ft-t); if(d<bd){bd=d; best=f;} }
    if(best && best.level) return {level:best.level, src:'forecast'};
  }
  return {level:base, src: live.source==='live'?'live':'estimate'};
}
function options(offsetMin){
  const v = D.venues[st.venueKey], h = hub(v), dest = {lat:v.lat, lng:v.lng};
  const prof = st.tab==='access' ? st.need : 'walk';
  const speed = SPEED[prof], riskMul = st.tab==='access' ? 2 : 1;
  const {level:L0, src} = levelAt(offsetMin);
  const list = [];
  const pts = st.mode==='transit' ? (h.stations||[]).map(s=>({...s, kind:'station'})) : (h.parking||[]).map(p=>({...p, kind:'parking'}));
  for(const p of pts){
    const dw = km(p, dest);
    const dHome = st.home ? km(st.home, p) : 0;
    const travel = st.mode==='transit' ? 8 + dHome*1.35/30*60 : 5 + dHome*1.4/25*60;
    let L = L0, why = null;
    if(isOly(st.venueKey) && st.ol && st.ol.ok){
      const arr = Date.now() + (offsetMin + travel)*60e3, pl = parkLvl(arr), sg = surgeAt(arr);
      if(pl > L){ L = pl; why = '올림픽공원 방문객 예측'; }
      if(sg.lvl > L){ L = sg.lvl; why = '공연장 입·퇴장 겹침'; }
    }
    if(dw>0.9) L = Math.max(1, L-1);
    const walk = dw*1250/speed/60 * SLOW[L];
    let risk = RISK[L]*riskMul, note = [];
    let off = false;
    if(p.kind==='parking' && st.live && st.live.parking && st.live.parking.length){
      const lp = st.live.parking.filter(x=>x.lat&&x.lng).map(x=>({x, d:km(x,p)})).sort((a,b)=>a.d-b.d)[0];
      if(lp && lp.d<0.6 && lp.x.capacity){ const occ = lp.x.current/lp.x.capacity; p.occ = occ; if(occ>=0.95){ risk += 20; note.push('만차에 가까움'); } else note.push(`주차 ${Math.round(occ*100)}% 사용 중`); }
    }
    if(st.tab==='access' && L>=3){ risk += 30; off = true; note.push('혼잡해서 피하기 권장'); }
    if(st.tab==='access' && st.need==='wheel' && p.kind==='station') note.push('역 엘리베이터 위치 미리 확인');
    if(why && L>=2) note.push(`도착 무렵 ${why} 반영`);
    list.push({p, L, dw, travel, walk, risk, total: travel+walk+risk, note, off, src: why ? 'kspo' : src});
  }
  return list.sort((a,b)=>a.total-b.total);
}

/* ---------- 결과 ---------- */
const mins = m => m<1 ? '1분 안쪽' : `${Math.round(m)}분`;
async function compute(){
  if(!st.home){ $('geoMsg').textContent = '출발지를 먼저 정해 주세요.'; $('district').focus(); return; }
  const v = D.venues[st.venueKey], h = hub(v);
  if(st.mode==='car' && !(h.parking||[]).length){ st.mode='transit'; [...$('mode').children].forEach(x=>x.setAttribute('aria-pressed', x.dataset.v==='transit')); $('geoMsg').textContent='이 장소는 주변 주차장 정보가 없어 대중교통으로 계산했어요.'; }
  const list = options(st.when);
  $('go').disabled = true; $('go').textContent = '경로 계산 중…';
  await refine(list);
  $('go').disabled = false; $('go').textContent = '안전한 길 찾기';
  if(!list.length){ $('result').hidden = false; $('best').innerHTML = '<h3>주변 역 정보가 아직 없어요</h3>'; return; }
  const b = list[0], L = b.L;
  $('result').hidden = false;
  const area = levelAt(st.when);
  const al = $('alert');
  if(area.level>=4){ al.hidden=false; al.innerHTML = `<b>${st.when?'도착 무렵':'지금'} 이 지역은 ‘붐빔’ 단계예요</b>좁은 골목·경사로·계단을 피하고, 사람들의 움직임이 느려지거나 압박이 느껴지면 즉시 혼잡지역을 벗어나세요. 위험하면 112·119에 신고하세요.`; }
  else if(area.level===3){ al.hidden=false; al.innerHTML = `<b>약간 붐비는 시간이에요</b>출입구와 대피로를 미리 확인하고, 멈춰 서거나 밀지 말고 안내에 따라 오른쪽으로 이동하세요.`; }
  else al.hidden = true;
  const kind = b.p.kind==='station' ? `${b.p.line}` : '주차장';
  const parts = [{k:'이동', v:b.travel, c:'#3182f6'},{k:'도보', v:b.walk, c:'#8bb8ff'},{k:'혼잡 위험', v:b.risk, c:LCOL[L]}];
  const reasons = [];
  reasons.push(`${esc(st.homeLabel||'출발지')}에서 ${b.p.kind==='station'?'대중교통으로':'차로'} 약 ${mins(b.travel)}${b.real?' (카카오 길찾기)':' (직선거리 추정)'}`);
  reasons.push(`내려서 공연장까지 걸어서 약 ${mins(b.walk)} (${Math.round(b.dw*1250)}m 안팎)`);
  reasons.push(`${b.dw>0.9?'공연장에서 조금 떨어져 덜 붐비는 곳 · ':''}도착 무렵 혼잡 ${LV[L]}`);
  b.note.forEach(n => reasons.push(esc(n)));
  const allOff = list.every(o=>o.off);
  $('best').innerHTML = `${allOff?'<div class="alert" style="margin:0 0 12px"><b>지금은 모든 후보가 붐비는 시간이에요</b>출발을 늦추거나, 도착 후 혼잡이 줄 때까지 기다렸다 이동하세요. 현장 안내요원에게 동행을 요청할 수 있어요.</div>':''}<div class="k">가장 안전한 선택</div><h3>${esc(b.p.name)}${b.p.kind==='station'?'으로 가세요':'에 주차하세요'}</h3>
    <div class="big"><span class="min">${Math.round(b.total)}점</span>${badge(L)}<span class="meta">${esc(kind)} · 낮을수록 좋아요</span></div>
    <div class="stack">${parts.map(x=>`<span style="width:${x.v/b.total*100}%;background:${x.c}"></span>`).join('')}</div>
    <div class="legend">${parts.map(x=>`<span><i style="background:${x.c}"></i>${x.k} ${Math.round(x.v)}분</span>`).join('')}</div>
    <ul class="reasons">${reasons.map(r=>`<li>${r}</li>`).join('')}</ul>
    ${routeHtml(b)}
    ${st.tab==='access'?'<button class="btn speak" id="speak">🔊 음성으로 듣기</button>':''}
    <div class="src">${srcText(st.live, st.ev)}${area.src==='forecast'?' · 도착 시각 예측값 사용':''}${b.src==='kspo'?' · 한국체육산업개발 방문객 예측·공연 일정 반영':''}</div>`;
  if($('speak')) $('speak').addEventListener('click', () => { try{ speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(`${b.p.name}${b.p.kind==='station'?'으로 가세요':'에 주차하세요'}. ${$('best').querySelector('.reasons').innerText.replace(/\n/g,'. ')}`); u.lang='ko-KR'; u.rate = st.need==='blind'?0.9:1; speechSynthesis.speak(u);}catch(e){} });

  // 출발 시간 비교
  const offs = [0,30,60,120].map(o => ({o, b: options(o)[0]}));
  const cur = offs.find(x=>x.o===st.when), bestT = offs.slice().sort((a,b)=>a.b.total-b.b.total)[0];
  const tm = $('timing');
  if(st.live && st.live.source==='live' && st.live.fcst && st.live.fcst.length){
    const fc = st.live.fcst.slice(0,12);
    tm.hidden = false;
    tm.innerHTML = `<h2>${bestT.o!==st.when && cur.b.total-bestT.b.total>=5 ? `${bestT.o===0?'지금':bestT.o+'분 뒤'} 출발하면 덜 붐벼요` : '지금 고른 출발 시간이 무난해요'}</h2>
      <p class="hint">앞으로 12시간 혼잡 예측 (서울 실시간 도시데이터)</p>
      <div class="bars">${fc.map(f=>`<span title="${esc(f.time)} ${esc(f.label||'')}" style="height:${(f.level||1)*25}%;background:${LCOL[f.level||0]}"></span>`).join('')}</div>
      <div class="ticks">${fc.map(f=>`<span>${esc(String(f.time).slice(11,13))}</span>`).join('')}</div>`;
  } else {
    tm.hidden = false;
    tm.innerHTML = `<h2>출발 시간 추천은 실시간 연결 후 켜져요</h2><p class="hint">서울 실시간 도시데이터의 12시간 혼잡 예측으로 ‘몇 시에 출발하면 덜 붐비는지’를 계산합니다. 지금은 행사 규모 기반 예상치만 쓰고 있어요.</p>`;
  }

  // 다른 선택지
  $('alts').innerHTML = `<h2>다른 선택지</h2>` + list.slice(1).map(o=>`<div class="alt${o.off?' off':''}"><div><b>${esc(o.p.name)}</b> <span class="s">${esc(o.p.kind==='station'?o.p.line:'주차장')}</span><div class="s">${badge(o.L)} · 도보 ${mins(o.walk)}${o.note.length?' · '+esc(o.note.join(', ')):''}</div></div><span class="n">${Math.round(o.total)}점</span></div>`).join('') + (list.length===1?'<p class="hint">이 장소는 다른 후보가 없어요.</p>':'');

  // 공연장 안 안내
  const ind = $('indoor');
  if(v.indoor){ ind.hidden=false; ind.href = v.indoor + (st.tab==='access'?'#access':'#general'); ind.innerHTML = `<div><b>공연장 안 대피·퇴장 경로도 보기</b><span>${esc(v.name)} 실측 3D 모델과 평면도 기반 · 좌석별 안내</span></div><span class="arr">›</span>`; }
  else ind.hidden = true;

  if(isOly(st.venueKey)) renderOlympic();
  st.lastBest = b; drawMap(b);
  $('result').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth', block:'start'});
}
$('go').addEventListener('click', compute);

/* ---------- 지도 (카카오맵 우선, 없으면 Leaflet) ---------- */
const KCOL = {SUBWAY:'#3182f6', BUS:'#12b886', WALKING:'#4e5968', CAR:'#3182f6', BUS_AND_SUBWAY:'#3182f6'};
const M = {
  kind:null, map:null, objs:[],
  initLeaflet(){
    if(this.map || !window.L) return;
    this.kind='leaflet';
    this.map = L.map('map').setView([37.55,126.99], 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, attribution:'&copy; OpenStreetMap contributors'}).addTo(this.map);
    this.layer = L.layerGroup().addTo(this.map);
  },
  initKakao(){
    this.kind='kakao'; const K = kakao.maps;
    this.map = new K.Map($('map'), {center:new K.LatLng(37.55,126.99), level:8});
    this.map.addControl(new K.ZoomControl(), K.ControlPosition.RIGHT);
  },
  clear(){ if(this.kind==='leaflet') this.layer.clearLayers(); else if(this.kind==='kakao'){ this.objs.forEach(o=>o.setMap(null)); this.objs=[]; } },
  circle(lat,lng,r,color){
    if(this.kind==='leaflet') L.circle([lat,lng],{radius:r,color,weight:1,fillColor:color,fillOpacity:.12}).addTo(this.layer);
    else if(this.kind==='kakao'){ const c=new kakao.maps.Circle({center:new kakao.maps.LatLng(lat,lng),radius:r,strokeWeight:1,strokeColor:color,strokeOpacity:.8,fillColor:color,fillOpacity:.12}); c.setMap(this.map); this.objs.push(c); }
  },
  marker(lat,lng,html,title,anchorBottom=true){
    if(this.kind==='leaflet') L.marker([lat,lng],{icon:L.divIcon({className:'',html,iconSize:[30,30],iconAnchor:anchorBottom?[15,30]:[11,11]})}).addTo(this.layer).bindTooltip(title);
    else if(this.kind==='kakao'){ const o=new kakao.maps.CustomOverlay({position:new kakao.maps.LatLng(lat,lng),content:`<div title="${esc(title)}">${html}</div>`,yAnchor:anchorBottom?1:.5,zIndex:3}); o.setMap(this.map); this.objs.push(o); }
  },
  line(pts,{color='#3182f6',weight=5,dash=false,opacity=.9}={}){
    if(pts.length<2) return;
    if(this.kind==='leaflet') L.polyline(pts,{color,weight,opacity,dashArray:dash?'2 10':null,lineCap:'round'}).addTo(this.layer);
    else if(this.kind==='kakao'){
      const path=pts.map(p=>new kakao.maps.LatLng(p[0],p[1]));
      const under=new kakao.maps.Polyline({path,strokeWeight:weight+4,strokeColor:'#ffffff',strokeOpacity:.9,strokeStyle:'solid'}); under.setMap(this.map); this.objs.push(under);
      const l=new kakao.maps.Polyline({path,strokeWeight:weight,strokeColor:color,strokeOpacity:opacity,strokeStyle:dash?'shortdot':'solid'}); l.setMap(this.map); this.objs.push(l);
    }
  },
  fit(pts){
    if(!pts.length) return;
    if(this.kind==='leaflet'){ if(pts.length>1) this.map.fitBounds(pts,{padding:[50,50],maxZoom:15}); else this.map.setView(pts[0],15); }
    else if(this.kind==='kakao'){ const b=new kakao.maps.LatLngBounds(); pts.forEach(p=>b.extend(new kakao.maps.LatLng(p[0],p[1]))); if(pts.length>1) this.map.setBounds(b,60,60,60,60); else { this.map.setCenter(new kakao.maps.LatLng(pts[0][0],pts[0][1])); this.map.setLevel(4); } }
  },
  relayout(){ if(this.kind==='kakao') this.map.relayout(); else if(this.kind==='leaflet') this.map.invalidateSize(); }
};
function drawMap(best){
  if(!M.kind) return;
  M.clear();
  const tag = $('maptag');
  if(!st.venueKey){ tag.textContent = '지도'; return; }
  const v = D.venues[st.venueKey], h = hub(v), dest = [v.lat, v.lng];
  const L0 = (st.live && st.live.level) || (st.ev && st.ev.crowd) || 0;
  M.circle(v.lat, v.lng, 700, LCOL[L0]);
  const pts = st.mode==='transit' ? (h.stations||[]) : (h.parking||[]);
  pts.forEach(p => { const on = best && best.p.name===p.name && best.p.lat===p.lat; M.marker(p.lat,p.lng,`<div class="dot" style="background:${on?'#3182f6':'#9aa4b2'};${on?'width:22px;height:22px':''}"></div>`, p.name, false); });
  const all = [dest];
  if(best){
    const bp = [best.p.lat, best.p.lng]; all.push(bp);
    if(best.route && best.route.segments){
      best.route.segments.forEach(sg => { M.line(sg.path, {color:KCOL[sg.kind]||'#3182f6', weight: sg.kind==='WALKING'?4:6, dash: sg.kind==='WALKING'}); sg.path.forEach(q=>all.push(q)); });
    } else if(st.home) M.line([[st.home.lat, st.home.lng], bp], {color:'#3182f6', weight:5, dash: st.mode==='transit', opacity:.8});
    if(best.walkRoute && best.walkRoute.segments) best.walkRoute.segments.forEach(sg => { M.line(sg.path, {color:'#191f28', weight:5, dash:true}); sg.path.forEach(q=>all.push(q)); });
    else M.line([bp, dest], {color:'#191f28', weight:4, dash:true, opacity:.85});
    tag.textContent = `${st.homeLabel||'출발지'} → ${best.p.name} → ${v.name}${best.real?' · 카카오 길찾기':''}`;
  } else tag.textContent = v.name + (st.live&&st.live.source==='live' ? ` · 지금 ${st.live.label}` : '');
  if(st.home){ M.marker(st.home.lat, st.home.lng, `<div class="pin" style="background:#3182f6"><b>출발</b></div>`, st.homeLabel||'출발지'); all.push([st.home.lat, st.home.lng]); }
  M.marker(v.lat, v.lng, `<div class="pin" style="background:#191f28"><b>공연</b></div>`, v.name);
  M.fit(best || st.home ? all : [dest]);
}

/* ---------- 설정 로드 · 카카오 길찾기 ---------- */
let CFG = {};
async function boot(){
  try{ const r = await fetch('api/config'); if(r.ok) CFG = await r.json(); }catch(e){}
  if(CFG.kakaoJsKey){
    const sc = document.createElement('script');
    sc.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(CFG.kakaoJsKey)}&autoload=false`;
    sc.onload = () => { try{ kakao.maps.load(() => { M.initKakao(); $('maptag').textContent='카카오맵'; drawMap(st.lastBest); }); }catch(e){ M.initLeaflet(); drawMap(st.lastBest); } };
    sc.onerror = () => { M.initLeaflet(); drawMap(st.lastBest); };
    document.head.appendChild(sc);
  } else M.initLeaflet();
}
async function getRoute(type, a, b, mode){
  if(!CFG.hasKakaoRest) return null;
  try{
    const r = await fetch(`api/route?type=${type}&sx=${a.lng}&sy=${a.lat}&ex=${b.lng}&ey=${b.lat}${mode?'&mode='+mode:''}`);
    if(!r.ok) return null; const j = await r.json(); return j.ok ? j : null;
  }catch(e){ return null; }
}
async function refine(list){
  if(!CFG.hasKakaoRest || !list.length) return;
  const v = D.venues[st.venueKey];
  const prof = st.tab==='access' ? st.need : 'walk', ratio = SPEED.walk/SPEED[prof];
  const wmode = st.tab==='access' && (st.need==='wheel'||st.need==='slow') ? 'ACCESSIBLE' : '';
  await Promise.all(list.slice(0,3).map(async o => {
    const [a, w] = await Promise.all([st.home ? getRoute(st.mode==='transit'?'transit':'car', st.home, o.p) : null, getRoute('walk', o.p, v, wmode)]);
    if(a){ o.travel = a.time/60 + (st.mode==='car'?5:0); o.route = a; o.real = true; }
    if(w){ o.walk = w.time/60*ratio*SLOW[o.L]; o.walkRoute = w; o.dw = w.distance/1250; o.real = true; }
    o.total = o.travel + o.walk + o.risk;
  }));
  list.sort((x,y)=>x.total-y.total);
}
function routeHtml(b){
  if(!b.real) return '';
  const rows = [];
  if(b.route && b.route.type==='transit'){
    b.route.segments.forEach(sg => {
      const m = Math.max(1, Math.round((sg.time||0)/60));
      if(sg.kind==='WALKING'){ if(m>1) rows.push(`<li><span class="ic walk">도보</span>${m}분</li>`); }
      else rows.push(`<li><span class="ic ${sg.kind==='BUS'?'bus':'sub'}">${sg.kind==='BUS'?'버스':'지하철'}</span>${esc(sg.vehicles.join(', ')||'')} · ${m}분${sg.guidance?`<small>${esc(sg.guidance)}</small>`:''}</li>`);
    });
    rows.push(`<li class="sum">환승 ${b.route.transfers??0}회${b.route.fare?` · ${Number(b.route.fare).toLocaleString()}원`:''} · ${b.p.name}까지</li>`);
  } else if(b.route && b.route.type==='car'){
    rows.push(`<li><span class="ic sub">자동차</span>${Math.round(b.route.distance/1000)}km · ${Math.round(b.route.time/60)}분 (실시간 교통 반영)</li>`);
  }
  if(b.walkRoute) rows.push(`<li><span class="ic walk">도보</span>${b.p.name} → 공연장 ${Math.round(b.walkRoute.distance)}m${b.walkRoute.mode==='ACCESSIBLE'?' · 계단 적은 길':''}</li>`);
  const link = (b.route && b.route.link) || `https://map.kakao.com/link/to/${encodeURIComponent(b.p.name)},${b.p.lat},${b.p.lng}`;
  return `<ul class="route">${rows.join('')}</ul><a class="btn kakao" href="${esc(link)}" target="_blank" rel="noopener">카카오맵에서 길안내 열기</a>`;
}
boot();
const h0 = location.hash.slice(1); if(h0==='access') setTab('access');
})();
