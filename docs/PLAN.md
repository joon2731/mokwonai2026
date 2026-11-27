# 방 교대 매칭 서비스 구체화 계획 (가칭: "방바통")

## Context
자취방 계약이 남았는데 이사를 가야 하는 사람(양도인)과, 바로 들어갈 방을 찾는 사람(입주 희망자)을 연결하는 웹 서비스.
중개사가 아니라 **실거주자가 직접 글을 올리고**, 매칭 후 **집주인 합의 → 계약 → 교대 입주**까지를 서비스 안에서 단계별로 관리한다.
- 성격: 공모전/학교 과제 → 기한 안에 시연 가능한 MVP가 목표
- 스택: Next.js(App Router) + Supabase, 이후 PWA(웹앱)로 확장
- 거래 형태: **계약 승계(양도)** + **전대(재임대)** 둘 다 지원
- MVP 기능: 매물 등록/검색/지도, 1:1 채팅, 실거주자 인증, 교대 진행 단계 관리
- 작업 폴더 `/Users/junsumoon/Desktop/mokwonai2026` 는 현재 비어 있음 → 새로 시작

---

## 1. 거래 유형 정의 (화면·절차가 갈리는 부분)

| 구분 | 계약 승계 (양도) | 전대 (재임대) |
|---|---|---|
| 계약 당사자 | 집주인 ↔ 새 입주자 (기존 세입자 계약 종료) | 기존 세입자 ↔ 새 입주자 (기존 계약 유지) |
| 보증금 | 집주인이 새 입주자에게 받고 기존 세입자에게 반환 (또는 정산) | 기존 세입자가 새 입주자에게 받음 |
| 집주인 동의 | 필수 (새 계약 또는 양도 동의) | 필수 (민법 629조: 동의 없는 전대는 해지 사유) |
| 위험 | 낮음 | 보증금 반환 분쟁, 원계약 해지 시 새 입주자 퇴거 위험 |
| 서비스 처리 | 기본 추천 유형 | 등록 시 "집주인 전대 동의서" 첨부 단계 추가 + 위험 안내 문구 필수 노출 |

**법적 포지셔닝 (발표 때 꼭 언급할 것)**
- 서비스는 "실거주자 간 정보 게시·매칭 플랫폼"이며 **중개 행위·중개 수수료 없음** (공인중개사법상 무등록 중개 회피).
- 계약은 당사자와 집주인이 직접 체결. 서비스는 체크리스트·표준 문서 양식·위험 안내만 제공.
- 개인정보: 인증용 계약서 이미지는 비공개 버킷, 관리자만 열람, 승인 후 일정 기간 뒤 자동 삭제.

---

## 2. 사용자와 핵심 흐름

**역할**: 양도인(글 올리는 실거주자) / 입주 희망자 / 관리자. 한 계정이 둘 다 할 수 있음.

**양도인 흐름**
1. 가입(이메일 또는 카카오 OAuth) → 2. 매물 등록(초안) → 3. 실거주자 인증 서류 업로드 → 4. 관리자 승인 시 매물 공개 + "인증됨" 배지 → 5. 문의 채팅 응대 → 6. 상대 선택 → 교대 진행 시작

**입주 희망자 흐름**
1. 지도/목록에서 검색·필터 → 2. 찜 → 3. 채팅 문의 → 4. 교대 요청 → 5. 단계 진행 → 6. 입주 완료 후 후기

**교대 진행 상태 (handover status)**
```
requested(입주 희망자 요청)
 → accepted(양도인 수락, 매물은 'matched'로 잠금)
 → landlord_contacted(집주인에게 연락함)
 → landlord_approved(집주인 동의 — 승계: 동의/새 계약 일정, 전대: 동의서 업로드)
 → contract_signed(계약 체결 — 양측 모두 체크해야 진행)
 → move_in_scheduled(이사·보증금 정산·열쇠 인계 날짜 확정)
 → completed(입주 완료 → 매물 closed, 후기 작성 가능)
어느 단계든 → cancelled(사유 입력, 매물 다시 active)
```
단계마다 체크리스트(예: 관리비 정산, 공과금 명의 변경, 전입신고, 확정일자)를 보여주고, 양측 확인이 필요한 단계는 둘 다 체크해야 넘어가게 한다.

---

## 3. MVP 기능 명세

