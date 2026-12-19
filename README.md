# 팩폭사주 · 무료 맛보기 랜딩

`app.sajufactory.com/b/pakpok` 로 들어오는 사람을 **무료 맛보기 → 분석지 주문**으로 잇는 브리지 페이지입니다.
정적 HTML/CSS/JS 한 장이라 빌드가 없고, GitHub Pages에서 그대로 뜹니다.

- 라이브: https://somahwang-ux.github.io/pakpoksaju/
- 주문/결제는 기존 팩폭사주 주문 페이지가 그대로 처리합니다. 이 페이지는 결제 정보를 받지 않습니다.

## 구조

```
index.html            화면 전체 (히어로 → 무료 결과 → 미리보기 → 고민별 맞춤 칩 → 베스트 3종)
assets/style.css      다크 미드나잇 + 민트/라벤더 톤 (b/pakpok과 동일 팔레트)
assets/sterms.js      24절기(12절) 입절 시각 데이터 1900~2040, KST
assets/lunar.js       음력→양력 변환 데이터·계산 1900~2050 (한국천문연구원 음양력 기준, 외부 API 없음)
assets/engine.js      만세력 계산 (년주·월주·일주·시주, 십성, 오행, 강약)
assets/content.js     팩폭 문구 (일간 10 × 월지 12 조합 120개 + 2027 정미년 10개)
assets/app.js         폼 처리 · 결과 렌더 · 미리보기 탭 · 하단 고정 CTA
```

## 만세력 계산 방식

| 항목 | 기준 |
| --- | --- |
| 년주 | **입춘 절입 시각** 기준 (입춘 전 출생은 전년도) |
| 월주 | **12절** 기준 — 입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설·소한 |
| 일주 | 60갑자 순환 (율리우스 적일 기반, 2026-12-17 = 을축일로 검증) |
| 시주 | 2시간 시진 + 오서둔(五鼠遁). '모름'이면 시주를 비우고 6글자로 계산 |
| 절기 데이터 | 지심 겉보기 황경이 15° 배수를 지나는 시각을 천문 계산으로 생성 (분 단위) |
| 생년월일 기준 | 폼에서 **양력 / 음력(평달) / 음력(윤달)** 선택. 음력이면 `assets/lunar.js` 로 양력으로 바꿔 계산하고 결과에 `음력 → 양력` 두 날짜를 함께 표시 |

## 음력 변환 검증 (1900~2050)

`assets/lunar.js` 는 한국천문연구원(KARI) 음양력 테이블에서 추출한 월 크기·윤달 데이터를 내장합니다.
외부 API를 부르지 않으므로 오프라인·정적 호스팅에서 그대로 동작합니다.

- **필수 검증**: 음력 1974-10-16 → 양력 1974-11-29, 사주 갑인년 을해월 갑술일 (일치)
- 음력 1900-01-01 ~ 2050-12-31 **55,163개 날짜 전수**를 원본 KARI 라이브러리와 대조: 불일치 0
  (2050년 말 양력 2051년으로 넘어가는 41건은 대조 도구가 2050-12-31에서 잘린 것 — 폼 입력 범위는 2040년까지라 영향 없음)
- 양력 1900-01-31 ~ 2050-12-31 **55,122일 전수** 역변환 대조: 불일치 0
- 공개 자료 교차 확인: KASI 2027년 달력자료의 음력 1~12월 1일(2027-02-07 … 2027-12-28) 12건 모두 일치,
  2027년 설날 = 2월 7일(중국 2월 6일과 다름), 2026년 추석 = 9월 25일과 일치
- 음력 1974년의 윤달은 윤4월 — 윤5월을 고르면 "윤5월이 없습니다" 안내가 뜨고, 29일까지인 달에 30일을 넣으면 "29일까지입니다" 안내가 뜭니다

검증 예: 1974-11-29 → 갑인년 을해월 갑술일 (공개 만세력 대조 일치), 2026-12-17 → 병오년 경자월 을축일,
1974-02-04 13:00(입춘 13:59 이전) → 계축년 을축월.

