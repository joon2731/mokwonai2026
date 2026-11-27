# 방바통 Vercel 배포 & 발표용 QR 코드 가이드

> 목표: 발표 현장에서 심사위원이 **휴대폰으로 QR 코드를 찍어 바로 방바통에 접속**할 수 있게 만들기
> 리허설 클릭 순서·데모 계정은 [DEMO_GUIDE.md](DEMO_GUIDE.md) 를 함께 보세요.

전체 흐름:
```
① 코드 GitHub 에 올리기 → ② Vercel 에서 배포 + 환경변수 → ③ Supabase 에 배포 주소 등록
→ ④ 휴대폰으로 접속 확인 → ⑤ QR 코드 만들기 → ⑥ 발표 자료에 넣기
```

---

## ① 코드를 GitHub 에 올리기

저장소는 이미 있어요: **https://github.com/joon2731/mokwonai2026** (작업 브랜치 `feat/mvp`)
PowerShell 에서 프로젝트 폴더(`바탕화면\mokwonai2026`)로 이동한 뒤 순서대로 실행하세요.

```powershell
cd $HOME\Desktop\mokwonai2026
```
```powershell
git status
```
- 바뀐 파일 목록이 나와요. **`.env.local` 이 목록에 없어야 정상**입니다 (키가 들어 있는 파일이라 `.gitignore` 로 막아 둠).

```powershell
git add -A
```
```powershell
git commit -m "배포 준비"
```
```powershell
git push origin feat/mvp
```
- 바뀐 게 없으면 `nothing to commit` 이 나와요. 그럼 `git push` 만 하면 됩니다.
- 처음 푸시할 때 로그인 창이 뜨면 GitHub 계정으로 로그인하세요. (`gh auth login` 으로 이미 로그인했다면 바로 올라가요)

> 💡 배포를 `main` 브랜치로 하고 싶다면, GitHub 저장소 화면에서 **Pull requests → New pull request → base: main ← compare: feat/mvp** 로 PR 을 만들고 저장소 주인(joon2731)이 **Merge** 하면 됩니다.

---

## ② Vercel 에서 배포하기

### 먼저 알아둘 점: 저장소 주인이 누구인가
저장소 주인은 **joon2731**, 사용자님(VIRUSNOVA)은 **협업자**예요. Vercel 의 "GitHub 연결 배포"는 저장소 주인 계정에 Vercel 앱 설치 권한이 필요해서, 아래 두 방법 중 하나를 고르세요.

| 방법 | 누가 | 장점 | 주의 |
|---|---|---|---|
| **A. GitHub 연결 배포 (추천)** | **joon2731** 계정으로 Vercel 로그인 | 푸시할 때마다 자동 재배포, PR 미리보기 | 저장소 주인이 직접 진행해야 함 |
| **B. Vercel CLI 로 내 컴퓨터에서 배포** | VIRUSNOVA (누구나) | 저장소 권한 없이 바로 배포 가능 | 코드를 바꿀 때마다 명령을 다시 실행해야 함 |

### 방법 A — Vercel 대시보드 (GitHub 연결)
1. https://vercel.com → **Continue with GitHub** 로 로그인 (joon2731 계정)
2. **Add New… → Project** → `mokwonai2026` 옆 **Import**
   - 목록에 없으면 **Adjust GitHub App Permissions** 를 눌러 이 저장소 접근을 허용
3. **Configure Project** 화면
   - Framework Preset: **Next.js** (자동 인식) · Root Directory: `./` · Build/Output 설정은 그대로
   - **Environment Variables** 를 아래 표대로 입력 (지금 입력 안 해도 나중에 Settings 에서 추가 가능)
4. **Deploy** → 1~2분 뒤 `https://mokwonai2026-xxxx.vercel.app` 같은 주소가 발급돼요
5. `feat/mvp` 를 배포 대상으로 쓰려면: **Settings → Environments → Production → Branch Tracking** 에서 `feat/mvp` 로 변경 → **Deployments** 에서 **Redeploy**
6. (선택) 주소를 짧게: **Settings → Domains** 에서 `bangbatong.vercel.app` 처럼 원하는 이름으로 변경 (비어 있는 이름일 때만)

