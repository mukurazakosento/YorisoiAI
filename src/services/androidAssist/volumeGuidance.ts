/**
 * 音量／着信音／通話音量の操作支援。
 * 端末側では Sound Settings を Intent で開く（自動で音量変更・スライダー操作はしない）。
 * TTS は必要最低限の1文（VOLUME_MINIMAL_VOICE）のみ。案内ステップ通知は無効。
 */

export type VolumeKind = 'call' | 'ringtone' | 'media' | 'general';

export type VolumeGuidanceStep = {
  stepId: string;
  stageId: VolumeStageId;
  displayText: string;
  voiceText: string;
  /** Heads-up body: short action-only ≤17. TTS uses voiceText. */
  notifyText: string;
  /** Native FGS should open ACTION_SOUND_SETTINGS once when true. */
  openSoundSettings: boolean;
  volumeKind: VolumeKind;
};

export type VolumeStageId =
  | 'volume-open'
  | 'volume-slider'
  | 'volume-done';

/** Canonical goal for demos / smokes. */
export const VOLUME_GOAL_SUMMARY = '電話の音量を調整したい';

/** Notify ≤17 — settings opened / look at sliders */
export const VOLUME_OPEN_NOTIFY = '音設定を開きました';

/**
 * Minimal volume-path TTS (必要最低限). One short line for open/slider/done.
 * No auto volume change / slider tap.
 */
export const VOLUME_MINIMAL_VOICE =
  '着信音と書いてある下のバーをスライドすると音量の調整ができます';

export const VOLUME_OPEN_VOICE = VOLUME_MINIMAL_VOICE;

export const VOLUME_CALL_NOTIFY = '通話の音量を調整';
export const VOLUME_CALL_VOICE = VOLUME_MINIMAL_VOICE;

export const VOLUME_RINGTONE_NOTIFY = '着信音の音量を調整';
export const VOLUME_RINGTONE_VOICE = VOLUME_MINIMAL_VOICE;

export const VOLUME_MEDIA_NOTIFY = 'メディア音量を調整';
export const VOLUME_MEDIA_VOICE = VOLUME_MINIMAL_VOICE;

export const VOLUME_GENERAL_NOTIFY = '音量スライダーを動かす';
export const VOLUME_GENERAL_VOICE = VOLUME_MINIMAL_VOICE;

export const VOLUME_DONE_NOTIFY = '音量を確認';
export const VOLUME_DONE_VOICE = VOLUME_MINIMAL_VOICE;

/** Session: whether Sound Settings open was already requested this assist run. */
let soundSettingsOpenRequested = false;

/**
 * Clear volume session flags (new assist session).
 */
export function resetVolumeGuidanceProgress(): void {
  soundSettingsOpenRequested = false;
}

/**
 * True once per session until reset — call from native/JS assist start path
 * when the goal matches volume intent (FGS opens ACTION_SOUND_SETTINGS).
 */
export function consumeVolumeSoundSettingsOpenRequest(): boolean {
  if (soundSettingsOpenRequested) {
    return false;
  }
  soundSettingsOpenRequested = true;
  return true;
}

/** Test helper: whether open was already consumed. */
export function wasVolumeSoundSettingsOpenRequested(): boolean {
  return soundSettingsOpenRequested;
}

/**
 * Hint for native: this step expects Sound Settings to be opened (once).
 * Does not mutate session state — use [consumeVolumeSoundSettingsOpenRequest] at open time.
 */
export function volumeStepRequestsSoundSettingsOpen(
  step: Pick<VolumeGuidanceStep, 'stageId' | 'stepId'>,
): boolean {
  return (
    step.stageId.startsWith('volume') || step.stepId.startsWith('volume')
  );
}

/**
 * 目標文が音量／着信音／通話音量の調整か。
 * 「電話番号を確認」など安全性・電話アプリ案内とは別に判定する。
 * 通知オンオフ／着信モード（サウンド・バイブ・サイレント）は notificationMode 経路へ。
 */
