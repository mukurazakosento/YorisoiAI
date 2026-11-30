/**
 * MediaProjection stream-split: one VirtualDisplay → OCR + MediaCodec MP4.
 * 使い方: npm run smoke:assist-screen-record
 *
 * 実機／Kotlin コンパイル／エンコード品質は検証しない（device-unverified）。
 * ソースと JS 境界の正直さを断言する。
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
assert.match(pkg.scripts['smoke:assist-screen-record'], /smoke-assist-screen-record/);

const service = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistForegroundService.kt',
);
assert.match(service, /AssistFrameFanout/);
assert.match(service, /AssistMp4Recorder/);
assert.match(service, /EXTRA_RECORD/);
assert.match(service, /createVirtualDisplay/);
assert.match(service, /fanout\.virtualDisplaySurface/);
assert.match(service, /stopSessionRecording/);
assert.match(service, /showRecordingSaved/);
// One VD only — never a second createVirtualDisplay for recording.
assert.equal(
  (service.match(/createVirtualDisplay\(/g) || []).length,
  1,
  'must keep a single VirtualDisplay',
);
assert.doesNotMatch(service, /dispatchGesture|performGlobalAction|ACTION_CLICK/);
assert.doesNotMatch(service, /BOOT_COMPLETED|RECEIVE_BOOT/);
assert.doesNotMatch(service, /ADJUST_RAISE|STREAM_MUSIC|setStreamVolume/);

const fanout = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistFrameFanout.kt',
);
assert.match(fanout, /ImageReader/);
assert.match(fanout, /virtualDisplaySurface/);
assert.match(fanout, /attachRecorder/);
assert.match(fanout, /takeLatestBitmapForOcr/);
assert.match(fanout, /offerBitmap/);
assert.match(fanout, /single VirtualDisplay|One VirtualDisplay|one VirtualDisplay/i);

const recorder = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistMp4Recorder.kt',
);
assert.match(recorder, /MediaCodec/);
assert.match(recorder, /MediaMuxer/);
assert.match(recorder, /createInputSurface/);
assert.match(recorder, /COLOR_FormatSurface/);
assert.match(recorder, /video\/avc|MIME/);
assert.doesNotMatch(recorder, /createVirtualDisplay/);

const notifier = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/AssistNotifier.kt',
);
assert.match(notifier, /showRecordingSaved/);
assert.match(notifier, /VISIBILITY_PRIVATE/);
assert.match(notifier, /ACTION_SEND/);
assert.match(notifier, /video\/mp4/);
assert.match(notifier, /yorisoi\.assist\.fileprovider/);
// Kotlin: Java statics are not inherited — must call FileProvider.getUriForFile (not subclass).
assert.match(notifier, /FileProvider\.getUriForFile/);
assert.doesNotMatch(notifier, /AssistRecordingFileProvider\.getUriForFile/);

const moduleKt = read(
  'modules/yorisoi-android-assist/android/src/main/java/expo/modules/yorisoiandroidassist/YorisoiAndroidAssistModule.kt',
);
assert.match(moduleKt, /onRecording/);
assert.match(moduleKt, /emitRecording/);
assert.match(moduleKt, /EXTRA_RECORD|recordSession/);
assert.match(moduleKt, /recording.*AssistForegroundService\.recording|AssistForegroundService\.recording/);

const plugin = read('modules/yorisoi-android-assist/app.plugin.js');
assert.match(plugin, /AssistRecordingFileProvider/);
assert.match(plugin, /yorisoi_assist_file_paths/);
assert.doesNotMatch(plugin, /BOOT_COMPLETED/);

const pathsXml = read(
  'modules/yorisoi-android-assist/android/src/main/res/xml/yorisoi_assist_file_paths.xml',
);
assert.match(pathsXml, /external-files-path/);
assert.match(pathsXml, /Movies/);

const types = read('modules/yorisoi-android-assist/src/YorisoiAndroidAssist.types.ts');
assert.match(types, /recordSession/);
assert.match(types, /AndroidAssistRecordingEvent/);
assert.match(types, /onRecording/);

const nativeIndex = read('modules/yorisoi-android-assist/src/index.ts');
assert.match(nativeIndex, /subscribeAndroidAssistRecording/);

const session = read('src/services/androidAssist/session.ts');
assert.match(session, /subscribeAndroidAssistRecording/);
assert.match(session, /recordSession/);
assert.match(session, /recording:/);

const support = read('src/screens/SupportSessionScreen.tsx');
assert.doesNotMatch(support, /\bScrollView\b/);
assert.match(support, /録画中/);
assert.match(support, /androidAssist\.recording/);

const agents = read('AGENTS.md');
assert.match(agents, /AssistFrameFanout|MediaCodec|セッション MP4|stream-split|同一.*VirtualDisplay|1つ/);

const readme = read('README.md');
assert.match(readme, /smoke:assist-screen-record|MediaCodec|VirtualDisplay.*録画|録画.*VirtualDisplay/);
assert.match(readme, /実機未検証|device-unverified|未検証/);

// Runtime: Node では native 無し → recording false
const assistUrl = pathToFileURL(
  path.join(root, 'src/services/androidAssist/index.ts'),
).href;
const {
  getAndroidAssistSessionState,
  resetAndroidAssistSessionForTests,
} = await import(assistUrl);
resetAndroidAssistSessionForTests();
const state = getAndroidAssistSessionState();
assert.equal(state.recording, false);
assert.equal(state.lastRecordingPath, null);

console.log('smoke-assist-screen-record: OK (device-unverified for MediaCodec/MP4)');
