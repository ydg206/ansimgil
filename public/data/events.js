/* 매년 열리는 공연·축제와 상시 공연장 목록.
   area: 서울 실시간 도시데이터 주요장소 이름(실시간 혼잡도 조회 키). null이면 실시간 데이터 미제공 지역.
   crowd: 행사 규모 기반 예상 혼잡 단계(1 여유 ~ 4 붐빔). 실시간·예측 데이터가 없을 때 대신 씀.
   좌표는 지도 표시용 근사값입니다. 개최지·일정은 해마다 바뀔 수 있어 방문 전 공식 안내 확인 필요. */
window.SAFE_DATA = {
  venues: {
    olympic: {name:'올림픽공원', area:'올림픽공원', lat:37.5207, lng:127.1215,
      stations:[
        {name:'올림픽공원역', line:'5·9호선', lat:37.5162, lng:127.1307},
        {name:'몽촌토성역', line:'8호선', lat:37.5170, lng:127.1126},
        {name:'한성백제역', line:'9호선', lat:37.5164, lng:127.1162},
        {name:'방이역', line:'5호선', lat:37.5086, lng:127.1265}],
      parking:[
        {name:'올림픽공원 북2문 주차장', lat:37.5221, lng:127.1268},
        {name:'올림픽공원 동2문 주차장', lat:37.5163, lng:127.1289},
        {name:'올림픽공원 남2문 주차장', lat:37.5150, lng:127.1246}],
      kspo:true},
    /* 올림픽공원 공연장: cap = 한국체육산업개발 공연장안내 공식 수용인원, draw = 기관 대관&시설자료 원본 파일(/kspo/ 경유로 그대로 불러옴) */
    arena: {name:'티켓링크 라이브 아레나', parent:'olympic', area:'올림픽공원', lat:37.5174, lng:127.1263, indoor:'arena/', cap:5003, capNote:'5,003석',
      draw:[{t:'대피 경로·3D 실측 모델', type:'link', f:'arena/'}]},
    kspodome: {name:'KSPO DOME', parent:'olympic', area:'올림픽공원', lat:37.5193, lng:127.1274, cap:15000, capNote:'15,000석',
      draw:[{t:'1층 평면도', type:'pdf', f:'popimg_acro_1f.pdf'},{t:'2층 평면도', type:'pdf', f:'popimg_acro_2f.pdf'},{t:'3층 평면도', type:'pdf', f:'popimg_acro_3f.pdf'}]},
    olympichall: {name:'올림픽홀', parent:'olympic', area:'올림픽공원', lat:37.5147, lng:127.1275, cap:2900, capNote:'고정 2,432석 + 플로어 500~600석',
      draw:[{t:'좌석 배치도', type:'img', f:'form3_8.jpg'},{t:'1층 평면도', type:'pdf', f:'olympichall_1.pdf'},{t:'2층 평면도', type:'pdf', f:'olympichall_2.pdf'},{t:'지하층 평면도', type:'pdf', f:'olympichall_3.pdf'}]},
    muselive: {name:'뮤즈라이브', parent:'olympic', area:'올림픽공원', lat:37.5144, lng:127.1272, cap:240, capNote:'약 240석(올림픽홀 내 소공연장)',
      draw:[{t:'좌석 배치도', type:'img', f:'form4_1.jpg'},{t:'시설 도면 1', type:'pdf', f:'muselive_data_1.pdf'},{t:'시설 도면 2', type:'pdf', f:'muselive_data_2.pdf'}]},
    woori: {name:'우리금융아트홀', parent:'olympic', area:'올림픽공원', lat:37.5168, lng:127.1250, cap:1184, capNote:'1,184석(휠체어석 12석)',
      draw:[{t:'좌석 배치도', type:'img', f:'form5_12.jpg'},{t:'객석 도면', type:'pdf', f:'f12.pdf'}]},
    lawn88: {name:'88잔디마당', parent:'olympic', area:'올림픽공원', lat:37.5188, lng:127.1253, cap:10000, capNote:'야외 · 1만 명 이상(행사별 상이)', outdoor:true,
      draw:[{t:'3D 실측 모델', type:'glb', f:'88_glb.zip', mb:5}]},
    lake: {name:'88호수 수변무대', parent:'olympic', area:'올림픽공원', lat:37.5211, lng:127.1255, cap:3000, capNote:'야외(행사별 상이)', outdoor:true,
      draw:[{t:'3D 실측 모델', type:'glb', f:'lake_glb.zip', mb:10}]},
    yeouido: {name:'여의도한강공원', area:'여의도한강공원', lat:37.5285, lng:126.9327,
      stations:[
        {name:'여의나루역', line:'5호선', lat:37.5271, lng:126.9329},
        {name:'여의도역', line:'5·9호선', lat:37.5216, lng:126.9243},
        {name:'샛강역', line:'9호선·신림선', lat:37.5172, lng:126.9289},
        {name:'마포역', line:'5호선', lat:37.5395, lng:126.9459}],
      parking:[{name:'여의도한강공원 주차장', lat:37.5262, lng:126.9365}]},
    nanji: {name:'난지한강공원', area:'난지한강공원', lat:37.5664, lng:126.8760,
      stations:[
        {name:'월드컵경기장역', line:'6호선', lat:37.5684, lng:126.8975},
        {name:'마포구청역', line:'6호선', lat:37.5634, lng:126.9034},
        {name:'디지털미디어시티역', line:'6호선·경의중앙·공항철도', lat:37.5768, lng:126.9006}],
      parking:[{name:'난지한강공원 주차장', lat:37.5680, lng:126.8790}]},
    oilbase: {name:'문화비축기지', area:null, lat:37.5714, lng:126.8946,
      stations:[
        {name:'월드컵경기장역', line:'6호선', lat:37.5684, lng:126.8975},
        {name:'마포구청역', line:'6호선', lat:37.5634, lng:126.9034}],
      parking:[{name:'문화비축기지 주차장', lat:37.5718, lng:126.8936}]},
    bosingak: {name:'보신각', area:'보신각', lat:37.5700, lng:126.9837,
      stations:[
        {name:'종각역', line:'1호선', lat:37.5702, lng:126.9831},
        {name:'종로3가역', line:'1·3·5호선', lat:37.5715, lng:126.9915},
        {name:'광화문역', line:'5호선', lat:37.5710, lng:126.9768},
        {name:'을지로입구역', line:'2호선', lat:37.5660, lng:126.9822}],
      parking:[]},
    gwanghwamun: {name:'광화문광장', area:'광화문광장', lat:37.5723, lng:126.9769,
      stations:[
        {name:'광화문역', line:'5호선', lat:37.5710, lng:126.9768},
        {name:'경복궁역', line:'3호선', lat:37.5759, lng:126.9735},
        {name:'시청역', line:'1·2호선', lat:37.5657, lng:126.9769}],
      parking:[{name:'세종로 공영주차장', lat:37.5730, lng:126.9760}]},
    itaewon: {name:'이태원 관광특구', area:'이태원 관광특구', lat:37.5345, lng:126.9946,
      stations:[
        {name:'이태원역', line:'6호선', lat:37.5345, lng:126.9946},
        {name:'녹사평역', line:'6호선', lat:37.5348, lng:126.9866},
        {name:'한강진역', line:'6호선', lat:37.5397, lng:127.0018}],
      parking:[]},
    hongdae: {name:'홍대 관광특구', area:'홍대 관광특구', lat:37.5563, lng:126.9236,
      stations:[
        {name:'홍대입구역', line:'2호선·경의중앙·공항철도', lat:37.5572, lng:126.9245},
        {name:'상수역', line:'6호선', lat:37.5478, lng:126.9228},
        {name:'합정역', line:'2·6호선', lat:37.5495, lng:126.9139}],
      parking:[]},
    sinchon: {name:'신촌·이대역 일대', area:'신촌·이대역', lat:37.5559, lng:126.9368,
      stations:[
        {name:'신촌역', line:'2호선', lat:37.5552, lng:126.9368},
        {name:'이대역', line:'2호선', lat:37.5567, lng:126.9460},
        {name:'신촌역', line:'경의중앙선', lat:37.5598, lng:126.9425}],
      parking:[]},
    jamsil: {name:'잠실종합운동장', area:'잠실종합운동장', lat:37.5148, lng:127.0736,
      stations:[
        {name:'종합운동장역', line:'2·9호선', lat:37.5110, lng:127.0736},
        {name:'잠실새내역', line:'2호선', lat:37.5116, lng:127.0863},
        {name:'삼성역', line:'2호선', lat:37.5088, lng:127.0631}],
      parking:[{name:'잠실종합운동장 주차장', lat:37.5135, lng:127.0700}]}
  },
  events: [
    {id:'sjf', name:'서울재즈페스티벌', alias:['서재페','서울재즈','seoul jazz'], venue:'lawn88', when:'매년 5월', last:'2026.5.22~24 올림픽공원', crowd:3, kspo:true},
    {id:'parkmusic', name:'서울 파크 뮤직 페스티벌', alias:['파크뮤직','파크 뮤직'], venue:'lawn88', when:'매년 6월', last:'2026.6.20~21 올림픽공원 · 양일 약 2만4천 명', crowd:3, kspo:true},
    {id:'gmf', name:'그랜드 민트 페스티벌', alias:['그민페','그랜드민트'], venue:'lawn88', when:'매년 10월', last:'2026.10.17~18 올림픽공원', crowd:3, kspo:true},
    {id:'arena', name:'티켓링크 라이브 아레나 공연', alias:['핸드볼경기장','라이브아레나','라이브 아레나','핸드볼'], venue:'arena', when:'연중 콘서트', last:'약 5,000석 · K-pop 공연 다수', crowd:2, kspo:true},
    {id:'kspodome', name:'KSPO DOME 공연', alias:['체조경기장','kspo돔','케이스포돔','올림픽체조경기장'], venue:'kspodome', when:'연중 콘서트', last:'수용인원 15,000석', crowd:3, kspo:true},
    {id:'ohall', name:'올림픽홀 공연', alias:['올림픽홀'], venue:'olympichall', when:'연중 공연', last:'고정 2,432석 + 플로어', crowd:2, kspo:true},
    {id:'woori', name:'우리금융아트홀 공연', alias:['우리금융아트홀','역도경기장','아트홀'], venue:'woori', when:'연중 뮤지컬·공연', last:'1,184석', crowd:2, kspo:true},
    {id:'muse', name:'뮤즈라이브 공연', alias:['뮤즈라이브'], venue:'muselive', when:'연중 공연', last:'올림픽홀 내 소공연장', crowd:1, kspo:true},
    {id:'fireworks', name:'서울세계불꽃축제', alias:['불꽃축제','여의도 불꽃','세계불꽃'], venue:'yeouido', when:'매년 9~10월', last:'2026.9.5 여의도한강공원 · 약 100만 명', crowd:4},
    {id:'peak', name:'피크페스티벌', alias:['피크 페스티벌','피크페'], venue:'nanji', when:'매년 5월', last:'2026.5.23~24 난지한강공원', crowd:3},
    {id:'bml', name:'뷰티풀 민트 라이프', alias:['뷰민라','뷰티풀민트'], venue:'oilbase', when:'매년 5월', last:'2026.5.30~31 문화비축기지(이전엔 올림픽공원)', crowd:3},
    {id:'bell', name:'제야의 종 타종행사', alias:['제야의종','타종','보신각','새해 타종'], venue:'bosingak', when:'매년 12월 31일', last:'2025.12.31 보신각 일대', crowd:4},
    {id:'countdown', name:'광화문 새해 카운트다운', alias:['카운트다운','광화문 새해','서울라이트'], venue:'gwanghwamun', when:'매년 12월 31일', last:'2025.12.31 광화문광장', crowd:4},
    {id:'halloween-itw', name:'이태원 핼러윈·거리축제', alias:['이태원','핼러윈','할로윈','지구촌축제','k-wave'], venue:'itaewon', when:'매년 10월', last:'핼러윈 인파 중점관리지역', crowd:4},
    {id:'halloween-hd', name:'홍대 핼러윈', alias:['홍대','홍대 할로윈','홍대 핼러윈'], venue:'hongdae', when:'매년 10월 말', last:'핼러윈 인파 중점관리지역', crowd:4},
    {id:'sinchon', name:'신촌 글로벌 청춘축제', alias:['신촌축제','신촌 축제','신촌'], venue:'sinchon', when:'매년 9월', last:'2026.9.11~13 신촌 일대', crowd:3},
    {id:'baseball', name:'잠실야구장 경기', alias:['잠실야구','야구','잠실','lg 트윈스','두산 베어스'], venue:'jamsil', when:'프로야구 시즌(3~10월)', last:'잠실종합운동장', crowd:3}
  ],
  /* 출발지 직접 선택용: 서울 25개 구 대략 중심 좌표 */
  districts: [
    ['강남구',37.5172,127.0473],['강동구',37.5301,127.1238],['강북구',37.6396,127.0257],['강서구',37.5509,126.8495],['관악구',37.4784,126.9516],
    ['광진구',37.5385,127.0823],['구로구',37.4954,126.8874],['금천구',37.4569,126.8955],['노원구',37.6542,127.0568],['도봉구',37.6688,127.0471],
    ['동대문구',37.5744,127.0400],['동작구',37.5124,126.9393],['마포구',37.5663,126.9019],['서대문구',37.5791,126.9368],['서초구',37.4837,127.0324],
    ['성동구',37.5633,127.0371],['성북구',37.5894,127.0167],['송파구',37.5145,127.1059],['양천구',37.5170,126.8664],['영등포구',37.5264,126.8962],
    ['용산구',37.5324,126.9900],['은평구',37.6027,126.9291],['종로구',37.5735,126.9790],['중구',37.5641,126.9979],['중랑구',37.6063,127.0925]
  ]
};