export function looksLikeVolumeGoal(goalNormalized: string): boolean {
  const g = goalNormalized.replace(/\s+/g, '').toLowerCase();
  if (!g) {
    return false;
  }
  // Ringer / notification mode is a sibling Sound Settings path (not volume sliders).
  // Lazy import avoided: call site checks notification mode first; still exclude here.
  if (
    g.includes('マナー') ||
    g.includes('サイレント') ||
    g.includes('silent') ||
    g.includes('バイブ') ||
    g.includes('vibrate') ||
    g.includes('vibration') ||
    g.includes('ringer') ||
    g.includes('着信モード') ||
    g.includes('サウンドモード') ||
    g.includes('音のモード') ||
    g.includes('通知のオンオフ') ||
    g.includes('通知オンオフ') ||
    (g.includes('通知') &&
      (g.includes('をオン') ||
        g.includes('をオフ') ||
        g.includes('オフに') ||
        g.includes('オンに') ||
        g.includes('オンオフ')))
  ) {
    return false;
  }
  // Explicit volume / ringtone / sound keywords
  if (
    g.includes('音量') ||
    g.includes('volume') ||
    g.includes('ringtone') ||
    g.includes('着信音') ||
    g.includes('着信メロディ') ||
    g.includes('着信メロディー') ||
    g.includes('サウンド') ||
    g.includes('sound') ||
    g.includes('ボリューム') ||
    g.includes('呼び鈴') ||
    g.includes('ベルの音')
  ) {
    return true;
  }
  // 音を大きく／小さく／調整／上げる／下げる（音楽アプリ操作は除外しにくいが音量意図として扱う）
  if (
    g.includes('音') &&
    (g.includes('調整') ||
      g.includes('大きく') ||
      g.includes('小さく') ||
      g.includes('上げ') ||
      g.includes('下げ') ||
      g.includes('大きい') ||
      g.includes('小さい') ||
      g.includes('聞こえない') ||
      g.includes('うるさい'))
  ) {
    return true;
  }
  // 電話／通話／着信 + 音（番号確認・発信は除外）
  if (
    (g.includes('電話') || g.includes('通話') || g.includes('着信')) &&
    (g.includes('音') || g.includes('ボリューム') || g.includes('volume')) &&
    !g.includes('番号') &&
    !g.includes('かけ') &&
    !g.includes('発信') &&
    !g.includes('履歴')
  ) {
    return true;
  }
  return false;
}

/**
 * Resolve which volume slider family the goal likely needs.
 */
export function resolveVolumeKind(goalNormalized: string): VolumeKind {
  const g = goalNormalized.replace(/\s+/g, '').toLowerCase();
  if (
    g.includes('着信音') ||
    g.includes('ringtone') ||
    g.includes('着信メロディ') ||
    g.includes('着信メロディー') ||
    g.includes('呼び鈴') ||
    g.includes('ベル')
  ) {
    return 'ringtone';
  }
  if (
    g.includes('メディア') ||
    g.includes('media') ||
    g.includes('音楽') ||
    g.includes('動画') ||
    g.includes('youtube') ||
    g.includes('ユーチューブ')
  ) {
    return 'media';
  }
  if (
    g.includes('通話') ||
    g.includes('電話') ||
    g.includes('call') ||
    (g.includes('着信') && !g.includes('着信音') && !g.includes('着信メロ'))
  ) {
    return 'call';
  }
  return 'general';
}

/**
 * OCR に応じた音量案内の次の一手。自動でスライダーは動かさない。
 */
export function buildVolumeGuidanceStep(input: {
  goalNormalized: string;
  ocrNormalized: string;
  ocrRaw: string;
}): VolumeGuidanceStep {
  const kind = resolveVolumeKind(input.goalNormalized);
  const o = input.ocrNormalized;

  if (looksLikeVolumeDone(o)) {
    return {
      ...volumeDoneStep(),
      openSoundSettings: !soundSettingsOpenRequested,
      volumeKind: kind,
    };
  }

  if (looksLikeSoundSettingsScreen(o) || looksLikeVolumeSliderLabels(o)) {
    return {
      ...volumeSliderStep(kind, input.ocrRaw, o),
      openSoundSettings: !soundSettingsOpenRequested,
      volumeKind: kind,
    };
  }

  // Just opened / not yet on sound UI — guide after Intent open.
  return {
    ...volumeOpenStep(kind),
    openSoundSettings: true,
    volumeKind: kind,
  };
}

