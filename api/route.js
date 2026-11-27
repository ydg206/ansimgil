// Vercel 서버리스 함수: 카카오 길찾기 프록시 (REST API 키는 서버에만 보관)
//  /api/route?type=transit&sx=경도&sy=위도&ex=경도&ey=위도   대중교통 (카카오맵 API)
//  /api/route?type=walk&...&mode=ACCESSIBLE                   도보 (ACCESSIBLE = 계단 적은 길)
//  /api/route?type=car&...                                     자동차 (카카오모빌리티 길찾기)
const thin = (pts, max = 400) => { if (pts.length <= max) return pts; const k = Math.ceil(pts.length / max); return pts.filter((_, i) => i % k === 0 || i === pts.length - 1); };

module.exports = async (req, res) => {
  const key = process.env.KAKAO_REST_KEY;
  if (!key) return res.status(503).json({ error: 'NO_KEY', message: 'KAKAO_REST_KEY 환경변수가 없습니다.' });
  const { type = 'walk', sx, sy, ex, ey, mode } = req.query || {};
  if (![sx, sy, ex, ey].every(v => v && !isNaN(Number(v)))) return res.status(400).json({ error: 'BAD_COORDS' });
  const H = { Authorization: `KakaoAK ${key}` };
  try {
    if (type === 'car') {
      const u = `https://apis-navi.kakaomobility.com/v1/directions?origin=${sx},${sy}&destination=${ex},${ey}&priority=RECOMMEND`;
      const j = await (await fetch(u, { headers: H })).json();
      const r = j.routes && j.routes[0];
      if (!r || r.result_code !== 0) return res.status(200).json({ ok: false, status: r ? r.result_msg : 'NO_ROUTE' });
      const pts = [];
      (r.sections || []).forEach(s => (s.roads || []).forEach(rd => { const v = rd.vertexes || []; for (let i = 0; i < v.length; i += 2) pts.push([v[i + 1], v[i]]); }));
      res.setHeader('Cache-Control', 's-maxage=120');
      return res.status(200).json({ ok: true, type, time: r.summary.duration, distance: r.summary.distance, segments: [{ kind: 'CAR', path: thin(pts) }] });
    }
    if (type === 'transit') {
      const u = `https://dapi.kakao.com/v2/routing/publictraffic?start_x=${sx}&start_y=${sy}&end_x=${ex}&end_y=${ey}`;
      const j = await (await fetch(u, { headers: H })).json();
      if (j.status !== 'OK' || !j.routes || !j.routes.length) return res.status(200).json({ ok: false, status: j.status || 'NO_ROUTE' });
      const r = j.routes[0];
      const segments = (r.steps || []).map(s => ({
        kind: s.properties.type, time: s.properties.time, distance: s.properties.distance,
        guidance: s.properties.guidance || '',
        vehicles: (s.properties.vehicles || []).map(v => v.name).filter(Boolean),
        path: thin(((s.path && s.path.points) || []).map(p => [p[1], p[0]]), 150)
      }));
      res.setHeader('Cache-Control', 's-maxage=120');
      return res.status(200).json({ ok: true, type, time: r.properties.totalTime, distance: r.properties.totalDistance, transfers: r.properties.transfers, fare: r.properties.fare && r.properties.fare.value, link: j.properties && j.properties.landingURL, segments });
    }
    // walk
    const rm = ['ACCESSIBLE', 'SHORTEST', 'BROAD_FIRST'].includes(mode) ? mode : 'BROAD_FIRST';
    const u = `https://dapi.kakao.com/v2/routing/walk?start_x=${sx}&start_y=${sy}&end_x=${ex}&end_y=${ey}&route_mode=${rm}`;
    const j = await (await fetch(u, { headers: H })).json();
    if (j.status !== 'OK' || !j.route) return res.status(200).json({ ok: false, status: j.status || 'NO_ROUTE' });
    const pts = [], guide = [];
    (j.route.legs || []).forEach(l => (l.steps || []).forEach(s => { ((s.path && s.path.points) || []).forEach(p => pts.push([p[1], p[0]])); if (s.properties.guidance) guide.push(s.properties.guidance); }));
    res.setHeader('Cache-Control', 's-maxage=300');
    return res.status(200).json({ ok: true, type, mode: rm, time: j.route.properties.totalTime, distance: j.route.properties.totalDistance, link: j.route.properties.landingUrl, guide: guide.slice(0, 12), segments: [{ kind: 'WALKING', path: thin(pts) }] });
  } catch (e) {
    return res.status(502).json({ error: 'FETCH_FAILED', message: String((e && e.message) || e) });
  }
};
