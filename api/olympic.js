// Vercel 서버리스 함수: 올림픽공원 공연장별 현황
// 한국체육산업개발(주) 공개 데이터 3가지를 합쳐 돌려줍니다.
//  1) 올림픽공원 공연·행사 일정 (공연장, 날짜, 시작 시각, 공연 시간)
//  2) 올림픽공원 실시간 방문객 예측 (예상 방문객, 혼잡도, 주차 대수, 시간대별 예측)
// 인증키가 필요 없는 기관 공개 서비스입니다. 호출 예: /api/olympic

const BASE = 'https://www.ksponco.or.kr';
const UA = { 'User-Agent': 'Mozilla/5.0 (ansimgil; public-data contest)', Accept: 'application/json, text/plain, */*' };

// 일정의 공연장 이름(plc) → 안심길 공연장 키
function venueKey(plc) {
  const p = String(plc || '').replace(/\s+/g, '');
  if (/KSPO|체조/.test(p)) return 'kspodome';
  if (/아레나|핸드볼/.test(p)) return 'arena';
  if (/뮤즈/.test(p)) return 'muselive';
  if (/올림픽홀/.test(p)) return 'olympichall';
  if (/우리금융|역도/.test(p)) return 'woori';
  if (/K-?아트/.test(p)) return 'kart';
  if (/88잔디|잔디마당/.test(p)) return 'lawn88';
  if (/수변/.test(p)) return 'lake';
  return 'outdoor';
}

const kstNow = () => new Date(Date.now() + 9 * 3600e3); // UTC 메서드로 읽으면 한국 시각
const ymd = d => d.toISOString().slice(0, 10);
const DOW = ['일', '월', '화', '수', '목', '금', '토'];

