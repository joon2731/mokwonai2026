# 방바통 (가칭)

계약 종료 전에 방을 넘겨야 하는 실거주자와, 바로 입주할 방을 찾는 사람을 연결하는 매칭 웹 서비스입니다.
실거주자가 직접 글을 올리고, 매칭 후 **집주인 합의 → 계약 → 교대 입주**까지를 단계별로 관리합니다.

- 거래 유형: 계약 승계(양도), 전대(재임대)
- 기술 스택: Next.js 15 (App Router) + Supabase + Tailwind CSS 4 + zod, 지도는 Leaflet(OpenStreetMap), 추후 PWA(웹앱) 확장
- 상세 기획·구현 현황: [docs/PLAN.md](docs/PLAN.md)
- 배포·시연 리허설: [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md)
- Vercel 배포·발표용 QR 코드: [docs/DEPLOY_AND_QR.md](docs/DEPLOY_AND_QR.md) (`npm run qr -- <배포주소>`)

## 지금 들어 있는 기능 (MVP)

| 기능 | 화면 |
|---|---|
| 이메일 회원가입/로그인 | `/login` |
| 매물 지도 + 목록 + 필터 (거래 유형, 보증금·월세, 남은 기간, 입주일, 인증 매물만) | `/` |
| 🎓 **학교 주변 필터**: 대전권 대학 6곳 선택 → 지도 이동·학교 핀·반경 원(500m/1km/2km/전체), 가까운 순 정렬, 카드에 "목원대에서 약 210m (도보 5분)" 배지 | `/` |
| 매물 등록/수정: **승계 vs 전대 자가진단**, 지도 클릭으로 위치, 사진 10장, 남은 기간 자동 계산, 전대 위험·보증금 안내, **입주 가능일 < 계약 만료일 검증**, 잔여 기간 30일 미만 경고 | `/listings/new`, `/listings/[id]/edit` |
| 매물 상세: 찜, 채팅 문의, 상세주소는 교대 수락 후에만 공개, 교대 중이면 잠금 배너 | `/listings/[id]` |
| 1:1 실시간 채팅 (읽음 표시, 안 읽은 개수, **빠른 질문 칩**). 다른 사람과 교대 중인 매물이면 요청 버튼 잠금, 교대 취소 시 새로고침 없이 해제 | `/chat`, `/chat/[id]` |
| 실거주 인증: 서류 사진의 **민감정보를 브라우저에서 드래그로 가린 뒤** 비공개 저장소에 업로드 | `/me/verify` |
| 교대 진행: 7단계 + 수락 시 거래 유형별 체크리스트 자동 생성(양측 확인 필수) + **집주인 동의 증빙 사진(당사자만 열람)** + **월세·관리비 일할 계산기** + 타임라인 + 취소 | `/handovers`, `/handovers/[id]` |
| 관리자: 인증 승인/반려, 매물 숨김 | `/admin` |
| 찜 목록, 마이페이지 | `/favorites`, `/me` |
| 🎬 **시연용 데모 툴바** (데모 모드일 때만): 데모 계정 원클릭 전환, 보고 있는 매물 즉시 관리자 승인 | 모든 화면 오른쪽 아래 |
| 🛡 **실거주자 보호 정책**: 계정당 활성 매물(심사 중·공개 중·교대 중) **최대 2개** — 중개업자 유입 차단. 마이페이지에 슬롯 현황 표시 | `/me`, `/listings/new` |
| ✔ **실거주 인증 배지는 매물 단위**: 그 매물에 승인된 인증 기록이 있을 때만 배지 표시 (프로필 인증으로 다른 매물에 배지가 붙지 않음) | 매물 카드·상세 |

보안 규칙(누가 무엇을 볼 수 있는지)과 교대 상태 변경 규칙은 모두 DB(Supabase RLS + Postgres 함수)에 들어 있어서,
화면을 우회해도 허용되지 않은 단계 이동, 체크리스트를 건너뛴 진행, 남의 채팅·상세주소 열람은 거부됩니다.

## 처음 실행하기

