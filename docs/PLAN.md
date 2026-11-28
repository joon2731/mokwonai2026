# 방 교대 매칭 서비스 구체화 계획 (가칭: "방바통")

> **구현 현황 (2026-11-28 기준, `feat/mvp` 브랜치)**
> 이 문서는 처음 기획서를 실제 구현에 맞게 고친 것이다. 각 항목의 표시는 다음과 같다.
> ✅ 구현됨 · 🔄 계획과 다르게 구현됨(이유 함께 적음) · ⏳ 아직 안 함(다음 단계)

## Context
자취방 계약이 남았는데 이사를 가야 하는 사람(양도인)과, 바로 들어갈 방을 찾는 사람(입주 희망자)을 연결하는 웹 서비스.
중개사가 아니라 **실거주자가 직접 글을 올리고**, 매칭 후 **집주인 합의 → 계약 → 교대 입주**까지를 서비스 안에서 단계별로 관리한다.
- 성격: 공모전/학교 과제 → 기한 안에 시연 가능한 MVP가 목표
- 스택: Next.js 15(App Router) + Supabase(클라우드) + Tailwind CSS 4, 이후 PWA(웹앱)로 확장
- 거래 형태: **계약 승계(양도)** + **전대(재임대)** 둘 다 지원
- MVP 기능: 매물 등록/검색/지도, 1:1 채팅, 실거주자 인증, 교대 진행 단계 관리 — ✅ 모두 구현
- 실행 방법·데모 계정: [README.md](../README.md)

---

## 1. 거래 유형 정의 (화면·절차가 갈리는 부분)

| 구분 | 계약 승계 (양도) | 전대 (재임대) |
|---|---|---|
| 계약 당사자 | 집주인 ↔ 새 입주자 (기존 세입자 계약 종료) | 기존 세입자 ↔ 새 입주자 (기존 계약 유지) |
| 보증금 | 집주인이 새 입주자에게 받고 기존 세입자에게 반환 (또는 정산) | 기존 세입자가 새 입주자에게 받음 |
| 집주인 동의 | 필수 (새 계약 또는 양도 동의) | 필수 (민법 629조: 동의 없는 전대는 해지 사유) |
| 위험 | 낮음 | 보증금 반환 분쟁, 원계약 해지 시 새 입주자 퇴거 위험 |
| 서비스 처리 | 기본 추천 유형 | 위험 안내 문구 필수 노출 + 교대 진행 중 "집주인 전대 동의서 서면 확보" 체크리스트 |

- ✅ 매물 등록 첫 단계에 **승계 vs 전대 자가진단**(O/X 한 문항): "예" → 계약 승계(추천), "아니오" → 전대 + 민법 629조·보증금 반환 유의사항 경고
- 🔄 전대 동의서는 매물 **등록 시 첨부가 아니라**, 교대 진행 중 '집주인 연락' 단계의 체크리스트로 확인한다. (등록 시점엔 아직 새 입주자가 정해지지 않아 동의서를 받기 어렵기 때문)

**법적 포지셔닝 (발표 때 꼭 언급할 것)**
- 서비스는 "실거주자 간 정보 게시·매칭 플랫폼"이며 **중개 행위·중개 수수료 없음** (공인중개사법상 무등록 중개 회피).
- ✅ **중개업자 유입 차단**: 계정당 활성 매물(인증 심사 중·공개 중·교대 중) **최대 2개** (지금 사는 방 + 이사 갈 방). DB 트리거로 강제하므로 화면을 우회해도 막힘. 거래 완료(closed)된 매물은 세지 않음.
- ✅ **실거주 인증은 매물 단위**: 배지는 그 매물에 대해 승인된 인증 기록이 있을 때만 붙는다. 한 번 인증받은 사람이 다른 동네 매물을 올려도 배지가 자동으로 붙지 않는다.
- 계약은 당사자와 집주인이 직접 체결. 서비스는 체크리스트·정산 계산기·위험 안내만 제공. (표준 문서 양식 ⏳)
- 개인정보: 인증용 계약서는 **브라우저에서 민감정보를 가린 뒤** 비공개 버킷에 업로드 ✅, 관리자만 열람 ✅, 승인 후 일정 기간 뒤 자동 삭제 ⏳.

---

## 2. 사용자와 핵심 흐름

**역할**: 양도인(글 올리는 실거주자) / 입주 희망자 / 관리자. 한 계정이 둘 다 할 수 있음.

