/**
 * Popup auto-detect + explain smoke (MediaProjection FGS path).
 * 使い方: npm run smoke:popup-auto-assist
 *
 * Asserts detector/explainer/redact/home hide/FGS wiring. No device / Kotlin compile.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

const pkg = JSON.parse(read('package.json'));
assert.match(pkg.scripts['smoke:popup-auto-assist'], /smoke-popup-auto-assist/);

// --- This feature must not rewrite app.json (leave EAS / permissions alone) ---
const appJson = JSON.parse(read('app.json'));
assert.ok(
  Array.isArray(appJson.expo?.android?.permissions) &&
    appJson.expo.android.permissions.includes(
      'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION',
    ),
);
assert.ok(
  appJson.expo.plugins.some(
    (p) =>
      p === './modules/yorisoi-android-assist/app.plugin.js' ||
      (Array.isArray(p) && p[0] === './modules/yorisoi-android-assist/app.plugin.js'),
  ),
);

const detector = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistPopupDetector.kt',
);
assert.match(detector, /PERMISSION_CAMERA/);
assert.match(detector, /PERMISSION_LOCATION/);
assert.match(detector, /fingerprint/);
assert.match(detector, /isStable/);
assert.match(detector, /textExplanation/);
assert.match(detector, /locationPrecisionSheet|locationTopicSheet|正確な位置/);
assert.match(detector, /softPermissionBody|permissionButtonCluster|今回のみ/);
assert.match(detector, /looksLikeOwnGuidance|聞いている画面です/);
// No auto-tap; AccessibilityService is optional text-only (session-scoped).
assert.doesNotMatch(detector, /dispatchGesture|performGlobalAction/);

const a11yService = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistDialogAccessibilityService.kt',
);
assert.match(a11yService, /AssistDialogTextHolder/);
// Popup explain: TTS only — guidance notify call site removed.
assert.doesNotMatch(a11yService, /AssistNotifier\.showGuidance\s*\(/);
assert.match(a11yService, /speakLatest|AssistTtsHelper/);
assert.match(a11yService, /AssistPopupExplainer\.explain/);
assert.match(a11yService, /isExplainWorthyDialog/);
assert.match(a11yService, /isVisibleToUser/);
assert.match(a11yService, /looksLikeOwnGuidance|聞いている画面です/);
assert.match(a11yService, /isSafeToAnnounce|hasStrongDialogChrome/);
assert.match(a11yService, /MAX_EVENT_AGE_MS|event\.eventTime/);
// Always-on: must NOT gate on sessionActive / MediaProjection at runtime.
assert.doesNotMatch(
  a11yService,
  /!AssistDialogTextHolder\.sessionActive|if\s*\(\s*event\s*==\s*null\s*\|\|\s*!.*sessionActive/,
);
assert.doesNotMatch(a11yService, /dispatchGesture|performGlobalAction|ACTION_CLICK/);
// Do not mass-allow SystemUI by package alone.
assert.doesNotMatch(
  a11yService,
  /pkg\s*==\s*"com\.android\.systemui"|pkg\.equals\("com\.android\.systemui"\)/,
);

const holder = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistDialogTextHolder.kt',
);
assert.match(holder, /fun publish/);
// publish must not require sessionActive
assert.doesNotMatch(holder, /fun publish[\s\S]*if\s*\(\s*!sessionActive/);

const manifest = read(
  'modules/yorisoi-android-assist/android/src/main/AndroidManifest.xml',
);
assert.match(
  manifest,
  /AssistDialogAccessibilityService[\s\S]*android:exported="true"/,
);
assert.match(manifest, /BIND_ACCESSIBILITY_SERVICE/);

const moduleKt = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/YorisoiAndroidAssistModule.kt',
);
assert.match(moduleKt, /createConfigForDefaultDisplay|MediaProjectionConfig/);
assert.match(moduleKt, /isDialogAccessibilityEnabled/);

const fgs = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistForegroundService.kt',
);
assert.match(fgs, /pickBestDialogText|AssistDialogTextHolder/);

const settingsUi = read('src/screens/SettingsScreen.tsx');
assert.match(settingsUi, /ポップアップ自動解説|openAndroidDialogAccessibilitySettings/);

const explainer = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistPopupExplainer.kt',
);
assert.match(explainer, /代わりに押しません/);
assert.match(explainer, /explainScreenText/);
assert.match(explainer, /AssistSecretRedactor/);

const redactor = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistSecretRedactor.kt',
);
assert.match(redactor, /forVoice/);
assert.match(redactor, /パスワード|認証コード/);

const service = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistForegroundService.kt',
);
assert.match(service, /AssistPopupDetector/);
assert.match(service, /AssistPopupExplainer/);
assert.match(service, /pendingPopupFingerprint|popupStreak/);
assert.match(service, /resolveGuidance/);
assert.match(service, /speakLatest/);
assert.match(service, /AssistDialogTextHolder/);
// Optional a11y text OK; never auto-tap.
assert.doesNotMatch(service, /dispatchGesture|performGlobalAction|ACTION_CLICK/);

const rules = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistGuidanceRules.kt',
);
assert.match(rules, /AssistPopupExplainer\.explainScreenText/);
assert.match(rules, /AssistPopupDetector\.detect/);

const home = read('src/screens/HomeScreen.tsx');
assert.match(home, /HOME_FEATURES\.map/);
assert.match(home, /import \{ HOME_FEATURES \}/);
assert.doesNotMatch(home, /import \{ FEATURES \}/);
assert.doesNotMatch(home, /(?<!HOME_)FEATURES\.map/);

const features = read('src/constants/features.ts');
assert.match(features, /HOME_FEATURES/);
assert.match(features, /safetyCheck/);
assert.match(features, /id: 'safetyCheck'/);

const assistUrl = pathToFileURL(
  path.join(root, 'src/services/androidAssist/index.ts'),
).href;
const {
  buildGuidanceFromOcrText,
  detectPopup,
  explainPopup,
  explainScreenText,
  isPopupStable,
  redactSecretsForVoice,
  containsSensitive,
  resolveAssistGuidance,
  pickBestDialogText,
  assistIntervalForFeature,
  TEXT_EXPLAIN_ASSIST_INTERVAL_MS,
  OPS_ASSIST_INTERVAL_MS,
  SAFETY_ASSIST_INTERVAL_MS,
} = await import(assistUrl);

const featuresUrl = pathToFileURL(
  path.join(root, 'src/constants/features.ts'),
).href;
const { FEATURES, HOME_FEATURES } = await import(featuresUrl);
assert.equal(FEATURES.length, 3);
assert.equal(HOME_FEATURES.length, 3);
assert.deepEqual(
  HOME_FEATURES.map((f) => f.id),
  ['operationSupport', 'textExplanation', 'safetyCheck'],
);
assert.ok(FEATURES.some((f) => f.id === 'safetyCheck'));

// --- Camera permission dialog ---
const camOcr =
  '「カメラ」へのアクセスをアプリに許可しますか？ 許可しない 一度だけ アプリの使用中のみ 許可';
const cam = detectPopup(camOcr);
assert.ok(cam);
assert.equal(cam.kind, 'PERMISSION_CAMERA');
assert.ok(cam.buttons.includes('許可しない') || cam.buttons.includes('許可'));
assert.equal(isPopupStable(null, cam, 1), false);
assert.equal(isPopupStable(cam.fingerprint, cam, 1), false); // default needed=2
assert.equal(isPopupStable(cam.fingerprint, cam, 2), true);
assert.equal(isPopupStable(cam.fingerprint, cam, 1, 1), true); // ~20s interval path

const camExplain = explainPopup(cam);
assert.equal(camExplain.mode, 'demo');
assert.match(camExplain.displayText, /カメラ/);
assert.match(camExplain.voiceText, /代わりに押しません/);
assert.match(camExplain.stageId, /popup-permission_camera/i);

// --- Photos ---
const photos = detectPopup(
  '写真へのアクセスを許可しますか？ 許可しない 許可する',
);
assert.ok(photos);
assert.equal(photos.kind, 'PERMISSION_PHOTOS');

// --- Terms ---
const terms = detectPopup('利用規約に同意しますか？ 同意する 同意しない');
assert.ok(terms);
assert.equal(terms.kind, 'TERMS');

// --- Not a dialog ---
assert.equal(detectPopup('トーク アルバム 送信'), null);

// --- Secrets ---
assert.equal(containsSensitive('パスワード: secret123'), true);
assert.match(redactSecretsForVoice('パスワード: secret123'), /伏せます/);
assert.doesNotMatch(redactSecretsForVoice('パスワード: secret123'), /secret123/);

// --- textExplanation grounded ---
const textGuid = buildGuidanceFromOcrText({
  featureId: 'textExplanation',
  goalSummary: 'この文を説明して',
  ocrText: camOcr,
});
assert.equal(textGuid.mode, 'demo');
assert.match(textGuid.stageId, /popup/i);
assert.match(textGuid.displayText, /カメラ|ボタン/);

const plainExplain = explainScreenText('設定 Wi‑Fi 接続済み');
assert.equal(plainExplain.mode, 'demo');
assert.match(plainExplain.displayText, /設定|Wi/);
assert.match(plainExplain.voiceText, /代わりには操作しません|画面の文字/);

// --- operationSupport: popup interrupts LINE stages ---
const opPopup = buildGuidanceFromOcrText({
  featureId: 'operationSupport',
  goalSummary: 'LINEで孫に写真を送りたい',
  ocrText: camOcr,
});
assert.match(opPopup.stageId, /popup/i);
assert.match(opPopup.displayText, /カメラ/);

// --- operationSupport: no popup → stage guidance still works ---
const linePick = buildGuidanceFromOcrText({
  featureId: 'operationSupport',
  goalSummary: 'LINEで孫に写真を送りたい',
  ocrText: 'アルバム 最近の項目',
});
assert.equal(linePick.stepId, 'line-pick-photo');

// --- safety background detect (no return-to-app) ---
const safetyWait = buildGuidanceFromOcrText({
  featureId: 'safetyCheck',
  goalSummary: '電話番号を確認したい',
  ocrText: '設定 ホーム アプリ',
});
assert.equal(safetyWait.stageId, 'safety-wait');
assert.match(safetyWait.voiceText, /通知/);
assert.doesNotMatch(safetyWait.voiceText, /アプリに戻って調べて/);

const safetyHit = buildGuidanceFromOcrText({
  featureId: 'safetyCheck',
  goalSummary: '電話番号を確認したい',
  ocrText: '着信 090-1234-5678',
});
assert.equal(safetyHit.stageId, 'safety-result');
assert.match(safetyHit.stepId, /safety-hit-/);
assert.doesNotMatch(safetyHit.voiceText, /安全です(?!」とは|とは言)/);

const safetyMail = buildGuidanceFromOcrText({
  featureId: 'safetyCheck',
  goalSummary: 'メールの内容を確認したい',
  ocrText: '至急！未払い料金があります。http://bit.ly/evil で認証コードを入力',
});
assert.equal(safetyMail.stageId, 'safety-result');
assert.equal(
  safetyMail.displayText.includes('詐欺') ||
    safetyMail.voiceText.includes('詐欺') ||
    safetyMail.displayText.includes('危険') ||
    safetyMail.voiceText.includes('危険'),
  true,
);

// --- Broader Japanese dialog cues ---
assert.ok(detectPopup('新しいバージョンが利用可能です 更新 後で'));
assert.ok(detectPopup('デバイスの写真や動画、音楽へのアクセスを許可'));
assert.ok(detectPopup('許可しない アプリの使用中のみ 今回のみ'));

// --- Location permission fixtures (AOSP / OEM system sheets) ---
const locationFull =
  'マップにこのデバイスの位置情報へのアクセスを許可しますか？ 正確な位置情報 おおよその位置情報 アプリの使用中のみ 今回のみ 許可しない';
const loc = detectPopup(locationFull);
assert.ok(loc);
assert.equal(loc.kind, 'PERMISSION_LOCATION');
const locGuid = resolveAssistGuidance({
  featureId: 'textExplanation',
  goalSummary: '位置情報の許可を説明して',
  ocrText: locationFull,
  ocrChanged: true,
  intervalMs: TEXT_EXPLAIN_ASSIST_INTERVAL_MS,
});
assert.ok(locGuid.step);
assert.match(locGuid.step.stageId, /popup-permission_location/i);
assert.match(locGuid.step.displayText, /位置/);
assert.match(locGuid.step.voiceText, /代わりに押しません/);

// Precise/approximate sheet without 「許可しますか」 in OCR
const locPrecision = detectPopup('位置情報 正確な位置情報 おおよその位置情報');
assert.ok(locPrecision);
assert.equal(locPrecision.kind, 'PERMISSION_LOCATION');

// Accessibility fill-in when OCR is blank (system UI excluded / blanked)
const a11yFill = resolveAssistGuidance({
  featureId: 'textExplanation',
  goalSummary: '位置情報の許可を説明して',
  ocrText: '',
  a11yText: locationFull,
  ocrChanged: true,
  intervalMs: TEXT_EXPLAIN_ASSIST_INTERVAL_MS,
});
assert.ok(a11yFill.step);
assert.match(a11yFill.step.stageId, /popup-permission_location/i);
assert.equal(pickBestDialogText('トーク アルバム 送信', locationFull), locationFull);

// Non-popup screens should not false-positive as location permission
assert.equal(detectPopup('トーク アルバム 送信'), null);
assert.equal(detectPopup('設定 Wi-Fi 接続済み'), null);

// --- textExplanation FGS path: popup → explanation on first sample ---
assert.equal(assistIntervalForFeature('textExplanation'), TEXT_EXPLAIN_ASSIST_INTERVAL_MS);
assert.equal(assistIntervalForFeature('operationSupport'), OPS_ASSIST_INTERVAL_MS);
assert.equal(assistIntervalForFeature('safetyCheck'), SAFETY_ASSIST_INTERVAL_MS);
assert.equal(OPS_ASSIST_INTERVAL_MS, 20_000);
const popupFire = resolveAssistGuidance({
  featureId: 'textExplanation',
  goalSummary: 'この確認を説明して',
  ocrText: camOcr,
  ocrChanged: true,
  intervalMs: TEXT_EXPLAIN_ASSIST_INTERVAL_MS,
});
assert.ok(popupFire.step);
assert.match(popupFire.step.stageId, /popup/i);
assert.match(popupFire.step.voiceText, /代わりに押しません/);

// Normal non-dialog still gets OCR summary for textExplanation
const plain = resolveAssistGuidance({
  featureId: 'textExplanation',
  goalSummary: '説明して',
  ocrText: '設定 Wi‑Fi 接続済み',
  ocrChanged: true,
  intervalMs: TEXT_EXPLAIN_ASSIST_INTERVAL_MS,
});
assert.ok(plain.step);
assert.match(plain.step.displayText, /設定|Wi/);

// --- Phantom camera: own guidance / notify remnant must not re-announce ---
const phantomCamGuidance =
  'カメラを使ってよいか聞いている画面です。ボタンは「許可しない」「一度だけ」などです。よりそいAIは代わりに押しません。';
assert.equal(detectPopup(phantomCamGuidance), null);
const phantomResolve = resolveAssistGuidance({
  featureId: 'textExplanation',
  goalSummary: 'カメラ',
  ocrText: '',
  a11yText: phantomCamGuidance,
  ocrChanged: true,
  intervalMs: TEXT_EXPLAIN_ASSIST_INTERVAL_MS,
});
assert.ok(phantomResolve.step);
assert.doesNotMatch(phantomResolve.step.stageId ?? '', /permission_camera/i);

// Real camera dialog still works (OCR path)
assert.equal(cam.kind, 'PERMISSION_CAMERA');
assert.match(camExplain.displayText, /カメラ/);

console.log('smoke-popup-auto-assist: OK');