### 1. Supabase 프로젝트 만들기
1. https://supabase.com 에 가입하고 **New project** 를 만듭니다. (지역: Northeast Asia (Seoul) 추천)
2. 왼쪽 메뉴 **SQL Editor** → New query 에서 아래 파일을 **순서대로** 하나씩 붙여넣고 **Run** 합니다.

   | 순서 | 파일 | 내용 |
   |---|---|---|
   | 1 | `supabase/migrations/20261128000000_init.sql` | 테이블, 보안 규칙(RLS), 함수(RPC), 저장소 |
   | 2 | `supabase/migrations/20261128120000_enhancement.sql` | 상세주소 RPC, 거래 유형별 체크리스트, 관리자 즉시 승인, 매물 실시간 반영 |
   | 3 | `supabase/migrations/20261128150000_trust_policy.sql` | 계정당 활성 매물 2개 제한, 실거주 인증 배지를 매물 단위로 귀속 |
   | 4 | `supabase/migrations/20261128180000_campus_filter_and_ux.sql` | 집주인 동의 증빙(컬럼·비공개 버킷·RPC), 입주일 < 만료일 CHECK 제약 |
   | 5 | `supabase/seed.sql` | (시연용) 데모 계정 13개 + 매물 18개(사진 포함) + 채팅·교대 기록 |

   실행 중 "Potential issue detected" 경고가 뜨면 **Run query** 를 누르면 됩니다. (`drop trigger if exists`, 데모 데이터 초기화 구문 때문에 뜨는 경고예요)

   > 로컬 Supabase CLI 를 쓴다면 `supabase db reset` 한 번으로 마이그레이션 4개와 `seed.sql` 이 순서대로 적용됩니다.
3. (시연용 추천) **Authentication → Sign In / Providers → Email** 에서 **Confirm email** 을 끄면 가입 즉시 로그인됩니다.

### 2. 환경변수 넣기
`.env.example` 을 복사해 `.env.local` 을 만들고 값을 채웁니다. (`.env.local` 은 GitHub 에 올라가지 않습니다.)

| 변수 | 값 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase **Project Settings → API Keys** 의 Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 같은 화면의 `anon public` 키 (`service_role` 키는 절대 넣지 마세요) |
| `NEXT_PUBLIC_DEMO_MODE` | 시연할 때만 `true`. 실서비스는 `false` |
| `DEMO_ACCOUNT_PASSWORD` | 데모 계정 비밀번호 (`supabase/seed.sql` 맨 위 참고). 서버에서만 쓰입니다 |

### 3. 실행
```bash
npm install
npm run dev
```
브라우저에서 http://localhost:3000 을 엽니다. 환경변수를 바꾼 뒤에는 서버를 껐다 켜야 반영됩니다.

