# 방바통 (가칭)

계약 종료 전에 방을 넘겨야 하는 실거주자와, 바로 입주할 방을 찾는 사람을 연결하는 매칭 웹 서비스입니다.
실거주자가 직접 글을 올리고, 매칭 후 **집주인 합의 → 계약 → 교대 입주**까지를 단계별로 관리합니다.

- 거래 유형: 계약 승계(양도), 전대(재임대)
- 기술 스택: Next.js 15 (App Router) + Supabase + Tailwind CSS 4, 추후 PWA(웹앱) 확장
- 상세 기획: [docs/PLAN.md](docs/PLAN.md)

## 지금 들어 있는 기능 (MVP)

| 기능 | 화면 |
|---|---|
| 이메일 회원가입/로그인 | `/login` |
| 매물 지도 + 목록 + 필터 (거래 유형, 보증금·월세, 남은 기간, 입주일, 인증 매물만) | `/` |
| 매물 등록/수정 (지도 클릭으로 위치, 사진 10장, 남은 기간 자동 계산, 전대 위험 안내) | `/listings/new`, `/listings/[id]/edit` |
| 매물 상세 (찜, 채팅 문의, 상세주소는 교대 수락 후에만 공개) | `/listings/[id]` |
| 1:1 실시간 채팅 (읽음 표시, 안 읽은 개수) | `/chat`, `/chat/[id]` |
| 실거주 인증 서류 업로드 (비공개 저장소) | `/me/verify` |
| 교대 진행 단계 + 양쪽 확인 체크리스트 + 타임라인 + 취소 | `/handovers`, `/handovers/[id]` |
| 관리자: 인증 승인/반려, 매물 숨김 | `/admin` |
| 찜 목록, 마이페이지 | `/favorites`, `/me` |

보안 규칙(누가 무엇을 볼 수 있는지)과 교대 상태 변경 규칙은 모두 DB(Supabase RLS + Postgres 함수)에 들어 있어서,
화면을 우회해도 허용되지 않은 단계 이동이나 남의 채팅 열람은 거부됩니다.

## 처음 실행하기

### 1. Supabase 프로젝트 만들기
1. https://supabase.com 에 가입하고 **New project** 를 만듭니다. (지역: Northeast Asia (Seoul) 추천)
2. 왼쪽 메뉴 **SQL Editor** → New query 에 `supabase/migrations/20261128000000_init.sql` 파일 내용을 전부 붙여넣고 **Run**.
3. (시연용 추천) **Authentication → Sign In / Providers → Email** 에서 **Confirm email** 을 끄면 가입 즉시 로그인됩니다.

### 2. 키 넣기
`.env.example` 을 복사해 `.env.local` 을 만들고, Supabase 대시보드 **Project Settings → API** 의
`Project URL` 과 `anon public` 키를 넣습니다. (`.env.local` 은 GitHub 에 올라가지 않습니다.)

### 3. 실행
```bash
npm install
npm run dev
```
브라우저에서 http://localhost:3000 을 엽니다.

### 4. 관리자 계정 지정
사이트에서 가입한 뒤, Supabase **SQL Editor** 에서 실행:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = '관리자로_쓸_이메일');
```

## 시연 시나리오
1. 계정 A: 방 내놓기 → 실거주 인증 서류 업로드
2. 관리자: `/admin` 에서 승인 → 홈 지도/목록에 "실거주 인증" 배지로 노출
3. 계정 B(다른 브라우저/시크릿 창): 필터로 검색 → 채팅 문의 → 실시간 대화
4. B: 채팅방에서 "교대 요청하기" → A: 수락 → 체크리스트를 양쪽이 확인하며 단계 진행 → 입주 완료
5. 매물 상태가 공개 중 → 교대 진행 중 → 거래 완료 로 바뀌는지 확인

## 계획서와 다른 점 / 다음 할 일
- **지도**: 카카오맵 대신 키가 필요 없는 OpenStreetMap(Leaflet)을 사용. 카카오맵으로 바꾸려면 `components/map/LeafletMap.tsx` 만 교체하면 됩니다.
- **주소 → 좌표 변환**: 지금은 지도를 클릭해 위치를 찍는 방식. 카카오 로컬 API 연동은 다음 단계.
- 아직 없는 것: 카카오 로그인, 알림(사이트 내·이메일), 신고/차단, 후기, 동의서 PDF 양식, 인증 서류 자동 삭제, 지도 마커 클러스터링, AI 계약서 자동 입력, 서비스 워커(PWA 오프라인/푸시)

## 폴더 구조
```
app/                 화면(라우트)과 Server Actions
components/          공용 컴포넌트 (지도, 매물 카드, 매물 폼, 탭바)
lib/supabase/        Supabase 클라이언트 (서버/브라우저/미들웨어)
lib/handover.ts      교대 단계·체크리스트 정의 (DB 함수와 일치)
lib/validators/      zod 입력 검증
supabase/migrations/ DB 테이블·보안 규칙(RLS)·함수(RPC)·저장소 설정
public/              PWA manifest, 아이콘
```