### 3-1. 매물
- 필드: 거래 유형(승계/전대), 주소(공개용은 동 단위까지, 상세주소는 매칭 후 공개), 위도/경도, 방 종류(원룸/투룸/오피스텔 등), 보증금, 월세, 관리비, 계약 만료일, **남은 기간(자동 계산)**, 입주 가능일, 면적, 층, 옵션(체크박스), 사진 최대 10장, 설명, 집주인 동의 여부(사전 협의됨/미협의)
- 상태: `draft → pending_verification → active → matched → closed` (+ `hidden`)
- 지도: 카카오맵 JS SDK (주소→좌표 변환도 카카오 로컬 API), 마커 클러스터링
- 검색 필터: 지역/지도 범위, 거래 유형, 보증금·월세 범위, 남은 기간(1~3/3~6/6~12개월), 입주 가능일, 인증 매물만
- 찜하기

### 3-2. 1:1 채팅
- 매물 단위로 대화방 생성 (매물 + 양도인 + 문의자 조합 unique)
- Supabase Realtime으로 실시간 수신, 읽음 표시, 이미지 전송은 2차
- 채팅방 상단에 매물 요약 카드 + "교대 요청하기" 버튼
- 신고/차단

### 3-3. 실거주자 인증
- 업로드: 임대차계약서 + (선택) 주민등록초본 또는 공과금 고지서 — 주민번호 등 마스킹 안내
- Supabase Storage **private 버킷**, 관리자 페이지에서 승인/반려(사유)
- 승인 시 `profiles.verified_at`, 매물에 "실거주 인증" 배지
- 계약서상 주소 ↔ 매물 주소 일치 여부를 관리자가 확인

### 3-4. 교대 진행 관리
- 위 상태 머신 + 단계별 체크리스트 + 단계 변경 이력(타임라인)
- 표준 양식 다운로드: 계약 양도 동의서, 전대 동의서 (PDF 템플릿)
- 상태 변경 시 상대방에게 알림 (MVP: 사이트 내 알림 + 이메일, PWA 단계에서 웹 푸시)

### 3-5. 관리자
- 인증 요청 목록/승인, 신고 처리, 매물 숨김

### (선택) AI 차별화 포인트 — 공모전 어필용
- 계약서 사진 → OCR/LLM으로 주소·보증금·월세·만료일 자동 추출 → 매물 등록 폼 자동 채움 + 인증 보조
- 매물 설명 자동 작성/다듬기
- 남은 기간·입주일·예산 기반 추천 매칭 점수
(MVP 이후 시간 남으면 1번부터)

---

## 4. 데이터 모델 (Supabase Postgres)

| 테이블 | 주요 컬럼 |
|---|---|
| `profiles` | id(=auth.users.id), nickname, phone, avatar_url, verified_at, role(user/admin), created_at |
| `listings` | id, owner_id, deal_type(transfer/sublease), status, title, description, address_public, address_detail, lat, lng, room_type, deposit, monthly_rent, maintenance_fee, lease_end_date, available_from, area_m2, floor, options(jsonb), landlord_consent(enum), created_at, updated_at |
| `listing_photos` | id, listing_id, storage_path, sort_order |
| `verifications` | id, user_id, listing_id, doc_paths(text[]), status(pending/approved/rejected), reject_reason, reviewed_by, reviewed_at |
| `favorites` | user_id, listing_id (PK 복합) |
| `conversations` | id, listing_id, owner_id, seeker_id, last_message_at — unique(listing_id, seeker_id) |
| `messages` | id, conversation_id, sender_id, body, read_at, created_at |
| `handovers` | id, listing_id, owner_id, seeker_id, status, move_in_date, cancelled_reason, created_at |
| `handover_events` | id, handover_id, actor_id, from_status, to_status, note, created_at (타임라인) |
| `handover_checklist` | id, handover_id, item_key, owner_checked, seeker_checked |
| `notifications` | id, user_id, type, payload(jsonb), read_at |
| `reports` | id, reporter_id, target_type, target_id, reason, status |
| `reviews` | id, handover_id, author_id, target_id, rating, body |

**RLS 원칙**
- `listings`: active/matched는 누구나 읽기, 그 외는 본인·관리자만. `address_detail`은 별도 view/RPC로 매칭 당사자에게만 노출
- `messages`/`conversations`: 참여자만 읽기·쓰기
- `verifications` + 인증 버킷: 본인 업로드, 읽기는 관리자만
- `handovers` 상태 변경은 클라이언트 직접 update 금지 → **Postgres 함수(RPC) `advance_handover(id, to_status)`** 에서 허용된 전이·권한만 검사 후 처리 (상태 머신을 DB 한 곳에서 보장)

---

## 5. 화면 / 라우트 (Next.js App Router)