**양도인 흐름**
1. 가입(이메일 ✅ / 카카오 OAuth ⏳) → 2. 매물 등록(초안) → 3. 실거주자 인증 서류 업로드 → 4. 관리자 승인 시 매물 공개 + "인증됨" 배지 → 5. 문의 채팅 응대 → 6. 교대 요청 수락 → 교대 진행 시작

**입주 희망자 흐름**
1. 지도/목록에서 검색·필터 → 2. 찜 → 3. 채팅 문의 → 4. 교대 요청 → 5. 단계 진행 → 6. 입주 완료 (후기 ⏳)

**교대 진행 상태 (handover status)** ✅
```
requested(입주 희망자 요청)
 → accepted(양도인 수락, 매물은 'matched'로 잠금, 같은 매물의 다른 대기 요청은 자동 취소)
 → landlord_contacted(집주인에게 연락함)
 → landlord_approved(집주인 동의)
 → contract_signed(계약 체결 — 양측 누구나 진행)
 → move_in_scheduled(입주 날짜 입력 필수)
 → completed(입주자가 완료 처리 → 매물 closed)
어느 단계든 → cancelled(사유 필수. 수락 이후 취소면 매물 다시 active)
```
- 단계별로 진행할 수 있는 사람: 수락·집주인 연락·집주인 동의 = 양도인 / 계약 체결·입주 일정 = 양측 / 입주 완료 = 입주자
- 매물이 다른 사람과의 교대로 잠기면(`matched`), 다른 문의자의 채팅방·매물 상세에 **"현재 다른 입주 희망자와 교대가 진행 중입니다"** 배너가 뜨고 요청 버튼이 비활성화된다. 교대가 취소되어 `active`로 돌아오면 Realtime으로 **새로고침 없이** 다시 요청 가능해진다. ✅

**체크리스트** ✅ — 교대 **수락 시점**에 거래 유형별로 자동 생성. 각 항목은 특정 단계에 묶여 있고, 그 단계의 항목을 **양측 모두** 체크해야 다음 단계로 넘어간다 (DB 함수에서 검사).

| 넘어가기 전 단계 | 공통 | 계약 승계 | 전대 |
|---|---|---|---|
| accepted | 시설물 파손 여부 확인 | | |
| landlord_contacted | | 집주인 계약 승계 동의 확인 | 집주인 전대 동의서 서면 확보 |
| landlord_approved | | 신규 임대차계약서 작성 | 전대차 계약서 작성 |
| contract_signed | 관리비 및 공과금 정산 | | |
| move_in_scheduled | 열쇠/비밀번호 인계, 전입신고 및 확정일자 | | |

---

## 3. MVP 기능 명세

### 3-1. 매물
- ✅ 필드: 거래 유형(승계/전대), 공개 주소(동 단위), 상세주소(별도 테이블, 교대 수락 후 공개), 위도/경도, 방 종류, 보증금, 월세, 관리비, 계약 만료일, **남은 기간(자동 계산)**, 입주 가능일, 면적, 층, 옵션(체크박스), 사진 최대 10장, 설명, 집주인 사전 협의 여부
- ✅ 상태: `draft → pending_verification → active → matched → closed` (+ `hidden`)
- 🔄 지도: 카카오맵 대신 **Leaflet + OpenStreetMap** (API 키 없이 바로 시연 가능). 위치는 주소 검색 대신 **지도를 클릭해서 지정**. 카카오맵으로 바꾸려면 `components/map/LeafletMap.tsx`만 교체. 마커 클러스터링 ⏳
- ✅ 검색 필터: 거래 유형, 보증금·월세 최대, 남은 기간(1~3/3~6/6~12개월/1년 이상), 입주 가능일, 인증 매물만. 학교 선택과 함께 지도 위 **하나의 필터 패널**(`components/HomeFilterPanel.tsx`)에 모여 있고, [필터] 버튼에 적용 중인 조건 개수 배지 — 지도 범위 필터 ⏳
- ✅ **학교 주변 필터** (대학생 타겟): `lib/universities.ts`의 대전권 대학 6곳(목원대·충남대·배재대·한밭대·KAIST·우송대) 중 선택 → 반경 500m/1km/2km/전체. 지도는 학교로 부드럽게 이동(`flyTo`), 🎓 학교 핀과 반투명 반경 원(`L.circle`) 표시, 목록은 반경 안 매물만 가까운 순. 카드에 "목원대에서 약 210m (도보 5분)" 배지 (`lib/geo.ts`: Haversine 직선거리 × 1.3 보정, 도보 시속 4km). 선택값은 URL(`?uni=&radius=`)에 저장
- ✅ 등록 일정 검증: 입주 가능일은 계약 만료일보다 **이전**이어야 함(zod + 폼 실시간 표시 + DB CHECK 제약), 잔여 기간 30일 미만이면 경고 배너
- ✅ 찜하기 (`/favorites`)

