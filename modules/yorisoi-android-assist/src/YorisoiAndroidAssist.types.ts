export type AndroidAssistPhase =
  | 'idle'
  | 'running'
  | 'paused'
  | 'stopped'
  | 'error'
  | 'unsupported';

export type AndroidAssistNativeStatus = {
  phase: string;
  running: boolean;
  paused: boolean;
  frameCount: number;
  lastGuidance: string;
  lastStepId?: string;
  hasOcrText: boolean;
  /** True while MediaCodec MP4 is writing from the shared VirtualDisplay. */
  recording?: boolean;
  /** Absolute path of the current / last session MP4 (app storage). */
  lastRecordingPath?: string;
};

export type AndroidAssistPermissionResult = {
  granted: boolean;
  alreadyRunning?: boolean;
};

export type AndroidAssistStartOptions = {
  goalSummary: string;
  featureId: string;
  voiceEnabled?: boolean;
  intervalMs?: number;
  /**
   * Record MP4 from the same VirtualDisplay as OCR (default true).
   * Applies to ops and to safety / text-explain when they use MediaProjection.
   */
  recordSession?: boolean;
};

export type AndroidAssistPhaseEvent = {
  phase: string;
  detail?: string;
};

export type AndroidAssistFrameEvent = {
  frameCount: number;
  textLength: number;
  timestamp: number;
};

export type AndroidAssistOcrChangedEvent = {
  text: string;
  displayText: string;
  voiceText: string;
  /** Always "demo" until native Llama is connected. */
  mode: string;
  stepId: string;
  stageId?: string;
  timestamp: number;
};

export type AndroidAssistErrorEvent = {
  code: string;
  message: string;
};

export type AndroidAssistRecordingEvent = {
  active: boolean;
  path: string;
  detail?: string;
};

export type SafetyScreenPeekResult = {
  text: string;
  source: string;
  mode?: string;
  detail?: string;
};

export type YorisoiAndroidAssistNativeModule = {
  isSupported(): boolean;
  getStatus(): AndroidAssistNativeStatus;
  /** Optional AccessibilityService enabled for system permission dialog text. */
  isDialogAccessibilityEnabled?: () => boolean;
  openDialogAccessibilitySettings?: () => Promise<{ ok: boolean }>;
  /** Arm one-shot safety read after user chose phone / email. */
  armSafetyScreenRead?: (mode: string) => { ok: boolean; mode: string };
  disarmSafetyScreenRead?: () => { ok: boolean };
  isSafetyScreenReadArmed?: () => boolean;
  peekSafetyScreenText?: () => SafetyScreenPeekResult;
  requestPermission(): Promise<AndroidAssistPermissionResult>;
  startAssist(options: AndroidAssistStartOptions): Promise<{ ok: boolean; alreadyRunning?: boolean }>;
  pauseAssist(): Promise<{ ok: boolean }>;
  resumeAssist(): Promise<{ ok: boolean }>;
  stopAssist(): Promise<{ ok: boolean; detail?: string }>;
  addListener(
    eventName: 'onPhase',
    listener: (event: AndroidAssistPhaseEvent) => void,
  ): { remove: () => void };
  addListener(
    eventName: 'onFrame',
    listener: (event: AndroidAssistFrameEvent) => void,
  ): { remove: () => void };
  addListener(
    eventName: 'onOcrChanged',
    listener: (event: AndroidAssistOcrChangedEvent) => void,
  ): { remove: () => void };
  addListener(
    eventName: 'onError',
    listener: (event: AndroidAssistErrorEvent) => void,
  ): { remove: () => void };
  addListener(
    eventName: 'onRecording',
    listener: (event: AndroidAssistRecordingEvent) => void,
  ): { remove: () => void };
};