// "오후 6시", "6PM", "18:00", "19시 30분" 같은 표현에서 시각(분) 목록 추출
function times(s) {
  const out = [];
  const re = /(오전|오후)?\s*(\d{1,2})\s*(?::\s*(\d{2})(?::\d{2})?|시\s*(?:(\d{1,2})\s*분|반)?)\s*(AM|PM)?|(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi;
  let m;
  while ((m = re.exec(s))) {
    let h, mi, ap;
    if (m[6] !== undefined) { h = +m[6]; mi = +(m[7] || 0); ap = m[8]; }
    else { h = +m[2]; mi = +(m[3] || m[4] || (/반/.test(m[0]) ? 30 : 0)); ap = m[5] || (m[1] === '오후' ? 'PM' : m[1] === '오전' ? 'AM' : ''); }
    ap = String(ap || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    if (!ap && h >= 1 && h <= 9 && !/:/.test(m[0])) h += 12; // "토 6시" 처럼 오전/오후가 없으면 공연은 저녁으로 봄
    if (h >= 0 && h < 24 && mi < 60) out.push(h * 60 + mi);
  }
  return out;
}

// 자유 형식의 공연 시각 문장에서 특정 날짜의 시작 시각을 찾음
function startsOn(tm, date) {
  const s = String(tm || '').replace(/\s+/g, ' ');
  const mo = date.getUTCMonth() + 1, da = date.getUTCDate(), dow = DOW[date.getUTCDay()];
  // 0) 요일 바로 뒤에 시각이 오는 형식: "토 오후 6시 / 일 오후 4시", "11월 13일 금 7PM"
  //    ("28일 오후"의 '일'이나 "(토)"처럼 괄호 안 요일은 제외)
  const wre = /(?<![\d가-힣(])([월화수목금토일](?:\s*[,·~\-]?\s*[월화수목금토일]){0,6})(?=\s*(?:오전|오후|\d))/g;
  const wk = []; let w;
  while ((w = wre.exec(s))) wk.push({ i: w.index, end: wre.lastIndex, days: w[1] });
  for (let k = 0; k < wk.length; k++) {
    let days = wk[k].days.replace(/[\s,·]/g, '');
    if (/[~\-]/.test(days)) { const a = DOW.indexOf(days[0]), b = DOW.indexOf(days[days.length - 1]); days = ''; for (let i = a; ; i = (i + 1) % 7) { days += DOW[i]; if (i === b) break; } }
    if (!days.includes(dow)) continue;
    const t = times(s.slice(wk[k].end, k + 1 < wk.length ? wk[k + 1].i : undefined));
    if (t.length) return { list: t, known: true };
  }
  // 1) 날짜가 적힌 형식: "11월 28일(토) 오후 6시", "2026.11.21.(SAT) 6PM"
  const dateRe = /(?:(\d{4})[.\-년]\s*)?(\d{1,2})\s*(?:월|[.\-/])\s*(\d{1,2})\s*일?\.?/g;
  const marks = []; let m;
  while ((m = dateRe.exec(s))) { const M = +m[2], Dd = +m[3]; if (M >= 1 && M <= 12 && Dd >= 1 && Dd <= 31) marks.push({ i: m.index, end: dateRe.lastIndex, M, D: Dd }); }
  if (marks.length) {
    for (let k = 0; k < marks.length; k++) {
      if (marks[k].M === mo && marks[k].D === da) {
        const seg = s.slice(marks[k].end, k + 1 < marks.length ? marks[k + 1].i : undefined);
        const t = times(seg);
        if (t.length) return { list: t, known: true };
      }
    }
  }
  // 2) 요일 형식: "금 오후 7시 / 토 오후 6시", "수목금 19시 30분 / 토 15시, 19시"
  const parts = s.split(/\/|\|/);
  for (const p of parts) {
    const head = (p.match(/^[\s(]*([월화수목금토일](?:\s*[,·~\-]?\s*[월화수목금토일])*)/) || [])[1];
    if (head) {
      let days = head.replace(/[\s,·]/g, '');
      if (/~|-/.test(days)) { const a = DOW.indexOf(days[0]), b = DOW.indexOf(days[days.length - 1]); days = ''; for (let i = a; ; i = (i + 1) % 7) { days += DOW[i]; if (i === b) break; } }
      if (days.includes(dow)) { const t = times(p); if (t.length) return { list: t, known: true }; }
    }
  }
  // 3) 시각만 하나 적힌 형식: "매일 19시 30분", "오후 8시"
  if (!marks.length && !wk.length) { const t = times(s); if (t.length) return { list: t, known: true }; }
  // 4) 알 수 없으면 주말 오후 6시, 평일 오후 7시 30분으로 추정
  return { list: [date.getUTCDay() % 6 === 0 ? 18 * 60 : 19 * 60 + 30], known: false };
}

const durOf = nd => { const m = String(nd || '').match(/(\d{2,3})\s*분/); return m ? Math.min(300, +m[1]) : 150; };

async function getJSON(url, opt = {}) {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
  try { const r = await fetch(url, { ...opt, headers: { ...UA, ...(opt.headers || {}) }, signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(to); }
}
async function schedule(y, m) {
  const mm = String(m).padStart(2, '0');
  const j = await getJSON(BASE + '/olympicpark/eventInfo/eventInfoListAjax.es', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ nowYM: `${y}${mm}`, year: String(y), month: mm, plcCd: '' })
  });
  return Array.isArray(j) && Array.isArray(j[0]) ? j[0] : [];
}

module.exports = async (req, res) => {
  const now = kstNow();
  const out = { ok: true, time: now.toISOString().slice(0, 16).replace('T', ' '), park: null, hours: [], shows: [], errors: [] };
  const days = [now, new Date(now.getTime() + 86400e3)];
  const months = [...new Set(days.map(d => `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}`))].map(s => s.split('-').map(Number));

  const [nowR, todayR, ...schR] = await Promise.allSettled([
    getJSON(BASE + '/online/prediction/now.do'),
    getJSON(BASE + '/online/prediction/today.do'),
    ...months.map(([y, m]) => schedule(y, m))
  ]);

  if (nowR.status === 'fulfilled' && nowR.value && nowR.value.result) {
    const r = nowR.value.result;
    out.park = { visitors: r.predictedVisitor, percent: r.congestionPercent, label: r.congestionLevel, parking: r.curParking, perfCount: r.perfCount, updated: r.currentDateTime };
  } else out.errors.push('now');
  if (todayR.status === 'fulfilled' && todayR.value && Array.isArray(todayR.value.hours)) {
    out.hours = todayR.value.hours.map(h => ({ hour: h.hour, visitors: h.predictedVisitor, percent: h.congestionPercent, label: h.congestionLevel }));
  } else out.errors.push('today');

  const items = schR.filter(x => x.status === 'fulfilled').flatMap(x => x.value);
  if (!schR.some(x => x.status === 'fulfilled')) out.errors.push('schedule');
  const seen = new Set();
  for (const it of items) {
    const b = String(it.beginDt || '').slice(0, 10), e = String(it.endDt || it.beginDt || '').slice(0, 10);
    for (const d of days) {
      const key = ymd(d);
      if (!b || key < b || key > e) continue;
      const st = startsOn(it.tm, d), dur = durOf(it.ndTm);
      for (const s of st.list) {
        const id = `${it.evtSeq}-${key}-${s}`; if (seen.has(id)) continue; seen.add(id);
        out.shows.push({ venue: venueKey(it.plc), plc: String(it.plc || '').trim(), title: String(it.title || '').trim(), date: key, start: s, end: s + dur, dur, timeKnown: st.known });
      }
    }
  }
  out.shows.sort((a, b) => (a.date + String(a.start).padStart(4, '0')).localeCompare(b.date + String(b.start).padStart(4, '0')));
  if (out.errors.length === 3) out.ok = false;
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=300');
  res.status(out.ok ? 200 : 502).json(out);
};
module.exports._test = { startsOn, times, venueKey, durOf };