> 태어난 시를 모르면 12:00 기준으로 년·월 경계를 판정합니다. 절입과 하루 이내로 붙은 경우 결과에
> "절입 주의" 안내가 함께 나옵니다.

## Phase 1 — 회원 · 내 보관함 · 오늘의 운세 (2026-12-19)

| 화면 | 파일 | 내용 |
| --- | --- | --- |
| 상단 탭 | `index.html` `header.top` | 사주 풀이 · 오늘의 운세 · 내 보관함 · 심층 분석지 (해시 `#saju` `#today` `#vault` `#deep`) |
| 로그인/가입 | `assets/phase1.js` | 이메일·비밀번호(Supabase Auth), 한글 오류 메시지, 6자 이상, 이메일 인증 없이 즉시 사용 |
| 내 보관함 | `assets/phase1.js` | `public.pakpok_profiles` — 본인·배우자·자녀·지인 명식 저장/목록/대표 지정/수정/삭제, 클릭 시 사주·오늘의 운세 로드 |
| 오늘의 운세 | `assets/today.js` | KST 오늘 60갑자 일진 + 일간 십성 + 일지·월지(년지·시지 포함) 삼합·반합·육합·충·형·파·해 + 용신/희신/기신 점수 |
| 보관함 저장 바 | `assets/phase1.js` | 로그인 상태에서 무료 풀이를 보면 결과 위에 「내 보관함에 저장」 표시 (이미 있으면 「보관함에 있음」) |

### Supabase
- 프로젝트 `pakpok-saju-qa` (서울, `oxdsdxtmbouenwedqoxk`), 기존 QA/운영 테이블과 분리된 `public.pakpok_profiles` 만 사용합니다.
- RLS: `auth.uid() = user_id` 로 SELECT/INSERT/UPDATE/DELETE 4개 정책. `grant usage on schema public` + `grant select,insert,update,delete on public.pakpok_profiles to authenticated` 명시.
- Auth: Email provider 사용, **Confirm email OFF**(가입 즉시 로그인), Site URL `https://pakpoksaju.vercel.app`, Redirect URLs 에 Vercel·GitHub Pages 경로 등록.
- 클라이언트는 `assets/supabase-config.js` 의 publishable 키(공개 키)만 사용합니다. **secret/service_role 키는 이 파일에 넣지 마세요.**

### 컬럼 매핑 (명식 ↔ DB)
| 화면 | DB |
| --- | --- |
| 양력/음력/음력윤달 | `calendar_type` (`solar` / `lunar` / `lunar-leap`), `is_leap_month` |
| 생년월일 | `birth_year` `birth_month` `birth_day` |
| 태어난 시 | `birth_hour` (시진 시작 시각 0·2·…·22, 모르면 NULL), `si_ji` (자~해) |
| 관계·대표 | `relationship` (`본인`/`배우자`/`자녀`/`지인`), `is_primary` |

### 라이브
- Vercel: https://pakpoksaju.vercel.app (GitHub `main` 푸시 시 자동 배포)
- GitHub Pages: https://somahwang-ux.github.io/pakpoksaju/

## 자주 고칠 곳

- **예시 먼저 보기**: `assets/app.js` 의 `EXAMPLE_INPUT` (양력 1992-05-14 · 사시) 과 `index.html` 의 `#btn-example`.
  예시 풀이는 `localStorage` 를 저장·덮어쓰지 않으며, 결과 상단에 `예시 풀이 보는 중 · 내 생년월일로 바꾸기` 배너가 뜹니다.
- **출생 정보 저장**: 성공적으로 풀이를 본 입력(이름·성별·양/음력·연월일·시)은 `localStorage` 키 `pakpok.birth.v1` 에 저장되고,
  재방문 시 입력칸 상단 `#saved-bar` (`내 출생 정보: 양력 1974.11.29 · 풀이 보기 · 다시 입력 / 지우기`)에 요약이 뜨며 입력칸이 미리 채워집니다.
