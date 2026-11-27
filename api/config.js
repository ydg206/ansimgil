// 브라우저가 쓸 공개 설정. 카카오 JavaScript 키는 원래 웹페이지에 노출되는 키이며,
// 카카오 디벨로퍼스에 등록한 도메인에서만 동작합니다.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=600');
  res.status(200).json({
    kakaoJsKey: process.env.KAKAO_JS_KEY || null,
    hasKakaoRest: !!process.env.KAKAO_REST_KEY,
    hasSeoul: !!process.env.SEOUL_API_KEY
  });
};
