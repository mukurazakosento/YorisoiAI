/**
 * Volume / ringtone / call-volume ops: open Sound Settings Intent + ≤17 notify.
 * 使い方: npm run smoke:volume-sound-settings
 *
 * Does NOT run on a device — Intent open is source-contract checked only.
 * Device-unverified: ACTION_SOUND_SETTINGS behavior varies by OEM.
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

function assertNotifyLen(label, text) {
  assert.ok(
    text.length <= 17,
    `${label} notify exceeds 17 chars: ${text.length} 「${text}」`,
  );
}

// --- Native source contracts ---
const volumeKt = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistVolumeGuidance.kt',
);
assert.match(volumeKt, /ACTION_SOUND_SETTINGS/);
assert.match(volumeKt, /tryOpenSoundSettingsOnce/);
assert.match(volumeKt, /looksLikeVolumeGoal/);
assert.match(volumeKt, /OPEN_NOTIFY = "音設定を開きました"/);
assert.match(volumeKt, /CALL_NOTIFY = "通話の音量を調整"/);
assert.match(volumeKt, /RINGTONE_NOTIFY = "着信音の音量を調整"/);
assert.match(volumeKt, /MEDIA_NOTIFY = "メディア音量を調整"/);
assert.match(volumeKt, /GENERAL_NOTIFY = "音量スライダーを動かす"/);
assert.match(
  volumeKt,
  /着信音と書いてある下のバーをスライドすると音量の調整ができます/,
);
assert.match(volumeKt, /MINIMAL_VOICE/);
assert.doesNotMatch(volumeKt, /音量は自動では変えません/);
assert.doesNotMatch(volumeKt, /代わりには動かしません/);
// Absolute: no auto volume / tap / purchase / send / call / password
assert.doesNotMatch(volumeKt, /AudioManager|setStreamVolume|adjustStreamVolume/);
assert.doesNotMatch(volumeKt, /performGlobalAction|gestureDescription|dispatchGesture/);
assert.doesNotMatch(volumeKt, /ACTION_CALL|ACTION_SEND|password|PASSWORD/);

const fgs = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistForegroundService.kt',
);
assert.match(fgs, /AssistVolumeGuidance\.tryOpenSoundSettingsOnce/);
assert.match(fgs, /AssistVolumeGuidance\.looksLikeVolumeGoal/);
assert.match(fgs, /AssistVolumeGuidance\.isVolumeStep/);
assert.match(fgs, /AssistVolumeGuidance\.reset/);
assert.match(fgs, /AssistVolumeGuidance\.MINIMAL_VOICE/);
assert.doesNotMatch(fgs, /AssistNotifier\.showGuidance\s*\(/);
assert.doesNotMatch(fgs, /updateForeground\(\s*safeNotify/);

const rules = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistGuidanceRules.kt',
);
assert.match(rules, /AssistVolumeGuidance\.looksLikeVolumeGoal/);
assert.match(rules, /AssistVolumeGuidance\.buildStep/);
// Volume before phone so 「電話の音量」 is not routed to phone-open
const volumeIdx = rules.indexOf('AssistVolumeGuidance.looksLikeVolumeGoal');
const phoneIdx = rules.indexOf('looksLikePhoneGoal(goal)');
assert.ok(volumeIdx > 0 && phoneIdx > volumeIdx, 'volume goal must precede phone goal');

const notifyCopy = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistNotifyCopy.kt',
);
assert.match(notifyCopy, /volume-open/);
assert.match(notifyCopy, /AssistVolumeGuidance\.OPEN_NOTIFY/);

const plannerKt = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistOperationPlanner.kt',
);
assert.match(plannerKt, /AssistVolumeGuidance\.reset/);
assert.match(plannerKt, /AssistVolumeGuidance\.looksLikeVolumeGoal/);
assert.match(plannerKt, /AssistVolumeGuidance\.buildStep/);
// Volume short-circuits before LLM so prose cannot override MINIMAL_VOICE.
const volumePlanIdx = plannerKt.indexOf('AssistVolumeGuidance.looksLikeVolumeGoal');
const llmIdx = plannerKt.indexOf('AssistLlmBridge.isReady()');
assert.ok(
  volumePlanIdx > 0 && llmIdx > volumePlanIdx,
  'volume goal must short-circuit before LLM plan',
);

// Uninstall 3-step verbatim still intact (no regression)
const uninstallKt = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistUninstallGuidance.kt',
);
assert.match(uninstallKt, /SHOW_APP_NOTIFY = "消したいアプリを表示"/);
assert.match(uninstallKt, /LONG_PRESS_NOTIFY = "アイコンを長押し"/);
assert.match(uninstallKt, /CONFIRM_DELETE_NOTIFY = "削除項目を確認"/);
assert.match(
  uninstallKt,
  /ホーム画面かアプリ一覧を開いて、消したいアプリが見えるところまで進んでください/,
);
assert.match(uninstallKt, /ご自身で削除の項目を押してください/);

// --- JS module behavior ---
const volumeUrl = pathToFileURL(
  path.join(root, 'src/services/androidAssist/volumeGuidance.ts'),
).href;
const {
  VOLUME_GOAL_SUMMARY,
  VOLUME_OPEN_NOTIFY,
  VOLUME_CALL_NOTIFY,
  VOLUME_RINGTONE_NOTIFY,
  VOLUME_MEDIA_NOTIFY,
  VOLUME_GENERAL_NOTIFY,
  VOLUME_DONE_NOTIFY,
  VOLUME_OPEN_VOICE,
  VOLUME_CALL_VOICE,
  VOLUME_RINGTONE_VOICE,
  VOLUME_MINIMAL_VOICE,
  looksLikeVolumeGoal,
  resolveVolumeKind,
  buildVolumeGuidanceStep,
  resetVolumeGuidanceProgress,
  consumeVolumeSoundSettingsOpenRequest,
  wasVolumeSoundSettingsOpenRequested,
  volumeStepRequestsSoundSettingsOpen,
} = await import(volumeUrl);

assert.equal(looksLikeVolumeGoal('電話の音量を調整したい'), true);
assert.equal(looksLikeVolumeGoal(VOLUME_GOAL_SUMMARY), true);
assert.equal(looksLikeVolumeGoal('音量を大きくしたい'), true);
assert.equal(looksLikeVolumeGoal('着信音を変えたい'), true);
assert.equal(looksLikeVolumeGoal('ringtone volume'), true);
assert.equal(looksLikeVolumeGoal('call volume'), true);
assert.equal(looksLikeVolumeGoal('メディアの音量'), true);
assert.equal(looksLikeVolumeGoal('知らない電話番号を確認したい'), false);
assert.equal(looksLikeVolumeGoal('アプリをアンインストールしたい'), false);
assert.equal(looksLikeVolumeGoal('Wi-Fiにつなぎたい'), false);

assert.equal(resolveVolumeKind('電話の音量を調整したい'), 'call');
assert.equal(resolveVolumeKind('着信音を大きく'), 'ringtone');
assert.equal(resolveVolumeKind('メディア音量'), 'media');
assert.equal(resolveVolumeKind('音量を調整'), 'general');

assertNotifyLen('OPEN', VOLUME_OPEN_NOTIFY);
assertNotifyLen('CALL', VOLUME_CALL_NOTIFY);
assertNotifyLen('RINGTONE', VOLUME_RINGTONE_NOTIFY);
assertNotifyLen('MEDIA', VOLUME_MEDIA_NOTIFY);
assertNotifyLen('GENERAL', VOLUME_GENERAL_NOTIFY);
assertNotifyLen('DONE', VOLUME_DONE_NOTIFY);

assert.equal(
  VOLUME_MINIMAL_VOICE,
  '着信音と書いてある下のバーをスライドすると音量の調整ができます',
);
assert.equal(VOLUME_OPEN_VOICE, VOLUME_MINIMAL_VOICE);
assert.equal(VOLUME_CALL_VOICE, VOLUME_MINIMAL_VOICE);
assert.equal(VOLUME_RINGTONE_VOICE, VOLUME_MINIMAL_VOICE);

resetVolumeGuidanceProgress();
const openStep = buildVolumeGuidanceStep({
  goalNormalized: '電話の音量を調整したい',
  ocrNormalized: 'ホーム',
  ocrRaw: 'ホーム',
});
assert.equal(openStep.stepId, 'volume-open-settings');
assert.equal(openStep.stageId, 'volume-open');
assert.equal(openStep.notifyText, VOLUME_OPEN_NOTIFY);
assert.equal(openStep.openSoundSettings, true);
assert.equal(openStep.volumeKind, 'call');
assert.ok(volumeStepRequestsSoundSettingsOpen(openStep));

const sliderStep = buildVolumeGuidanceStep({
  goalNormalized: '電話の音量を調整したい',
  ocrNormalized: '音と振動 通話 メディア 着信音',
  ocrRaw: '音と振動 通話 メディア 着信音',
});
assert.equal(sliderStep.stepId, 'volume-slider-call');
assert.equal(sliderStep.stageId, 'volume-slider');
assert.equal(sliderStep.notifyText, VOLUME_CALL_NOTIFY);
assert.equal(sliderStep.voiceText, VOLUME_MINIMAL_VOICE);

const ringtoneStep = buildVolumeGuidanceStep({
  goalNormalized: '着信音の音量を上げたい',
  ocrNormalized: '着信音 メディア',
  ocrRaw: '着信音 メディア',
});
assert.equal(ringtoneStep.volumeKind, 'ringtone');
assert.equal(ringtoneStep.notifyText, VOLUME_RINGTONE_NOTIFY);
assert.equal(ringtoneStep.voiceText, VOLUME_MINIMAL_VOICE);

resetVolumeGuidanceProgress();
assert.equal(wasVolumeSoundSettingsOpenRequested(), false);
assert.equal(consumeVolumeSoundSettingsOpenRequest(), true);
assert.equal(wasVolumeSoundSettingsOpenRequested(), true);
assert.equal(consumeVolumeSoundSettingsOpenRequest(), false);

// --- guidanceFromOcr routing ---
const assistUrl = pathToFileURL(
  path.join(root, 'src/services/androidAssist/index.ts'),
).href;
const { buildGuidanceFromOcrText, looksLikeUninstallGoal } = await import(assistUrl);

resetVolumeGuidanceProgress();
const volumeGuide = buildGuidanceFromOcrText({
  featureId: 'operationSupport',
  goalSummary: '電話の音量を調整したい',
  ocrText: 'ホーム 設定',
});
assert.match(volumeGuide.stepId, /^volume-/);
assert.doesNotMatch(volumeGuide.stepId, /^phone-/);
assert.equal(
  volumeGuide.voiceText,
  '着信音と書いてある下のバーをスライドすると音量の調整ができます',
);

const phoneStillPhone = buildGuidanceFromOcrText({
  featureId: 'operationSupport',
  goalSummary: '知らない電話番号を確認したい',
  ocrText: '着信履歴',
});
assert.match(phoneStillPhone.stepId, /^phone-/);
assert.doesNotMatch(phoneStillPhone.stepId, /^volume-/);

// Safety / textExplanation unchanged for volume-like OCR noise
const safety = buildGuidanceFromOcrText({
  featureId: 'safetyCheck',
  goalSummary: '怪しい電話',
  ocrText: '着信 090-1234-5678',
});
assert.match(safety.stageId || '', /safety/);
assert.doesNotMatch(safety.stepId, /^volume-/);

const textExplain = buildGuidanceFromOcrText({
  featureId: 'textExplanation',
  goalSummary: 'この文の意味',
  ocrText: '音量を変更しますか',
});
assert.doesNotMatch(textExplain.stepId, /^volume-/);

// Uninstall path still works and copy unchanged
assert.equal(looksLikeUninstallGoal('アプリを消したい'), true);
const uninstallJs = read('src/services/androidAssist/uninstallGuidance.ts');
assert.match(uninstallJs, /UNINSTALL_SHOW_APP_NOTIFY = '消したいアプリを表示'/);
assert.match(uninstallJs, /UNINSTALL_LONG_PRESS_NOTIFY = 'アイコンを長押し'/);
assert.match(uninstallJs, /UNINSTALL_CONFIRM_DELETE_NOTIFY = '削除項目を確認'/);
assert.match(
  uninstallJs,
  /ホーム画面かアプリ一覧を開いて、消したいアプリが見えるところまで進んでください/,
);
assert.match(uninstallJs, /ご自身で削除の項目を押してください/);

// Planner heuristic: volume-open → open_app
const plannerUrl = pathToFileURL(
  path.join(root, 'src/services/onDeviceAi/operationPlanner.ts'),
).href;
const { planOperationSupport, resetOperationPlannerSession } =
  await import(plannerUrl);
const plannerJs = read('src/services/onDeviceAi/operationPlanner.ts');
assert.match(plannerJs, /looksLikeVolumeGoal/);
assert.match(plannerJs, /Notification mode \/ volume: fixed TTS|Volume \/ ringtone: fixed minimal TTS/);
resetOperationPlannerSession();
const planned = await planOperationSupport({
  featureId: 'operationSupport',
  goalSummary: '電話の音量を調整したい',
  ocrText: 'ホーム',
});
assert.equal(planned.mode, 'demo');
assert.equal(planned.usedEngine, false);
assert.equal(planned.plan.actionKind, 'open_app');
assert.match(planned.plan.stepId, /^volume-/);
assert.equal(planned.plan.voiceText, VOLUME_MINIMAL_VOICE);

console.log('smoke-volume-sound-settings: ok');
console.log(
  'NOTE: Sound Settings Intent open is device-unverified in this Cloud Agent VM (no Android device / MediaProjection).',
);