function looksLikeSoundSettingsScreen(o: string): boolean {
  return (
    o.includes('音') ||
    o.includes('サウンド') ||
    o.includes('sound') ||
    o.includes('着信音') ||
    o.includes('メディア') ||
    o.includes('アラーム') ||
    o.includes('マナーモード') ||
    o.includes('サイレント') ||
    o.includes('バイブ') ||
    o.includes('通知音') ||
    o.includes('音量')
  );
}

function looksLikeVolumeSliderLabels(o: string): boolean {
  return (
    o.includes('通話') ||
    o.includes('着信中') ||
    o.includes('メディア') ||
    o.includes('音楽') ||
    o.includes('アラーム') ||
    o.includes('着信音') ||
    o.includes('リング')
  );
}

function looksLikeVolumeDone(o: string): boolean {
  // Soft done cue only — never claim we changed volume.
  return (
    (o.includes('音量') || o.includes('着信音') || o.includes('メディア')) &&
    (o.includes('完了') || o.includes('保存しました'))
  );
}

function volumeOpenStep(kind: VolumeKind): Omit<
  VolumeGuidanceStep,
  'openSoundSettings' | 'volumeKind'
> {
  const label =
    kind === 'call'
      ? '通話'
      : kind === 'ringtone'
        ? '着信音'
        : kind === 'media'
          ? 'メディア'
          : '音量';
  return {
    stepId: 'volume-open-settings',
    stageId: 'volume-open',
    // Avoid 「設定を開」 phrasing — concreteGuidance treats bare 設定を開 as vague.
    displayText: `音量の画面です。「${label}」のスライダーを動かしてください。`,
    voiceText: VOLUME_OPEN_VOICE,
    notifyText: VOLUME_OPEN_NOTIFY,
  };
}

function volumeSliderStep(
  kind: VolumeKind,
  raw: string,
  o: string,
): Omit<VolumeGuidanceStep, 'openSoundSettings' | 'volumeKind'> {
  void raw;
  void o;
  switch (kind) {
    case 'call':
      return {
        stepId: 'volume-slider-call',
        stageId: 'volume-slider',
        displayText: '「通話」の音量スライダーを動かしてください。',
        voiceText: VOLUME_CALL_VOICE,
        notifyText: VOLUME_CALL_NOTIFY,
      };
    case 'ringtone':
      return {
        stepId: 'volume-slider-ringtone',
        stageId: 'volume-slider',
        displayText: '「着信音」のスライダーを動かしてください。',
        voiceText: VOLUME_RINGTONE_VOICE,
        notifyText: VOLUME_RINGTONE_NOTIFY,
      };
    case 'media':
      return {
        stepId: 'volume-slider-media',
        stageId: 'volume-slider',
        displayText: '「メディア」の音量スライダーを動かしてください。',
        voiceText: VOLUME_MEDIA_VOICE,
        notifyText: VOLUME_MEDIA_NOTIFY,
      };
    default:
      return {
        stepId: 'volume-slider-general',
        stageId: 'volume-slider',
        displayText: '直したい音量のスライダーを動かしてください。',
        voiceText: VOLUME_GENERAL_VOICE,
        notifyText: VOLUME_GENERAL_NOTIFY,
      };
  }
}

function volumeDoneStep(): Omit<
  VolumeGuidanceStep,
  'openSoundSettings' | 'volumeKind'
> {
  return {
    stepId: 'volume-done',
    stageId: 'volume-done',
    displayText: '音量が希望どおりか確認してください。',
    voiceText: VOLUME_DONE_VOICE,
    notifyText: VOLUME_DONE_NOTIFY,
  };
}