### 3-2. 1:1 채팅
- ✅ 매물 단위로 대화방 생성 (unique(listing_id, seeker_id)), `start_conversation` RPC로만 생성
- ✅ Supabase Realtime 실시간 수신, 읽음 표시, 대화 목록의 안 읽은 개수 — 이미지 전송 ⏳
- ✅ 채팅방 상단에 매물 요약 카드 + "교대 요청하기" 버튼 (매물 잠금 시 비활성화 + 안내 배너)
- ✅ 입력창 위 **빠른 질문 칩** 4종(사전 협의 여부, 관리비 포함 항목, 방 보기 일정, 조건 조율) — 누르면 입력창에 채워져 고쳐서 보낼 수 있음
- ⏳ 신고/차단

### 3-3. 실거주자 인증
- ✅ 업로드: 임대차계약서(필수) + 주민등록초본 또는 공과금 고지서(선택)
- ✅ **개인정보 마스킹 캔버스**: 이미지를 고르면 브라우저 `<canvas>`에서 드래그로 검은 사각형을 덧그려 가림(되돌리기/초기화). 가린 결과물(`canvas.toBlob`)만 업로드되고 원본은 브라우저 밖으로 나가지 않음. PDF는 화면에서 가릴 수 없어 안내만 표시
- ✅ Supabase Storage **private 버킷**(`verification-docs`), 관리자 페이지에서 10분짜리 서명 URL로 열람 후 승인/반려(사유 필수)
- ✅ 승인 시 그 매물에 '승인된 인증 기록'이 생기고, DB 트리거가 매물 `verified = true`로 맞춤 → 그 매물에만 "실거주 인증" 배지 (🔄 프로필 `verified_at`은 기록용으로만 남고 배지 판단에 쓰지 않음)
- ✅ 계약서상 주소 ↔ 매물 주소 일치 여부는 관리자가 확인 (화면에 안내)

### 3-4. 교대 진행 관리
- ✅ 위 상태 머신 + 거래 유형별 체크리스트 + 단계 변경 이력(타임라인)
- ✅ **월세·관리비 일할 계산기**: 입주일 기준으로 그 달 총 일수를 나눠 양도인/입주자 부담액 계산, 거래 유형별 보증금 안내
- ✅ **집주인 동의 증빙**: 집주인 연락 ~ 계약 체결 단계에서 동의 문자/카톡 캡처·전대 동의서 사진을 비공개 버킷(`handover-proofs/{교대 id}/`)에 올리고 `handovers.landlord_proof_path`에 연결. 양도인·입주 희망자만 썸네일·확대 보기 (10분 서명 URL), 올린 기록은 타임라인에 남음
- ⏳ 표준 양식 다운로드: 계약 양도 동의서, 전대 동의서 (PDF 템플릿)
- ⏳ 상태 변경 알림 (사이트 내 알림 + 이메일, PWA 단계에서 웹 푸시)

### 3-5. 관리자
- ✅ 인증 요청 목록/승인/반려, 매물 숨김/복구
- ⏳ 신고 처리

### 3-6. 공모전 시연 지원 ✅ (계획에 없던 추가 기능)
- `NEXT_PUBLIC_DEMO_MODE=true`일 때만 화면 오른쪽 아래에 **🎬 데모 툴바** 표시 (꺼져 있으면 렌더링 자체를 안 함)
  - 데모 계정(양도인 A / 입주 희망자 B / 관리자) 원클릭 전환, 현재 로그인 계정 표시
  - 보고 있는 매물을 **즉시 관리자 승인**(서버 안에서만 쓰는 데모 관리자 세션으로 `admin_force_approve_listing` 호출)
