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

const st = {tab:'general', ev:null, venueKey:null, home:null, homeLabel:'', mode:'transit', when:0, need:'wheel', live:null};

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
async function renderEvent(){
  const e = st.ev, v = D.venues[st.venueKey], h = hub(v);
  const card = $('eventCard'); card.hidden = false;
  card.innerHTML = `<div class="top2"><div><h2>${esc(e.name)}</h2><div class="meta">${esc(v.name)}${e.when?' · '+esc(e.when):''}</div></div><span id="liveBadge">${badge(0,'확인 중')}</span></div>${e.last?`<div class="meta" style="margin-top:8px">${esc(e.last)}</div>`:''}<div class="src" id="liveSrc"></div>`;
  drawMap();
  st.live = await loadLive(v.area || h.area);
  const lvl = st.live.level || e.crowd;
  $('liveBadge').innerHTML = badge(lvl, st.live.source==='live' ? '지금 '+st.live.label : '행사 당일 예상 '+LV[lvl]);
  $('liveSrc').textContent = srcText(st.live, e);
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
seg('mode','mode'); seg('when','when'); seg('need','need');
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
    let L = L0; if(dw>0.9) L = Math.max(1, L-1);
    const dHome = st.home ? km(st.home, p) : 0;
    const travel = st.mode==='transit' ? 8 + dHome*1.35/30*60 : 5 + dHome*1.4/25*60;
    const walk = dw*1250/speed/60 * SLOW[L];
    let risk = RISK[L]*riskMul, note = [];
    let off = false;
    if(p.kind==='parking' && st.live && st.live.parking && st.live.parking.length){
      const lp = st.live.parking.filter(x=>x.lat&&x.lng).map(x=>({x, d:km(x,p)})).sort((a,b)=>a.d-b.d)[0];
      if(lp && lp.d<0.6 && lp.x.capacity){ const occ = lp.x.current/lp.x.capacity; p.occ = occ; if(occ>=0.95){ risk += 20; note.push('만차에 가까움'); } else note.push(`주차 ${Math.round(occ*100)}% 사용 중`); }
    }
    if(st.tab==='access' && L>=3){ risk += 30; off = true; note.push('혼잡해서 피하기 권장'); }
    if(st.tab==='access' && st.need==='wheel' && p.kind==='station') note.push('역 엘리베이터 위치 미리 확인');
    list.push({p, L, dw, travel, walk, risk, total: travel+walk+risk, note, off, src});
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
    <div class="src">${srcText(st.live, st.ev)}${area.src==='forecast'?' · 도착 시각 예측값 사용':''}</div>`;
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
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {maxZoom:19, attribution:'&copy; OpenStreetMap &copy; CARTO'}).addTo(this.map);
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