### 방법 B — Vercel CLI (내 컴퓨터에서 바로)
> ⚠️ Windows PowerShell 에서 `npx` / `npm` 이 "이 시스템에서 스크립트를 실행할 수 없으므로…" 오류로 막히면,
> 보안 설정을 바꾸지 말고 **`npx.cmd` / `npm.cmd`** 로 실행하세요. (아래 명령은 이미 `.cmd` 로 적어 두었어요)

```powershell
npx.cmd vercel login
```
```powershell
npx.cmd vercel
```
- 질문이 나오면: Set up and deploy? → **Y** · Which scope? → 내 계정 · Link to existing project? → **N** · Project name → `bangbatong` · Directory → `./` · 설정 변경? → **N**
- 끝나면 **미리보기 주소**가 나와요. 환경변수를 넣은 뒤 운영 배포:
```powershell
npx.cmd vercel env add NEXT_PUBLIC_SUPABASE_URL production
```
(나머지 변수도 같은 방식으로 하나씩 추가 — 값을 물어보면 붙여넣기)
```powershell
npx.cmd vercel --prod
```
- `.vercel` 폴더가 생기는데 `.gitignore` 에 들어 있어서 GitHub 에는 안 올라가요.

### 등록할 환경변수

| 이름 | 값 | 어디서 찾나 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<프로젝트ref>.supabase.co` | Supabase → Project Settings → API Keys → Project URL (내 컴퓨터 `.env.local` 에도 있음) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJ…` 로 시작하는 긴 키 | 같은 화면의 **anon public** 키 |
| `NEXT_PUBLIC_DEMO_MODE` | `true` 또는 `false` | 아래 설명 참고 |
| `DEMO_ACCOUNT_PASSWORD` | 데모 계정 비밀번호 | `supabase/seed.sql` 맨 위 (`NEXT_PUBLIC_DEMO_MODE=true` 일 때만 필요) |

- ❌ **`SUPABASE_SERVICE_ROLE_KEY` 는 넣지 마세요.** 이 앱은 쓰지 않고, 노출되면 보안 규칙(RLS)을 우회할 수 있는 키예요.
- `NEXT_PUBLIC_…` 값은 **빌드할 때 박히므로**, 바꾼 뒤에는 꼭 **Redeploy** 하세요.

#### `NEXT_PUBLIC_DEMO_MODE` 를 켤까 끌까?

| | `true` (시연 모드 켬) | `false` (끔) |
|---|---|---|
| 심사위원 체험 | 🎬 탭으로 **로그인 없이** 양도인·입주 희망자·관리자를 바로 바꿔 볼 수 있음 | 발표 자료에 적어 둔 데모 계정으로 직접 로그인해야 함 |
| 데이터 | 누구나 승인·교대 진행을 눌러 데이터가 바뀔 수 있음 | 로그인한 사람만 바꿀 수 있음 |
| 추천 | **발표 당일 체험용** | 발표가 끝난 뒤, 일반 공개 시 |

→ 발표 당일엔 `true` 로 두고, **발표 직전과 끝난 뒤 `supabase/seed.sql` 을 다시 실행**해 데이터를 초기화하세요. 발표가 끝나면 `false` 로 바꾸고 Redeploy 하는 것을 추천해요.

#### 서버 지역 (속도에 큰 영향)

프로젝트 루트의 `vercel.json` 에 `"regions": ["sin1"]` 이 들어 있어요. Supabase DB 가 **싱가포르**에 있어서, Vercel 서버도 싱가포르에서 돌게 맞춘 거예요.
기본값(미국 동부 `iad1`)일 때는 로그인 화면 전환에 2초쯤 걸렸고, 맞춘 뒤에는 0.5초 안팎이에요.
Supabase 프로젝트를 다른 지역에 새로 만들면 이 값도 그 지역에 맞게 바꿔 주세요. 예를 들어 서울이면 `icn1` 이에요.

---

## ③ Supabase 에 배포 주소 등록 (로그인·가입이 배포 주소에서 동작하도록)

1. https://supabase.com/dashboard → `mokwonai2026` 프로젝트
2. 왼쪽 **Authentication → URL Configuration**
3. **Site URL**: `https://<발급받은주소>.vercel.app` → **Save**
4. **Redirect URLs → Add URL** 로 아래를 하나씩 추가
   - `https://<발급받은주소>.vercel.app/auth/callback`
   - `http://localhost:3000/auth/callback` (내 컴퓨터 개발용, 이미 있으면 생략)
   - (방법 A 로 PR 미리보기도 쓸 때) `https://*-<vercel팀이름>.vercel.app/**`