- 시드 데이터 `supabase/seed.sql` 하나로 통합: 데모 계정 13개(양도인 10·입주 희망자 3 + 관리자), 매물 18개(계정당 활성 2개 이하), 매물별 Unsplash 샘플 사진 2장, 채팅·교대(요청 대기/진행 중/완료)·인증 대기. 다시 실행하면 데모 데이터만 지우고 처음 상태로 초기화. 날짜는 한국 시간 기준이라 제목의 "N개월"과 화면의 남은 기간이 일치

### (선택) AI 차별화 포인트 — 공모전 어필용 ⏳
- 계약서 사진 → OCR/LLM으로 주소·보증금·월세·만료일 자동 추출 → 매물 등록 폼 자동 채움 + 인증 보조
- 매물 설명 자동 작성/다듬기
- 남은 기간·입주일·예산 기반 추천 매칭 점수
(MVP 이후 시간 남으면 1번부터)

---

## 4. 데이터 모델 (Supabase Postgres) ✅

| 테이블 | 주요 컬럼 |
|---|---|
| `profiles` | id(=auth.users.id), nickname, avatar_url, verified_at, role(user/admin), created_at — 🔄 phone 은 개인정보 최소화를 위해 제외 |
| `listings` | id, owner_id, deal_type(transfer/sublease), status, **verified**, title, description, address_public, lat, lng, room_type, deposit, monthly_rent, maintenance_fee, lease_end_date, available_from, area_m2, floor, options(jsonb), landlord_consent(agreed/not_yet), created_at, updated_at |
| `listing_private` | listing_id(PK/FK), address_detail — 🔄 상세주소를 `listings`에서 분리 (아래 RLS 참고) |
| `listing_photos` | id, listing_id, storage_path(저장소 경로, 또는 시드용 외부 이미지 URL), sort_order |
| `verifications` | id, user_id, listing_id, doc_paths(text[]), status(pending/approved/rejected), reject_reason, reviewed_by, reviewed_at, created_at |
| `favorites` | user_id, listing_id (PK 복합), created_at |
| `conversations` | id, listing_id, owner_id, seeker_id, last_message_at, created_at — unique(listing_id, seeker_id) |
| `messages` | id, conversation_id, sender_id, body, read_at, created_at |
| `handovers` | id, listing_id, owner_id, seeker_id, status, move_in_date, cancelled_reason, landlord_proof_path, landlord_proof_uploaded_at, landlord_proof_uploaded_by, created_at, updated_at — 한 사람당 매물별 진행 중 교대 1개 (부분 unique index) |
| `handover_events` | id, handover_id, actor_id, from_status, to_status, note, created_at (타임라인) |
| `handover_checklist` | id, handover_id, **stage**, item_key, owner_checked, seeker_checked — unique(handover_id, item_key) |
| `notifications` | ⏳ |
| `reports` | ⏳ |
| `reviews` | ⏳ |

**RLS·권한 원칙** ✅
- `listings`: active/matched는 누구나 읽기, 그 외는 본인·관리자·해당 매물의 대화/교대 상대방만. `status`·`verified` 컬럼은 클라이언트가 직접 수정할 수 없음(컬럼 단위 권한) → RPC로만 변경
- 상세주소: 행 전체가 공개되는 `listings`에 두지 않고 `listing_private`로 분리 → 네트워크 응답에도 노출되지 않음. RLS와 전용 RPC `get_listing_detail_address`로 ① 작성자 ② 관리자 ③ 교대가 `accepted` 이상인 입주 희망자에게만 반환. 화면은 RPC로만 조회
- `messages`/`conversations`: 참여자만 읽기·쓰기, 읽음 처리는 `read_at` 컬럼만 수정 가능
- `verifications` + 인증 버킷: 본인 폴더에만 업로드, 읽기는 본인·관리자만
- `profiles`: 본인은 nickname·avatar_url만 수정 가능 (role·verified_at 수정 불가)

**RPC (상태 변경은 모두 DB 함수에서 검사)** ✅

