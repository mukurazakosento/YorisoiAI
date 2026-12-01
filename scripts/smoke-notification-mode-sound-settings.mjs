/**
 * Notification on/off / ringer mode ops: open Sound Settings Intent + MODE_VOICE TTS.
 * 使い方: npm run smoke:notification-mode-sound-settings
 *
 * Does NOT run on a device — Intent open is source-contract checked only.
 * Device-unverified: ACTION_SOUND_SETTINGS behavior varies by OEM.
 * Guidance step notifies stay disabled (#42). No auto-tap of mode buttons.
 * Volume short TTS must remain unchanged.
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

const MODE_VOICE =
  'サウンドにすると通知音が鳴ります。バイブにすると、音は鳴らずスマホが振動します。サイレントにすると、音も振動もしません。この中から、ご自身の使いやすいものを選んでください。';

const VOLUME_MINIMAL =
  '着信音と書いてある下のバーをスライドすると音量の調整ができます';

// --- Native source contracts ---
const modeKt = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistNotificationModeGuidance.kt',
);
assert.match(modeKt, /AssistVolumeGuidance\.openSoundSettings/);
assert.match(modeKt, /tryOpenSoundSettingsOnce/);
assert.match(modeKt, /looksLikeNotificationModeGoal/);
assert.match(modeKt, /OPEN_NOTIFY = "音設定を開きました"/);
assert.match(modeKt, /CHOOSE_NOTIFY = "音のモードを選ぶ"/);
assert.match(modeKt, /DONE_NOTIFY = "音のモードを確認"/);
assert.match(modeKt, /MODE_VOICE/);
assert.match(
  modeKt,
  /サウンドにすると通知音が鳴ります。バイブにすると、音は鳴らずスマホが振動します。サイレントにすると、音も振動もしません。この中から、ご自身の使いやすいものを選んでください。/,
);
// Absolute: no auto-tap mode / volume / purchase / send / call
assert.doesNotMatch(modeKt, /AudioManager|setRingerMode|setStreamVolume/);
assert.doesNotMatch(modeKt, /performGlobalAction|gestureDescription|dispatchGesture/);
assert.doesNotMatch(modeKt, /ACTION_CALL|ACTION_SEND|password|PASSWORD/);
assert.doesNotMatch(modeKt, /performClick|ACTION_CLICK/);

const volumeKt = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistVolumeGuidance.kt',
);
assert.match(volumeKt, /ACTION_SOUND_SETTINGS/);
assert.match(volumeKt, /MINIMAL_VOICE/);
assert.match(
  volumeKt,
  /着信音と書いてある下のバーをスライドすると音量の調整ができます/,
);
// Volume still excludes notification-mode goals
assert.match(volumeKt, /サウンドモード|通知のオンオフ|マナー/);

const fgs = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistForegroundService.kt',
);
assert.match(fgs, /AssistNotificationModeGuidance\.tryOpenSoundSettingsOnce/);
assert.match(fgs, /AssistNotificationModeGuidance\.looksLikeNotificationModeGoal/);
assert.match(fgs, /AssistNotificationModeGuidance\.isNotificationModeStep/);
assert.match(fgs, /AssistNotificationModeGuidance\.reset/);
assert.match(fgs, /AssistNotificationModeGuidance\.MODE_VOICE/);
assert.match(fgs, /AssistVolumeGuidance\.tryOpenSoundSettingsOnce/);
assert.match(fgs, /AssistVolumeGuidance\.MINIMAL_VOICE/);
// Guidance step notifies remain disabled (#42)
assert.doesNotMatch(fgs, /AssistNotifier\.showGuidance\s*\(/);
assert.doesNotMatch(fgs, /updateForeground\(\s*safeNotify/);

const rules = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistGuidanceRules.kt',
);
assert.match(rules, /AssistNotificationModeGuidance\.looksLikeNotificationModeGoal/);
assert.match(rules, /AssistNotificationModeGuidance\.buildStep/);
assert.match(rules, /AssistVolumeGuidance\.looksLikeVolumeGoal/);
const modeIdx = rules.indexOf(
  'AssistNotificationModeGuidance.looksLikeNotificationModeGoal',
);
const volumeIdx = rules.indexOf('AssistVolumeGuidance.looksLikeVolumeGoal');
const phoneIdx = rules.indexOf('looksLikePhoneGoal(goal)');
assert.ok(
  modeIdx > 0 && volumeIdx > modeIdx,
  'notification-mode goal must precede volume goal',
);
assert.ok(phoneIdx > volumeIdx, 'volume goal must precede phone goal');

const notifyCopy = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistNotifyCopy.kt',
);
assert.match(notifyCopy, /notify-mode-open/);
assert.match(notifyCopy, /AssistNotificationModeGuidance\.OPEN_NOTIFY/);
assert.match(notifyCopy, /AssistNotificationModeGuidance\.CHOOSE_NOTIFY/);

const plannerKt = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistOperationPlanner.kt',
);
assert.match(plannerKt, /AssistNotificationModeGuidance\.reset/);
assert.match(plannerKt, /AssistNotificationModeGuidance\.looksLikeNotificationModeGoal/);
assert.match(plannerKt, /AssistNotificationModeGuidance\.buildStep/);
const modePlanIdx = plannerKt.indexOf(
  'AssistNotificationModeGuidance.looksLikeNotificationModeGoal',
);
const volumePlanIdx = plannerKt.indexOf('AssistVolumeGuidance.looksLikeVolumeGoal');
const llmIdx = plannerKt.indexOf('AssistLlmBridge.isReady()');
assert.ok(
  modePlanIdx > 0 && volumePlanIdx > modePlanIdx && llmIdx > volumePlanIdx,
  'notification-mode then volume must short-circuit before LLM plan',
);

// --- JS module behavior ---
const modeUrl = pathToFileURL(
  path.join(root, 'src/services/androidAssist/notificationModeGuidance.ts'),
).href;
const {
  NOTIFICATION_MODE_GOAL_SUMMARY,
  NOTIFICATION_MODE_OPEN_NOTIFY,
  NOTIFICATION_MODE_CHOOSE_NOTIFY,
  NOTIFICATION_MODE_DONE_NOTIFY,
  NOTIFICATION_MODE_VOICE,
  looksLikeNotificationModeGoal,
  buildNotificationModeGuidanceStep,
  resetNotificationModeGuidanceProgress,
  consumeNotificationModeSoundSettingsOpenRequest,
  wasNotificationModeSoundSettingsOpenRequested,
  notificationModeStepRequestsSoundSettingsOpen,
} = await import(modeUrl);

assert.equal(NOTIFICATION_MODE_VOICE, MODE_VOICE);
assert.equal(looksLikeNotificationModeGoal('通知のオンオフを変えたい'), true);
assert.equal(looksLikeNotificationModeGoal(NOTIFICATION_MODE_GOAL_SUMMARY), true);
assert.equal(looksLikeNotificationModeGoal('通知をオフにしたい'), true);
assert.equal(looksLikeNotificationModeGoal('マナーモードにしたい'), true);
assert.equal(looksLikeNotificationModeGoal('サイレントにしたい'), true);
assert.equal(looksLikeNotificationModeGoal('バイブにしたい'), true);
assert.equal(looksLikeNotificationModeGoal('ringer mode'), true);
assert.equal(looksLikeNotificationModeGoal('着信モードを変えたい'), true);
assert.equal(looksLikeNotificationModeGoal('通知音をオフにしたい'), true);
// Must NOT steal volume / app-notify / phone paths
assert.equal(looksLikeNotificationModeGoal('電話の音量を調整したい'), false);
assert.equal(looksLikeNotificationModeGoal('音量を大きくしたい'), false);
assert.equal(looksLikeNotificationModeGoal('LINEの通知が来ない'), false);
assert.equal(looksLikeNotificationModeGoal('通知設定を変えたい'), false);
assert.equal(looksLikeNotificationModeGoal('知らない電話番号を確認したい'), false);
assert.equal(looksLikeNotificationModeGoal('アプリをアンインストールしたい'), false);

assertNotifyLen('OPEN', NOTIFICATION_MODE_OPEN_NOTIFY);
assertNotifyLen('CHOOSE', NOTIFICATION_MODE_CHOOSE_NOTIFY);
assertNotifyLen('DONE', NOTIFICATION_MODE_DONE_NOTIFY);

resetNotificationModeGuidanceProgress();
const openStep = buildNotificationModeGuidanceStep({
  goalNormalized: '通知のオンオフを変えたい',
  ocrNormalized: 'ホーム',
  ocrRaw: 'ホーム',
});
assert.equal(openStep.stepId, 'notify-mode-open-settings');
assert.equal(openStep.stageId, 'notify-mode-open');
assert.equal(openStep.notifyText, NOTIFICATION_MODE_OPEN_NOTIFY);
assert.equal(openStep.voiceText, MODE_VOICE);
assert.equal(openStep.openSoundSettings, true);
assert.ok(notificationModeStepRequestsSoundSettingsOpen(openStep));

const chooseStep = buildNotificationModeGuidanceStep({
  goalNormalized: '通知のオンオフを変えたい',
  ocrNormalized: '音と振動 サウンド バイブ サイレント',
  ocrRaw: '音と振動 サウンド バイブ サイレント',
});
assert.equal(chooseStep.stepId, 'notify-mode-choose');
assert.equal(chooseStep.stageId, 'notify-mode-choose');
assert.equal(chooseStep.notifyText, NOTIFICATION_MODE_CHOOSE_NOTIFY);
assert.equal(chooseStep.voiceText, MODE_VOICE);

resetNotificationModeGuidanceProgress();
assert.equal(wasNotificationModeSoundSettingsOpenRequested(), false);
assert.equal(consumeNotificationModeSoundSettingsOpenRequest(), true);
assert.equal(wasNotificationModeSoundSettingsOpenRequested(), true);
assert.equal(consumeNotificationModeSoundSettingsOpenRequest(), false);

// --- Volume TTS unchanged ---
const volumeUrl = pathToFileURL(
  path.join(root, 'src/services/androidAssist/volumeGuidance.ts'),
).href;
const {
  VOLUME_MINIMAL_VOICE,
  looksLikeVolumeGoal,
  buildVolumeGuidanceStep,
  resetVolumeGuidanceProgress,
} = await import(volumeUrl);
assert.equal(VOLUME_MINIMAL_VOICE, VOLUME_MINIMAL);
assert.equal(looksLikeVolumeGoal('電話の音量を調整したい'), true);
assert.equal(looksLikeVolumeGoal('通知のオンオフを変えたい'), false);
assert.equal(looksLikeVolumeGoal('マナーモードにしたい'), false);
assert.equal(looksLikeVolumeGoal('サウンドモード'), false);

resetVolumeGuidanceProgress();
const volumeGuideStep = buildVolumeGuidanceStep({
  goalNormalized: '電話の音量を調整したい',
  ocrNormalized: 'ホーム',
  ocrRaw: 'ホーム',
});
assert.equal(volumeGuideStep.voiceText, VOLUME_MINIMAL);

// --- guidanceFromOcr routing ---
const assistUrl = pathToFileURL(
  path.join(root, 'src/services/androidAssist/index.ts'),
).href;
const { buildGuidanceFromOcrText } = await import(assistUrl);

resetNotificationModeGuidanceProgress();
const modeGuide = buildGuidanceFromOcrText({
  featureId: 'operationSupport',
  goalSummary: '通知のオンオフを変えたい',
  ocrText: 'ホーム 設定',
});
assert.match(modeGuide.stepId, /^notify-mode-/);
assert.doesNotMatch(modeGuide.stepId, /^volume-/);
assert.doesNotMatch(modeGuide.stepId, /^settings-/);
assert.equal(modeGuide.voiceText, MODE_VOICE);

const silentGuide = buildGuidanceFromOcrText({
  featureId: 'operationSupport',
  goalSummary: 'サイレントにしたい',
  ocrText: 'サウンド バイブ サイレント',
});
assert.equal(silentGuide.stepId, 'notify-mode-choose');
assert.equal(silentGuide.voiceText, MODE_VOICE);

resetVolumeGuidanceProgress();
const volumeGuide = buildGuidanceFromOcrText({
  featureId: 'operationSupport',
  goalSummary: '電話の音量を調整したい',
  ocrText: 'ホーム 設定',
});
assert.match(volumeGuide.stepId, /^volume-/);
assert.equal(volumeGuide.voiceText, VOLUME_MINIMAL);

// App notification settings still settings path (not Sound Settings mode path)
const lineNotify = buildGuidanceFromOcrText({
  featureId: 'operationSupport',
  goalSummary: 'LINEの通知が来ない',
  ocrText: '設定 通知',
});
assert.ok(
  lineNotify.stepId === 'ask-clarify' || lineNotify.stepId.startsWith('settings-'),
);
assert.doesNotMatch(lineNotify.stepId, /^notify-mode-/);

const notifySettings = buildGuidanceFromOcrText({
  featureId: 'operationSupport',
  goalSummary: '通知設定を変えたい',
  ocrText: '設定 ネットワークとインターネット アプリ 電池',
});
assert.match(notifySettings.stepId, /scroll|settings/);
assert.doesNotMatch(notifySettings.stepId, /^notify-mode-/);

// --- Planner heuristic ---
const plannerUrl = pathToFileURL(
  path.join(root, 'src/services/onDeviceAi/operationPlanner.ts'),
).href;
const { planOperationSupport, resetOperationPlannerSession } =
  await import(plannerUrl);
const plannerJs = read('src/services/onDeviceAi/operationPlanner.ts');
assert.match(plannerJs, /looksLikeNotificationModeGoal/);
assert.match(plannerJs, /looksLikeVolumeGoal/);

resetOperationPlannerSession();
const plannedMode = await planOperationSupport({
  featureId: 'operationSupport',
  goalSummary: '通知のオンオフを変えたい',
  ocrText: 'ホーム',
});
assert.equal(plannedMode.mode, 'demo');
assert.equal(plannedMode.usedEngine, false);
assert.equal(plannedMode.plan.actionKind, 'open_app');
assert.match(plannedMode.plan.stepId, /^notify-mode-/);
assert.equal(plannedMode.plan.voiceText, MODE_VOICE);

resetOperationPlannerSession();
const plannedVolume = await planOperationSupport({
  featureId: 'operationSupport',
  goalSummary: '電話の音量を調整したい',
  ocrText: 'ホーム',
});
assert.equal(plannedVolume.plan.voiceText, VOLUME_MINIMAL);
assert.match(plannedVolume.plan.stepId, /^volume-/);

// SupportSession clamps both voices
const supportSession = read('src/screens/SupportSessionScreen.tsx');
assert.match(supportSession, /NOTIFICATION_MODE_VOICE/);
assert.match(supportSession, /looksLikeNotificationModeGoal/);
assert.match(supportSession, /VOLUME_MINIMAL_VOICE/);
assert.match(supportSession, /looksLikeVolumeGoal/);
assert.doesNotMatch(supportSession, /presentInstructionNotification/);

console.log('smoke-notification-mode-sound-settings: ok');
console.log(
  'NOTE: Sound Settings Intent open is device-unverified in this Cloud Agent VM (no Android device / MediaProjection).',
);