5. 시연용이면 **Authentication → Sign In / Providers → Email → Confirm email 끄기** (심사위원이 가입해도 메일 확인 없이 바로 로그인)

---

## ④ 배포 확인 (휴대폰으로)

- [ ] 휴대폰 브라우저에 배포 주소 입력 → 홈에 지도·방 사진·매물 목록이 보임
- [ ] 🎓 **목원대학교** 선택 → 반경 원과 "도보 N분" 배지
- [ ] 🎬 탭(오른쪽 가장자리) → **입주 희망자 B** → 채팅 열기 (시연 모드 켰을 때)
- [ ] 하단 탭바(홈·찜·채팅·교대·마이)가 버튼을 가리지 않음, 화면이 옆으로 밀리지 않음
- [ ] **와이파이를 끄고 LTE/5G 로도** 한 번 접속 (발표장 와이파이가 막힐 때 대비)

안 될 때:
| 증상 | 원인 · 해결 |
|---|---|
| "Supabase 연결 정보가 아직 없어요" 화면 | 환경변수 누락 → Vercel Settings 에서 입력 후 **Redeploy** |
| 로그인 후 오류 페이지 / 가입 메일 링크가 localhost 로 감 | ③ Site URL·Redirect URLs 등록 확인 |
| 🎬 계정 전환이 "환경변수가 없어요" | `DEMO_ACCOUNT_PASSWORD` 등록 후 Redeploy |
| 매물이 하나도 안 보임 | Supabase 프로젝트 일시 정지(무료 플랜 7일 미사용) → 대시보드에서 **Restore project**, 또는 `seed.sql` 실행 |
| 매물 등록 시 사진 업로드 실패 | Vercel 요청 크기 4.5MB 제한 → 사진 1~2장(장당 2MB 이하)씩 |

---

## ⑤ QR 코드 만들기

프로젝트 폴더에서 (배포 주소를 넣어서):
```powershell
npm.cmd run qr -- https://발급받은주소.vercel.app
```
또는
```powershell
node scripts/generate-qr.mjs https://발급받은주소.vercel.app
```

결과:
- `public/bangbatong-qr.png` — 1200×1200 고해상도 PNG (발표 자료용)
- `public/bangbatong-qr.svg` — 벡터 (아무리 키워도 깨지지 않음)

특징:
- 오류 보정 **H(최고)** 단계라 빔프로젝터 반사·인쇄 번짐이 있어도 잘 읽혀요
- `https://` 가 아닌 주소나 `localhost` 를 넣으면 경고/중단해요 (휴대폰에서 안 열리는 주소 방지)
- 만든 PNG 는 **휴대폰 카메라로 직접 찍어서** 배포 주소가 열리는지 꼭 확인하세요

> 생성된 QR 이미지를 GitHub 에도 올리고 싶으면 `git add public/bangbatong-qr.png` 후 커밋하세요. (배포 사이트의 `/bangbatong-qr.png` 주소로도 열려요)

---

## ⑥ 발표 자료(PPT·한쇼)에 넣기

1. **삽입 → 그림 → 이 디바이스** → `바탕화면\mokwonai2026\public\bangbatong-qr.png`
2. 크기: 화면 높이의 **1/3 이상** (최소 가로 5cm 이상 권장), 주변에 흰 여백 유지
3. QR 아래에 주소를 글자로도 적어 두기 (예: `bangbatong.vercel.app`) — QR 이 안 찍히는 휴대폰 대비
4. 시연 모드를 끈 경우: 옆에 **데모 계정**(`seeker@demo.test` 등)과 비밀번호를 함께 표시
5. 발표장 빔프로젝터로 미리 띄워서, **맨 뒷자리에서 휴대폰으로 찍히는지** 리허설

---

## 발표 당일 체크리스트

- [ ] 아침: Supabase 프로젝트 Active 확인 → `supabase/seed.sql` 실행
- [ ] 배포 주소 휴대폰 접속 (와이파이·LTE 둘 다)
- [ ] QR 코드 PNG 를 휴대폰 카메라로 찍어 접속 확인
- [ ] 발표 직후: `seed.sql` 다시 실행 (심사위원 체험으로 바뀐 데이터 초기화)
- [ ] 행사 종료 후: `NEXT_PUBLIC_DEMO_MODE=false` → Redeploy