| 함수 | 역할 |
|---|---|
| `start_conversation(listing)` | 매물 문의 대화방 생성/재사용 |
| `submit_verification(listing, paths)` | 인증 서류 제출 → 매물 '인증 심사 중' |
| `review_verification(id, approve, reason)` | 관리자 승인/반려 |
| `admin_set_listing_hidden(listing, hidden)` | 관리자 매물 숨김/복구 |
| `admin_force_approve_listing(listing)` | 관리자 즉시 승인 (데모 툴바용, 관리자만 실행 가능) |
| `request_handover(listing)` | 교대 요청 (잠긴 매물·본인 매물·중복 요청 거부) |
| `advance_handover(id, to, note, move_in_date)` | 허용된 전이·진행 권한·현재 단계 체크리스트 양측 확인을 검사 후 처리. 매물 행을 잠가 동시 수락 방지. 수락 시 거래 유형별 체크리스트 생성 |
| `toggle_checklist(item, checked)` | 본인 쪽 칸만, 현재 단계 항목만 체크 |
| `get_listing_detail_address(listing)` | 상세주소 조회 (권한 없으면 null) |
| `set_landlord_proof(id, path)` | 집주인 동의 증빙 경로 저장 (당사자만, 집주인 연락~계약 체결 단계, 그 교대 폴더 경로만) |

**트리거** ✅

| 트리거 | 역할 |
|---|---|
| `check_max_active_listings` (listings) | 매물 등록·활성 상태 전환 시, 같은 계정의 활성 매물이 이미 2개면 "실거주자 보호 정책에 따라 계정당 최대 2개의 활성 매물만 등록할 수 있습니다." 예외 |
| `sync_listing_verified` (verifications) | 인증 기록이 바뀔 때마다 그 매물의 `verified`를 '승인된 기록이 있는지'로 다시 계산 |
| `on_auth_user_created`, `on_message_inserted` | 가입 시 프로필 생성, 메시지 시 대화방 정렬 시각 갱신 |

---

## 5. 화면 / 라우트 (Next.js App Router) ✅

```
/                       홈: 지도+목록, 필터
/listings/[id]          매물 상세 (사진, 조건, 남은 기간, 인증 배지, 찜, 문의하기, 잠금 배너)
/listings/new           매물 등록 (자가진단 → 단계형 폼 → 실거주 인증으로 이동)
/listings/[id]/edit     매물 수정 (사진 추가/삭제)
/favorites              찜 목록
/chat                   대화 목록 (안 읽은 개수)
/chat/[conversationId]  채팅방 (매물 카드, 교대 요청/잠금 배너)
/handovers              내 교대 진행 목록
/handovers/[id]         진행 단계/체크리스트/일할 계산기/타임라인
/me                     마이페이지 (내 매물, 닉네임 변경, 인증 상태)
/me/verify              실거주 인증 업로드 (마스킹 캔버스)
/admin                  관리자 (인증 심사, 매물 숨김)
/login, /auth/callback
```
- `middleware.ts`가 세션을 갱신하고 로그인이 필요한 화면(`/listings/new`, `/chat`, `/handovers`, `/me`, `/favorites`, `/admin`)을 보호한다. 관리자 여부는 `/admin` 화면과 RPC에서 검사.

## 6. 프로젝트 구조

```
mokwonai2026/
├─ app/                       # 위 라우트 + Server Actions (actions.ts)
│  └─ demo/actions.ts         # 데모 계정 전환·즉시 승인 (데모 모드에서만 동작)
├─ components/
│  ├─ map/                    # Leaflet 지도 (클라이언트 전용)
│  ├─ verify/                 # 마스킹 캔버스, 인증 제출 폼
│  ├─ demo/                   # 데모 툴바
│  ├─ ListingForm.tsx, DealTypeWizard.tsx, ListingCard.tsx
│  ├─ ProrationCalculator.tsx, ListingStatusWatcher.tsx
│  └─ TabBar.tsx, SubmitButton.tsx, SetupNotice.tsx
├─ lib/
│  ├─ supabase/               # server/client/middleware 클라이언트, env
│  ├─ validators/             # zod 스키마
│  ├─ handover.ts             # 단계·체크리스트 문구 (DB 함수와 일치)
│  ├─ demo.ts, format.ts, types.ts
├─ supabase/
│  ├─ migrations/             # init → enhancement → trust_policy → campus_filter_and_ux (순서대로)
│  └─ seed.sql                # 시연 데이터 (다시 실행하면 데모 데이터 초기화)
├─ public/manifest.webmanifest, icons/
└─ middleware.ts              # 인증 세션 갱신, 로그인 필요 화면 보호
```
- UI: Tailwind CSS 4, **모바일 퍼스트** 레이아웃 (하단 탭바: 홈/찜/채팅/교대/마이)
- 🔄 shadcn/ui·react-hook-form은 쓰지 않음 → Tailwind 공용 유틸리티(`btn-primary`, `card`, `input` 등, `app/globals.css`) + zod 검증 + Server Actions로 단순하게 유지
- 데이터 패칭: 서버 컴포넌트 + Server Actions 위주, 채팅·매물 상태 변경만 클라이언트 Realtime 구독
- 배포: Vercel + Supabase 클라우드 (무료 티어로 충분) ⏳ — 현재는 로컬(`npm run dev`) + Supabase 클라우드로 시연