- **고민별 맞춤 분석지 칩**: `index.html` `#products` 상단 `#concern` 의 6개 `.chip` — 올해 흐름(newyear) · 돈·투자(wealth) ·
  연애·궁합(compatibility) · 인생 전체(premium) · 자미두수(ziwei) · 질문 1개(qna) 주문 링크.
- **요약 복사**: 결과의 `#share-btn` (`내 사주 요약 복사하기`) — 일주·오행·팩폭 한 줄·랜딩 링크를 클립보드에 복사(실패 시 텍스트 상자 표시).
- **상품·가격·주문 링크**: `assets/app.js` 의 `ORDER` 객체와 `index.html` 의 `#products` 섹션
  - 2026-12-18 사주팩토리 상품 개편 기준 6종 — `https://app.sajufactory.com/b/pakpok`
    - 자미두수 정밀 분석지 `order?p=ziwei` (14,900원, 45쪽) — 미리보기 ③ 아래 `aside.preview-cta` 에서 주문으로 연결
    - 정밀 사주 분석지 `order?p=premium` (29,000원, 100쪽 안팎)
    - 신년운세 `order?p=newyear` (19,900원) — 베스트 3종의 '추천'
    - 즉문즉설 `order?p=qna` (9,900원, 입문) — `#products` 의 `p.cta-more.product-entry` 보조 링크
    - 재물운 `order?p=wealth` (19,000원)
    - 궁합 `order?p=compatibility` (29,000원, 두 사람) — 개별 카드 없이 '판매 중인 전체 분석지 보기' 링크로만 연결
  - 가격·구성을 바꿀 때는 이 목록, `index.html` 의 `#products` 가격, `aside.preview-cta` 가격을 함께 고치고 `?v=` 를 올립니다.
  - **상품 개수를 화면 문구에 숫자로 쓰지 않습니다.** 사주팩토리에서 판매 상품이 늘거나 줄어도 랜딩이 틀어지지 않도록 `"판매 중인 전체 분석지 보기"`, `"분석지 전체 보기"` 처럼 개수 없이 씁니다.
    (사주팩토리는 `app.sajufactory.com` 응답에 `Access-Control-Allow-Origin` 을 주지 않아 GitHub Pages 에서 런타임으로 상품 수·가격을 읽어올 수 없습니다. 상품이 바뀌면 이 파일과 `index.html` 을 직접 고칩니다.)
- **음력 데이터**: `assets/lunar.js` 의 `INFO` 배열(1900~2050). 범위를 넓히려면 기준점(`ANCHOR_DAY`)과 배열 길이를 함께 늘려야 합니다.
- **분석지 미리보기 3장을 실제 PDF 캡처로 교체**: 이미지를 `assets/`에 넣고
  `assets/app.js` 맨 위 `PREVIEW_IMAGES = { 0: 'assets/preview-1.jpg', 1: '...', 2: '...' }` 에 경로를 채우면 그 이미지가 자리에 표시됩니다.
  (권장 비율 3:4, 폭 900px 내외. 경로 뒤 `?v=` 는 이미지를 바꿀 때마다 함께 올려 주세요.)
  `index.html` 의 `.slide` 는 빈 칸으로 두고, 목업 HTML 폴백은 두지 않습니다.
- **팩폭 문구**: `assets/content.js`. `combo[일간 0~9][월지 0~11]` 의 `v`(막히는 이유) / `a`(바꿀 행동).
- **색·톤**: `assets/style.css` 상단 `:root` 변수.

## 로컬에서 보기

빌드가 없으므로 `index.html`을 브라우저로 열면 됩니다. (파일을 직접 열면 폰트 CDN만 못 받을 수 있습니다.)
로컬 서버로 보고 싶으면 `python3 -m http.server` 후 `http://localhost:8000`.

## 배포

`main` 브랜치 루트를 GitHub Pages로 게시합니다. (`.nojekyll` 불필요 — 밑줄로 시작하는 폴더 없음)