```
/                       홈: 지도+목록, 필터
/listings/[id]          매물 상세 (사진, 조건, 남은 기간, 인증 배지, 문의하기)
/listings/new           매물 등록 (단계형 폼)
/listings/[id]/edit
/chat                   대화 목록
/chat/[conversationId]  채팅방
/handovers              내 교대 진행 목록
/handovers/[id]         진행 단계/체크리스트/타임라인
/me                     마이페이지 (내 매물, 찜, 인증 상태)
/me/verify              실거주 인증 업로드
/admin                  관리자 (인증 심사, 신고)
/login, /auth/callback
```

## 6. 프로젝트 구조

```
mokwonai2026/
├─ app/                  # 위 라우트
├─ components/           # ui(shadcn/ui), listing, chat, map, handover
├─ lib/
│  ├─ supabase/          # server/client/middleware 클라이언트
│  ├─ validators/        # zod 스키마 (폼·API 공용)
│  └─ handover.ts        # 상태/체크리스트 정의 (DB enum과 일치)
├─ supabase/
│  ├─ migrations/        # 테이블, enum, RLS, RPC
│  └─ seed.sql           # 시연용 더미 매물·계정
├─ public/manifest.webmanifest, icons/
└─ middleware.ts         # 인증 세션 갱신, /admin 보호
```
- UI: Tailwind CSS + shadcn/ui, **모바일 퍼스트** 레이아웃 (하단 탭바: 홈/찜/채팅/교대/마이)
- 폼: react-hook-form + zod
- 데이터 패칭: 서버 컴포넌트 + Server Actions 위주, 채팅·알림만 클라이언트 Realtime 구독
- 배포: Vercel + Supabase 클라우드 (무료 티어로 충분)

## 7. 웹앱(PWA) 확장을 위한 사전 설계
- 처음부터 모바일 퍼스트 + 하단 탭 내비게이션 → PWA 전환 시 UI 변경 거의 없음
- `manifest.webmanifest`, 아이콘은 MVP부터 넣어 "홈 화면에 추가" 가능하게
- 2단계: Serwist(서비스 워커)로 오프라인 셸 캐싱, Web Push로 채팅·교대 알림
- 비즈니스 로직은 DB(RLS/RPC)에 두어 나중에 네이티브 앱(React Native/Capacitor)이 붙어도 같은 API 사용

---

## 8. 개발 일정 (8주 예시, 1~2인 기준)

| 주차 | 목표 |
|---|---|
| 1 | Next.js + Supabase 세팅, 인증(이메일/카카오), DB 마이그레이션·RLS, 레이아웃/탭바 |
| 2 | 매물 등록(사진 업로드 포함)·상세·수정, 남은 기간 계산 |
| 3 | 목록·필터·카카오맵 마커/클러스터, 찜 |
| 4 | 1:1 채팅 (Realtime, 읽음 표시), 신고/차단 |
| 5 | 실거주 인증 업로드 + 관리자 심사 페이지, 배지 |
| 6 | 교대 진행 상태 머신(RPC), 체크리스트, 타임라인, 알림 |
| 7 | (선택) AI 계약서 자동 입력, 후기, PWA manifest |
| 8 | 시드 데이터, 시연 시나리오 리허설, 버그 수정, 발표 자료 |

## 9. 구현 시작 순서 (승인 후 바로 할 일)
1. `create-next-app` (TypeScript, Tailwind, App Router) + shadcn/ui 초기화
2. Supabase 프로젝트 연결, `supabase/migrations`에 enum·테이블·RLS·`advance_handover` RPC 작성
3. 인증 + 미들웨어 + 하단 탭 레이아웃
4. 이후 8장 일정 순서대로 기능 구현

## 10. 검증 방법
- `supabase start`(로컬) + `npm run dev`로 실행, 브라우저에서 시연 시나리오 수행:
  1. 계정 A가 매물 등록 → 인증 서류 업로드 → 관리자 계정이 승인 → 목록/지도에 "인증" 배지로 노출
  2. 계정 B가 필터로 검색 → 채팅 문의 → 실시간 수신 확인 (두 브라우저 창)
  3. B가 교대 요청 → A 수락 → 집주인 동의 → 계약 → 입주 일정 → 완료까지 진행, 매물 상태가 matched → closed로 바뀌는지 확인
  4. 잘못된 전이(예: requested에서 바로 completed)·제3자 접근이 RPC/RLS에서 거부되는지 확인
- RLS 테스트: 다른 계정으로 타인 채팅·인증 서류 조회 시 빈 결과/거부 확인
- 모바일 뷰(375px)에서 전 화면 확인, Lighthouse PWA 항목 점검
