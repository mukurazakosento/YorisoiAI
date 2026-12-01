/**
 * 通知オンオフ／着信モード（サウンド・バイブ・サイレント）の操作支援。
 * 音量経路と同じく Sound Settings を Intent で一度開く（モードボタンの自動タップなし）。
 * TTS は MODE_VOICE 定型のみ。案内ステップ通知は無効（#42）。
 */

export type NotificationModeGuidanceStep = {
  stepId: string;
  stageId: NotificationModeStageId;
  displayText: string;
  voiceText: string;
  /** Heads-up body: short action-only ≤17. TTS uses voiceText. */
  notifyText: string;
  /** Native FGS should open ACTION_SOUND_SETTINGS once when true. */
  openSoundSettings: boolean;
};

export type NotificationModeStageId =
  | 'notify-mode-open'
  | 'notify-mode-choose'
  | 'notify-mode-done';

/** Canonical goal for demos / smokes. */
export const NOTIFICATION_MODE_GOAL_SUMMARY = '通知のオンオフを変えたい';

/** Notify ≤17 — settings opened / choose mode */
export const NOTIFICATION_MODE_OPEN_NOTIFY = '音設定を開きました';

export const NOTIFICATION_MODE_CHOOSE_NOTIFY = '音のモードを選ぶ';

export const NOTIFICATION_MODE_DONE_NOTIFY = '音のモードを確認';

/**
 * Fixed TTS for notification / ringer mode path.
 * Explains Sound / Vibrate / Silent — never auto-taps those buttons.
 */
export const NOTIFICATION_MODE_VOICE =
  'サウンドにすると通知音が鳴ります。バイブにすると、音は鳴らずスマホが振動します。サイレントにすると、音も振動もしません。この中から、ご自身の使いやすいものを選んでください。';

/** Session: whether Sound Settings open was already requested this assist run. */
let soundSettingsOpenRequested = false;

/**
 * Clear notification-mode session flags (new assist session).
 */
export function resetNotificationModeGuidanceProgress(): void {
  soundSettingsOpenRequested = false;
}

/**
 * True once per session until reset — call when goal matches notification/ringer mode
 * (FGS opens ACTION_SOUND_SETTINGS).
 */
export function consumeNotificationModeSoundSettingsOpenRequest(): boolean {
  if (soundSettingsOpenRequested) {
    return false;
  }
  soundSettingsOpenRequested = true;
  return true;
}

/** Test helper: whether open was already consumed. */
export function wasNotificationModeSoundSettingsOpenRequested(): boolean {
  return soundSettingsOpenRequested;
}

/**
 * Hint for native: this step expects Sound Settings to be opened (once).
 */
export function notificationModeStepRequestsSoundSettingsOpen(
  step: Pick<NotificationModeGuidanceStep, 'stageId' | 'stepId'>,
): boolean {
  return (
    step.stageId.startsWith('notify-mode') ||
    step.stepId.startsWith('notify-mode')
  );
}

/**
 * 目標文が通知オンオフ／着信モード（サウンド・バイブ・サイレント）か。
 * 音量スライダー調整や「LINEの通知が来ない」等のアプリ通知設定とは別に判定する。
 */
