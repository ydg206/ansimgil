// Vercel 서버리스 함수: 서울 실시간 도시데이터 프록시
// 인증키(SEOUL_API_KEY)는 서버에만 두고, 브라우저에는 정리된 값만 돌려줍니다.
// 호출 예: /api/citydata?area=올림픽공원

const LVL = { '여유': 1, '보통': 2, '약간 붐빔': 3, '붐빔': 4 };
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
const arr = v => (Array.isArray(v) ? v : v ? [v] : []);

module.exports = async (req, res) => {
  const area = (req.query && req.query.area) || '';
  const key = process.env.SEOUL_API_KEY;
  if (!area) return res.status(400).json({ error: 'AREA_REQUIRED' });
  if (!key) return res.status(503).json({ error: 'NO_KEY', message: 'SEOUL_API_KEY 환경변수가 없습니다.' });

  const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(key)}/json/citydata/1/5/${encodeURIComponent(area)}`;
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json' } });
    const j = await r.json();
    const c = j.CITYDATA || (j['SeoulRtd.citydata'] && j['SeoulRtd.citydata'][0]) || null;
    if (!c) return res.status(502).json({ error: 'BAD_RESPONSE', result: j.RESULT || j.result || null });

    const p = arr(c.LIVE_PPLTN_STTS)[0] || {};
    const fcst = arr(p.FCST_PPLTN).map(f => ({
      time: f.FCST_TIME, level: LVL[f.FCST_CONGEST_LVL] || null, label: f.FCST_CONGEST_LVL,
      min: num(f.FCST_PPLTN_MIN), max: num(f.FCST_PPLTN_MAX)
    }));
    const parking = arr(c.PRK_STTS).map(k => ({
      name: k.PRK_NM, capacity: num(k.CPCTY), current: num(k.CUR_PRK_CNT),
      lat: num(k.LAT), lng: num(k.LNG), updated: k.CUR_PRK_TIME || null
    })).filter(k => k.name);
    const subway = arr(c.SUB_STTS).map(s => ({
      name: s.SUB_STN_NM, line: s.SUB_STN_LINE, lat: num(s.SUB_STN_Y), lng: num(s.SUB_STN_X)
    })).filter(s => s.name);

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=120');
    return res.status(200).json({
      source: 'live',
      area: c.AREA_NM || area,
      level: LVL[p.AREA_CONGEST_LVL] || null,
      label: p.AREA_CONGEST_LVL || null,
      message: p.AREA_CONGEST_MSG || null,
      min: num(p.AREA_PPLTN_MIN), max: num(p.AREA_PPLTN_MAX),
      time: p.PPLTN_TIME || null,
      fcst, parking, subway,
      debugKeys: req.query.debug ? Object.keys(c) : undefined
    });
  } catch (e) {
    return res.status(502).json({ error: 'FETCH_FAILED', message: String(e && e.message || e) });
  }
};
