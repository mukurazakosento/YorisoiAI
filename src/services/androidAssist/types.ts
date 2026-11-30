import type { FeatureId } from '../../types/navigation';

export type AndroidAssistAvailabilityReason =
  | 'ok'
  | 'not-android'
  | 'expo-go-or-missing-native'
  | 'web';

export type AndroidAssistAvailability = {
  available: boolean;
  reason: AndroidAssistAvailabilityReason;
  /** Short UI label */
  label: string;
  message: string;
};

export type AndroidAssistSessionPhase =
  | 'idle'
  | 'consent'
  | 'requesting'
  | 'running'
  | 'paused'
  | 'stopped'
  | 'unavailable'
  | 'error';

export type AndroidAssistGuidance = {
  stepId: string;
  /** Screen stage (e.g. line-friends, line-chat, wifi-list). */
  stageId?: string;
  displayText: string;
  voiceText: string;
  /** "live" only when on-device LLM probe succeeded and plan came from inference. */
  mode: 'demo' | 'offline' | 'live';
  ocrTextPreview: string;
  at: number;
};

export type AndroidAssistSessionState = {
  phase: AndroidAssistSessionPhase;
  featureId: FeatureId | null;
  goalSummary: string;
  availability: AndroidAssistAvailability;
  frameCount: number;
  lastGuidance: AndroidAssistGuidance | null;
  statusMessage: string | null;
  errorMessage: string | null;
  /** True while native MediaCodec is writing the session MP4. */
  recording: boolean;
  /** Absolute path of saved / in-progress MP4 under app storage (empty when none). */
  lastRecordingPath: string | null;
};

export type StartAndroidAssistInput = {
  featureId: FeatureId;
  goalSummary: string;
  voiceEnabled?: boolean;
  intervalMs?: number;
  /** Record MP4 with assist (default true on native MediaProjection sessions). */
  recordSession?: boolean;
};