## 7. 웹앱(PWA) 확장을 위한 사전 설계
- ✅ 처음부터 모바일 퍼스트 + 하단 탭 내비게이션 → PWA 전환 시 UI 변경 거의 없음
- ✅ `manifest.webmanifest`, 아이콘 포함 → "홈 화면에 추가" 가능
- ⏳ 2단계: Serwist(서비스 워커)로 오프라인 셸 캐싱, Web Push로 채팅·교대 알림
- ✅ 비즈니스 로직은 DB(RLS/RPC)에 두어 나중에 네이티브 앱(React Native/Capacitor)이 붙어도 같은 API 사용

---

## 8. 개발 일정 (8주 예시, 1~2인 기준)

| 주차 | 목표 | 현황 |
|---|---|---|
| 1 | Next.js + Supabase 세팅, 인증(이메일/카카오), DB 마이그레이션·RLS, 레이아웃/탭바 | ✅ (카카오 로그인 ⏳) |
| 2 | 매물 등록(사진 업로드 포함)·상세·수정, 남은 기간 계산 | ✅ |
| 3 | 목록·필터·지도 마커/클러스터, 찜 | ✅ (OSM 지도, 클러스터 ⏳) |
| 4 | 1:1 채팅 (Realtime, 읽음 표시), 신고/차단 | ✅ (신고/차단 ⏳) |
| 5 | 실거주 인증 업로드 + 관리자 심사 페이지, 배지 | ✅ (+ 마스킹 캔버스) |
| 6 | 교대 진행 상태 머신(RPC), 체크리스트, 타임라인, 알림 | ✅ (+ 일할 계산기, 알림 ⏳) |
| 7 | (선택) AI 계약서 자동 입력, 후기, PWA manifest | PWA manifest ✅ / 나머지 ⏳ |
| 8 | 시드 데이터, 시연 시나리오 리허설, 버그 수정, 발표 자료 | ✅ 시드 데이터·데모 툴바 / 리허설·발표 자료 ⏳ |

## 9. 다음에 할 일 (우선순위 순)
1. 카카오 로그인, 카카오맵(주소 검색 → 좌표) 교체
2. 상태 변경 알림 (사이트 내 + 이메일)
3. 신고/차단, 후기
4. 표준 동의서 PDF 양식, 인증 서류 자동 삭제
5. Vercel 배포, 서비스 워커·웹 푸시
6. (선택) AI 계약서 자동 입력

## 10. 검증 방법
- 🔄 로컬 Supabase(`supabase start`) 대신 **Supabase 클라우드 프로젝트** + `npm run dev`로 실행 (자세한 순서는 README)
- 시연 시나리오:
  1. 계정 A가 매물 등록(자가진단) → 인증 서류 업로드(마스킹) → 관리자 승인(또는 데모 툴바 즉시 승인) → 목록/지도에 "인증" 배지로 노출 (그 매물에만)
  1-1. 활성 매물 2개인 계정(`owner2@demo.test`)으로 등록 시도 → 안내 화면으로 막히고, SQL로 직접 넣어도 트리거가 거부하는지 확인
  2. 계정 B가 필터로 검색 → 채팅 문의 → 실시간 수신 확인 (두 브라우저 창)
  3. B가 교대 요청 → A 수락(체크리스트 자동 생성) → 양측 체크 → 집주인 동의 → 계약 → 입주 일정 → 완료까지 진행, 매물 상태가 matched → closed로 바뀌는지 확인
  4. 매물이 잠긴 동안 다른 입주 희망자의 채팅방에 잠금 배너가 뜨고, 교대 취소 시 새로고침 없이 다시 요청 가능해지는지 확인
  5. 잘못된 전이(예: requested에서 바로 completed)·체크리스트 미완료 상태의 단계 이동·제3자 접근이 RPC/RLS에서 거부되는지 확인
- RLS 테스트: 다른 계정으로 타인 채팅·인증 서류·상세주소 조회 시 빈 결과/거부 확인
- 모바일 뷰(375px)에서 전 화면 확인, Lighthouse PWA 항목 점검