export function looksLikeNotificationModeGoal(goalNormalized: string): boolean {
  const g = goalNormalized.replace(/\s+/g, '').toLowerCase();
  if (!g) {
    return false;
  }
  // Explicit ringer / sound mode
  if (
    g.includes('マナーモード') ||
    g.includes('マナー') ||
    g.includes('サイレント') ||
    g.includes('silent') ||
    g.includes('バイブレーション') ||
    g.includes('バイブ') ||
    g.includes('vibrate') ||
    g.includes('vibration') ||
    g.includes('ringer') ||
    g.includes('着信モード') ||
    g.includes('サウンドモード') ||
    g.includes('音のモード') ||
    g.includes('鳴らないように') ||
    g.includes('振動だけ')
  ) {
    return true;
  }
  // 通知のオンオフ / 通知をオン・オフ（アプリ通知「届かない」は除外）
  if (
    g.includes('通知のオンオフ') ||
    g.includes('通知オンオフ') ||
    g.includes('notificationonoff') ||
    (g.includes('通知') &&
      (g.includes('オンオフ') ||
        g.includes('をオン') ||
        g.includes('をオフ') ||
        g.includes('オフに') ||
        g.includes('オンに') ||
        g.includes('を切') ||
        g.includes('切る') ||
        g.includes('止め') ||
        g.includes('止める')) &&
      !g.includes('届かない') &&
      !g.includes('来ない') &&
      !g.includes('こない'))
  ) {
    return true;
  }
  // 通知音のオン／オフ（音量スライダーは volume 経路）
  if (
    g.includes('通知音') &&
    (g.includes('オン') ||
      g.includes('オフ') ||
      g.includes('切') ||
      g.includes('止') ||
      g.includes('モード'))
  ) {
    return true;
  }
  return false;
}

/**
 * OCR に応じた通知モード案内の次の一手。モードボタンは自動で押さない。
 */
export function buildNotificationModeGuidanceStep(input: {
  goalNormalized: string;
  ocrNormalized: string;
  ocrRaw: string;
}): NotificationModeGuidanceStep {
  void input.goalNormalized;
  const o = input.ocrNormalized;

  if (looksLikeNotificationModeDone(o)) {
    return {
      ...notificationModeDoneStep(),
      openSoundSettings: !soundSettingsOpenRequested,
    };
  }

  if (looksLikeRingerModeScreen(o)) {
    return {
      ...notificationModeChooseStep(),
      openSoundSettings: !soundSettingsOpenRequested,
    };
  }

  return {
    ...notificationModeOpenStep(),
    openSoundSettings: true,
  };
}

function looksLikeRingerModeScreen(o: string): boolean {
  return (
    o.includes('サウンド') ||
    o.includes('sound') ||
    o.includes('バイブ') ||
    o.includes('vibrate') ||
    o.includes('サイレント') ||
    o.includes('silent') ||
    o.includes('マナー') ||
    o.includes('着信モード') ||
    o.includes('音と振動') ||
    o.includes('音とバイブ') ||
    (o.includes('音') && (o.includes('振動') || o.includes('モード')))
  );
}

function looksLikeNotificationModeDone(o: string): boolean {
  return (
    (o.includes('サウンド') ||
      o.includes('バイブ') ||
      o.includes('サイレント') ||
      o.includes('マナー')) &&
    (o.includes('完了') || o.includes('保存しました'))
  );
}

function notificationModeOpenStep(): Omit<
  NotificationModeGuidanceStep,
  'openSoundSettings'
> {
  return {
    stepId: 'notify-mode-open-settings',
    stageId: 'notify-mode-open',
    displayText:
      '音の設定画面です。サウンド・バイブ・サイレントから使いやすいものを選んでください。',
    voiceText: NOTIFICATION_MODE_VOICE,
    notifyText: NOTIFICATION_MODE_OPEN_NOTIFY,
  };
}

function notificationModeChooseStep(): Omit<
  NotificationModeGuidanceStep,
  'openSoundSettings'
> {
  return {
    stepId: 'notify-mode-choose',
    stageId: 'notify-mode-choose',
    displayText:
      '「サウンド」「バイブ」「サイレント」の中から、ご自身で選んでください。',
    voiceText: NOTIFICATION_MODE_VOICE,
    notifyText: NOTIFICATION_MODE_CHOOSE_NOTIFY,
  };
}

function notificationModeDoneStep(): Omit<
  NotificationModeGuidanceStep,
  'openSoundSettings'
> {
  return {
    stepId: 'notify-mode-done',
    stageId: 'notify-mode-done',
    displayText: '音のモードが希望どおりか確認してください。',
    voiceText: NOTIFICATION_MODE_VOICE,
    notifyText: NOTIFICATION_MODE_DONE_NOTIFY,
  };
}
