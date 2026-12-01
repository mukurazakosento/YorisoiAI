/**
 * Android MediaProjection 背面支援（端末内 OCR → 案内 → 通知/TTS）。
 *
 * Hard rules:
 * - Android EAS ビルドのみ。iOS / Web / Expo Go では不可を明示
 * - OCR 用ビットマップは永続化しない。セッション MP4 はアプリ領域のみ（外部 AI へ送らない）
 * - 勝手にタップ／送信／アンインストール／音量変更しない
 * - ネイティブ Llama 未接続時は mode: demo（live と偽らない）
 * - VirtualDisplay は1つのみ（OCR と MediaCodec 録画は同一ファンアウト）
 */
export type {
  AndroidAssistAvailability,
  AndroidAssistAvailabilityReason,
  AndroidAssistGuidance,
  AndroidAssistSessionPhase,
  AndroidAssistSessionState,
  StartAndroidAssistInput,
} from './types';

export { getAndroidAssistAvailability } from './availability';

export {
  buildGuidanceFromOcrText,
  hasClearSentConfirmation,
  looksLikeLinePhotoGoal,
  shouldAnnounceGuidanceStep,
  unreadableGuidanceStep,
} from './guidanceFromOcr';

export {
  UNINSTALL_CONSEQUENCE_VOICE,
  UNINSTALL_GOAL_SUMMARY,
  UNINSTALL_GO_HOME_STALL_TIMEOUT_MS,
  buildUninstallAntiLoopStep,
  buildUninstallGuidanceStep,
  looksLikeUninstallGoal,
  resetUninstallGuidanceProgress,
  uninstallAssistPollDelayMs,
} from './uninstallGuidance';

export {
  VOLUME_GOAL_SUMMARY,
  VOLUME_OPEN_NOTIFY,
  VOLUME_OPEN_VOICE,
  VOLUME_CALL_NOTIFY,
  VOLUME_CALL_VOICE,
  VOLUME_RINGTONE_NOTIFY,
  VOLUME_MEDIA_NOTIFY,
  VOLUME_GENERAL_NOTIFY,
  buildVolumeGuidanceStep,
  consumeVolumeSoundSettingsOpenRequest,
  looksLikeVolumeGoal,
  resetVolumeGuidanceProgress,
  resolveVolumeKind,
  volumeStepRequestsSoundSettingsOpen,
} from './volumeGuidance';
export type {
  VolumeGuidanceStep,
  VolumeKind,
  VolumeStageId,
} from './volumeGuidance';

export {
  NOTIFICATION_MODE_GOAL_SUMMARY,
  NOTIFICATION_MODE_OPEN_NOTIFY,
  NOTIFICATION_MODE_CHOOSE_NOTIFY,
  NOTIFICATION_MODE_DONE_NOTIFY,
  NOTIFICATION_MODE_VOICE,
  buildNotificationModeGuidanceStep,
  consumeNotificationModeSoundSettingsOpenRequest,
  looksLikeNotificationModeGoal,
  notificationModeStepRequestsSoundSettingsOpen,
  resetNotificationModeGuidanceProgress,
  wasNotificationModeSoundSettingsOpenRequested,
} from './notificationModeGuidance';
export type {
  NotificationModeGuidanceStep,
  NotificationModeStageId,
} from './notificationModeGuidance';

export {
  isVagueGuidanceText,
  rejectOrRewriteVagueGuidance,
  buildConcreteOpsStep,
  formatScrollInstruction,
  formatTapInstruction,
} from './concreteGuidance';

export {
  ASSIST_INTERVAL_MAX_MS,
  ASSIST_INTERVAL_MIN_MS,
  OPS_ASSIST_INTERVAL_MS,
  SAFETY_ASSIST_INTERVAL_MS,
  TEXT_EXPLAIN_ASSIST_INTERVAL_MS,
  assistIntervalForFeature,
  clampAssistIntervalMs,
} from './intervals';

export {
  containsSensitive,
  detectPopup,
  explainPopup,
  explainScreenText,
  isPopupStable,
  redactSecretsForPublicText,
  redactSecretsForVoice,
  requiredPopupStreak,
} from './popupDetect';
export type { PopupDetection, PopupExplainStep, PopupKind } from './popupDetect';

export { pickBestDialogText, resolveAssistGuidance } from './resolveGuidance';
export type { ResolveGuidanceInput, ResolveGuidanceResult } from './resolveGuidance';

export {
  applyOcrTextForTests,
  getAndroidAssistSessionState,
  pauseAndroidAssistSession,
  resetAndroidAssistSessionForTests,
  resumeAndroidAssistSession,
  startAndroidAssistSession,
  stopAndroidAssistSession,
  subscribeAndroidAssistSession,
} from './session';

// dialogAccessibility is imported directly by screens (lazy native require).
// Not re-exported here so Node smokes avoid pulling react-native.