### 4. 관리자 계정 지정 (직접 가입한 계정을 관리자로 쓸 때)
Supabase **SQL Editor** 에서 실행:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = '관리자로_쓸_이메일');
```
시드 데이터를 넣었다면 `admin@demo.test` 가 이미 관리자입니다.

## 데모 계정 (시드 데이터)
비밀번호는 모두 같고 `supabase/seed.sql` 맨 위에 적혀 있습니다. **실서비스 공개 전에 반드시 삭제하세요.**
시연 연습 후 처음 상태로 되돌리려면 `seed.sql` 을 다시 실행하면 됩니다 (데모 계정 데이터만 지우고 새로 만듭니다).

| 이메일 | 역할 | 시연 포인트 |
|---|---|---|
| `owner@demo.test` | 양도인 A (도안동 자취러) | 매물 1개 → **슬롯 1 / 2**, 같은 방에 교대 요청 2건 대기(하나 수락 시 다른 쪽 자동 취소·잠금 배너) |
| `seeker@demo.test` | 입주 희망자 B | 채팅 2개(안 읽은 메시지), owner 매물에 교대 요청, 찜 3개 |
| `admin@demo.test` | 관리자 | 인증 심사 대기 1건 |
| `owner2@demo.test` ~ `owner7@demo.test` | 양도인 (관저동·정림동·봉명동·도안동·갈마동·탄방동) | 각자 매물 2개 = **슬롯 가득** → 등록 화면이 막히는 것 시연 |
| `hana@demo.test` | 양도인 | 활성 2개 + 거래 완료 1개(완료는 슬롯에 안 셈) |
| `jiwoo@demo.test` | 양도인 | 인증된 매물 1개 + 심사 대기 1개 → **배지가 매물 단위**인 것 시연 |
| `minsu@demo.test` | 입주 희망자 | 완료된 교대(전체 타임라인), 교대 요청 2건 |
| `taeyang@demo.test` | 입주 희망자 | 진행 중 교대(집주인 연락 단계) |

- 매물 사진은 [Unsplash](https://unsplash.com/license) 무료 이미지 URL 이라 **인터넷 연결**이 필요합니다.
- 계약 만료일은 시드 실행일(한국 시간) 기준 "N개월 + 7일"이라, 일주일 안에는 제목의 "N개월"과 화면의 "N개월 남음"이 일치합니다. **시연 당일에 `seed.sql` 을 다시 실행**하는 것을 추천합니다.

## 시연 시나리오
`NEXT_PUBLIC_DEMO_MODE=true` 로 켜면 오른쪽 아래 🎬 툴바로 계정을 바로 바꿔 가며 보여줄 수 있습니다.

1. **입주 희망자 B**: 홈에서 🎓 목원대학교 선택 → 반경 500m·1km·2km 바꿔 보며 지도 원과 "도보 N분" 배지 확인 → 매물 상세 → 찜 → 채팅(빠른 질문 칩으로 질문 채우기)
2. **양도인 A**: 마이페이지에서 **활성 매물 슬롯 1 / 2** 확인 → 방 내놓기(자가진단 "아니오" → 전대 경고) → 실거주 인증(사진에서 민감정보 가리기) → 이제 슬롯 2 / 2
3. **관리자**: `/admin` 에서 승인 (또는 매물 화면에서 툴바의 "즉시 관리자 승인") → 그 매물에만 "실거주 인증" 배지
4. (선택) `owner2@demo.test` 로 로그인해 방 내놓기 → **"계정당 최대 2개" 안내로 막히는 것** 보여주기 (중개업자 유입 차단)
5. **양도인 A**: 교대 탭에서 도안동 오피스텔 요청 2건 중 하나 수락 → 다른 요청 자동 취소 → 거래 유형별 체크리스트 생성 → 체크 전 다음 단계 시도 시 거부
6. **입주 희망자 B**: 잠긴 매물의 채팅방에 🔒 배너 → (A가 취소하면) 새로고침 없이 요청 버튼 다시 활성화
7. 교대 상세의 **일할 계산기**로 입주일 기준 월세·관리비 정산 보여주기
8. **minsu** 계정으로 완료된 교대의 전체 타임라인 보여주기

## 계획서와 다른 점
- **지도**: 카카오맵 대신 키가 필요 없는 OpenStreetMap(Leaflet). 위치는 지도를 클릭해서 지정. 학교 선택 시 이동은 `flyTo`, 반경 원은 `L.circle`(카카오의 `panTo`·`kakao.maps.Circle`에 해당). 카카오맵으로 바꾸려면 `components/map/LeafletMap.tsx` 만 교체하면 됩니다.
- **UI/폼**: shadcn/ui·react-hook-form 대신 Tailwind 공용 클래스(`app/globals.css`) + zod + Server Actions.
- **상세주소**: `listings` 의 컬럼이 아니라 별도 테이블 `listing_private` + 전용 RPC 로 보호.
- **전대 동의서**: 매물 등록 시 첨부가 아니라 교대 진행 중 체크리스트로 확인.
- **추가 기능**: 자가진단, 마스킹 캔버스, 일할 계산기, 데모 툴바, 계정당 활성 매물 2개 제한, 매물 단위 인증 배지.
- **아직 없는 것**: 카카오 로그인, 알림(사이트 내·이메일·웹 푸시), 신고/차단, 후기, 동의서 PDF 양식, 인증 서류 자동 삭제, 지도 마커 클러스터링, 지역 필터, AI 계약서 자동 입력, 서비스 워커, Vercel 배포

자세한 구현 현황은 [docs/PLAN.md](docs/PLAN.md) 에 ✅/🔄/⏳ 로 표시해 두었습니다.

## 폴더 구조
```
app/                  화면(라우트)과 Server Actions
app/demo/             데모 툴바용 서버 액션 (데모 모드에서만 동작)
components/           공용 컴포넌트 (매물 폼·카드, 자가진단, 일할 계산기, 탭바)
components/map/       Leaflet 지도
components/verify/    인증 서류 마스킹 캔버스·제출 폼
components/demo/      데모 툴바
lib/supabase/         Supabase 클라이언트 (서버/브라우저/미들웨어)
lib/handover.ts       교대 단계·체크리스트 문구 (DB 함수와 일치)
lib/validators/       zod 입력 검증
supabase/migrations/  DB 테이블·보안 규칙(RLS)·함수(RPC)·저장소 설정
supabase/seed.sql     시연용 데이터 (다시 실행하면 데모 데이터 초기화)
public/               PWA manifest, 아이콘
```
