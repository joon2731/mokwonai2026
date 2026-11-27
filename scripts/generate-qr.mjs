#!/usr/bin/env node
// =====================================================================
// 배포 주소 → 발표 자료용 고해상도 QR 코드 이미지 만들기
//
// 사용법:
//   node scripts/generate-qr.mjs https://발급받은주소.vercel.app
//   (또는) npm run qr -- https://발급받은주소.vercel.app
//
// 결과:
//   public/bangbatong-qr.png  — 1200×1200 PNG (PPT·한쇼에 바로 삽입)
//   public/bangbatong-qr.svg  — 벡터 버전 (크게 키워도 깨지지 않음)
// =====================================================================
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pngPath = resolve(root, "public", "bangbatong-qr.png");
const svgPath = resolve(root, "public", "bangbatong-qr.svg");

const input = process.argv[2];
if (!input) {
  console.error("❌ 배포 주소를 함께 적어 주세요.");
  console.error("   예) node scripts/generate-qr.mjs https://bangbatong.vercel.app");
  process.exit(1);
}

let url;
try {
  url = new URL(input.includes("://") ? input : `https://${input}`);
} catch {
  console.error(`❌ 올바른 주소가 아니에요: ${input}`);
  process.exit(1);
}
if (url.protocol !== "https:" && url.hostname !== "localhost") {
  console.error("❌ 휴대폰에서 열 주소는 https:// 로 시작해야 해요.");
  process.exit(1);
}
if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
  console.warn("⚠️  localhost 주소는 이 컴퓨터에서만 열려요. 심사위원 휴대폰에서는 열리지 않습니다.");
}

const text = url.toString();
const options = {
  errorCorrectionLevel: "H", // 화면 반사·인쇄 번짐이 있어도 잘 읽히도록 가장 높은 오류 보정
  margin: 4, // 표준 여백(quiet zone)
  color: { dark: "#1c1f24", light: "#ffffff" },
};

await mkdir(dirname(pngPath), { recursive: true });
await QRCode.toFile(pngPath, text, { ...options, type: "png", width: 1200 });
await QRCode.toFile(svgPath, text, { ...options, type: "svg" });

console.log("✅ QR 코드를 만들었어요");
console.log(`   주소 : ${text}`);
console.log(`   PNG  : ${pngPath}`);
console.log(`   SVG  : ${svgPath}`);
console.log("   → 휴대폰 카메라로 화면의 PNG 를 찍어 주소가 열리는지 꼭 확인하세요.");
