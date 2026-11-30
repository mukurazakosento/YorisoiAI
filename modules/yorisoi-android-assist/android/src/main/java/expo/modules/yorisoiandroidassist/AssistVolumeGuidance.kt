package expo.modules.yorisoiandroidassist

import android.content.Context
import android.content.Intent
import android.provider.Settings

/**
 * Volume / ringtone / call-volume ops guidance (mirrors JS volumeGuidance.ts).
 * Opens Sound Settings via public Intent only — never auto-changes volume,
 * never auto-taps sliders, never auto-confirms.
 */
object AssistVolumeGuidance {
  const val GOAL_SUMMARY = "電話の音量を調整したい"

  const val OPEN_NOTIFY = "音設定を開きました"
  const val OPEN_VOICE =
    "音量の画面を出しました。音量は自動では変えません。通話・着信音・メディアなどのスライダーを、ご自身で動かしてください。"

  const val CALL_NOTIFY = "通話の音量を調整"
  const val CALL_VOICE =
    "「通話」や「着信中の音量」のスライダーを探して、指で左右に動かしてください。代わりには動かしません。"

  const val RINGTONE_NOTIFY = "着信音の音量を調整"
  const val RINGTONE_VOICE =
    "「着信音」や「着信メロディ」のスライダーを探して、指で左右に動かしてください。代わりには動かしません。"

  const val MEDIA_NOTIFY = "メディア音量を調整"
  const val MEDIA_VOICE =
    "「メディア」や「音楽」のスライダーを探して、指で左右に動かしてください。代わりには動かしません。"

  const val GENERAL_NOTIFY = "音量スライダーを動かす"
  const val GENERAL_VOICE =
    "音量のスライダーを探して、指で左右に動かしてください。通話・着信音・メディアなど、直したい行を選んでください。代わりには動かしません。"

  const val DONE_NOTIFY = "音量を確認"
  const val DONE_VOICE =
    "音量が希望どおりか確認してください。よければ支援を終了して大丈夫です。代わりには変更しません。"

  @Volatile private var soundSettingsOpened = false

  fun reset() {
    soundSettingsOpened = false
  }

  fun looksLikeVolumeGoal(goalNormalized: String): Boolean {
    val g = goalNormalized.replace("\\s+".toRegex(), "").lowercase()
    if (g.isEmpty()) return false
    if (
      g.contains("音量") ||
      g.contains("volume") ||
      g.contains("ringtone") ||
      g.contains("着信音") ||
      g.contains("着信メロディ") ||
      g.contains("着信メロディー") ||
      g.contains("サウンド") ||
      g.contains("sound") ||
      g.contains("ボリューム") ||
      g.contains("呼び鈴") ||
      g.contains("ベルの音")
    ) {
      return true
    }
    if (
      g.contains("音") &&
      (
        g.contains("調整") ||
          g.contains("大きく") ||
          g.contains("小さく") ||
          g.contains("上げ") ||
          g.contains("下げ") ||
          g.contains("大きい") ||
          g.contains("小さい") ||
          g.contains("聞こえない") ||
          g.contains("うるさい")
      )
    ) {
      return true
    }
    if (
      (g.contains("電話") || g.contains("通話") || g.contains("着信")) &&
      (g.contains("音") || g.contains("ボリューム") || g.contains("volume")) &&
      !g.contains("番号") &&
      !g.contains("かけ") &&
      !g.contains("発信") &&
      !g.contains("履歴")
    ) {
      return true
    }
    return false
  }

  enum class VolumeKind {
    CALL,
    RINGTONE,
    MEDIA,
    GENERAL,
  }

  fun resolveVolumeKind(goalNormalized: String): VolumeKind {
    val g = goalNormalized.replace("\\s+".toRegex(), "").lowercase()
    if (
      g.contains("着信音") ||
      g.contains("ringtone") ||
      g.contains("着信メロディ") ||
      g.contains("着信メロディー") ||
      g.contains("呼び鈴") ||
      g.contains("ベル")
    ) {
      return VolumeKind.RINGTONE
    }
    if (
      g.contains("メディア") ||
      g.contains("media") ||
      g.contains("音楽") ||
      g.contains("動画") ||
      g.contains("youtube") ||
      g.contains("ユーチューブ")
    ) {
      return VolumeKind.MEDIA
    }
    if (
      g.contains("通話") ||
      g.contains("電話") ||
      g.contains("call") ||
      (g.contains("着信") && !g.contains("着信音") && !g.contains("着信メロ"))
    ) {
      return VolumeKind.CALL
    }
    return VolumeKind.GENERAL
  }

  fun buildStep(
    goalNormalized: String,
    ocrNormalized: String,
    ocrRaw: String,
  ): AssistGuidanceRules.Step {
    val kind = resolveVolumeKind(goalNormalized)
    val o = ocrNormalized
    if (looksLikeVolumeDone(o)) {
      return doneStep()
    }
    if (looksLikeSoundSettingsScreen(o) || looksLikeVolumeSliderLabels(o)) {
      return sliderStep(kind)
    }
    return openStep(kind)
  }

  /**
   * Open Sound Settings once per session via public Intent.
   * Never adjusts volume / taps sliders. Returns true if an activity was started.
   */
  fun tryOpenSoundSettingsOnce(context: Context): Boolean {
    if (soundSettingsOpened) {
      return false
    }
    val opened = openSoundSettings(context)
    if (opened) {
      soundSettingsOpened = true
    }
    return opened
  }

  /**
   * Prefer [Settings.ACTION_SOUND_SETTINGS]; fall back to general Settings.
   * OEM shells may remap Sound Settings — still a public Intent, no private APIs.
   */
  fun openSoundSettings(context: Context): Boolean {
    val sound =
      Intent(Settings.ACTION_SOUND_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
    return try {
      context.startActivity(sound)
      true
    } catch (_: Exception) {
      try {
        val general =
          Intent(Settings.ACTION_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        context.startActivity(general)
        true
      } catch (_: Exception) {
        false
      }
    }
  }

  /** True when step/stage is volume ops (FGS may open Sound Settings). */
  fun isVolumeStep(step: AssistGuidanceRules.Step): Boolean {
    return step.stepId.startsWith("volume") || step.stageId.startsWith("volume")
  }

  private fun looksLikeSoundSettingsScreen(o: String): Boolean {
    return o.contains("音") ||
      o.contains("サウンド") ||
      o.contains("sound") ||
      o.contains("着信音") ||
      o.contains("メディア") ||
      o.contains("アラーム") ||
      o.contains("マナーモード") ||
      o.contains("サイレント") ||
      o.contains("バイブ") ||
      o.contains("通知音") ||
      o.contains("音量")
  }

  private fun looksLikeVolumeSliderLabels(o: String): Boolean {
    return o.contains("通話") ||
      o.contains("着信中") ||
      o.contains("メディア") ||
      o.contains("音楽") ||
      o.contains("アラーム") ||
      o.contains("着信音") ||
      o.contains("リング")
  }

  private fun looksLikeVolumeDone(o: String): Boolean {
    return (o.contains("音量") || o.contains("着信音") || o.contains("メディア")) &&
      (o.contains("完了") || o.contains("保存しました"))
  }

  private fun openStep(kind: VolumeKind): AssistGuidanceRules.Step {
    val hint =
      when (kind) {
        VolumeKind.CALL -> "とくに通話の行を見てください。"
        VolumeKind.RINGTONE -> "とくに着信音の行を見てください。"
        VolumeKind.MEDIA -> "とくにメディアの行を見てください。"
        VolumeKind.GENERAL -> ""
      }
    val label =
      when (kind) {
        VolumeKind.CALL -> "通話"
        VolumeKind.RINGTONE -> "着信音"
        VolumeKind.MEDIA -> "メディア"
        VolumeKind.GENERAL -> "音量"
      }
    return AssistGuidanceRules.Step(
      stepId = "volume-open-settings",
      stageId = "volume-open",
      // Avoid 「設定を開」 — AssistConcreteGuidance treats bare 設定を開 as vague.
      displayText = "音量の画面です。「${label}」のスライダーを動かしてください。",
      voiceText = OPEN_VOICE + hint,
      notifyText = OPEN_NOTIFY,
    )
  }

  private fun sliderStep(kind: VolumeKind): AssistGuidanceRules.Step {
    return when (kind) {
      VolumeKind.CALL ->
        AssistGuidanceRules.Step(
          stepId = "volume-slider-call",
          stageId = "volume-slider",
          displayText = "「通話」の音量スライダーを動かしてください。",
          voiceText = CALL_VOICE,
          notifyText = CALL_NOTIFY,
        )
      VolumeKind.RINGTONE ->
        AssistGuidanceRules.Step(
          stepId = "volume-slider-ringtone",
          stageId = "volume-slider",
          displayText = "「着信音」のスライダーを動かしてください。",
          voiceText = RINGTONE_VOICE,
          notifyText = RINGTONE_NOTIFY,
        )
      VolumeKind.MEDIA ->
        AssistGuidanceRules.Step(
          stepId = "volume-slider-media",
          stageId = "volume-slider",
          displayText = "「メディア」の音量スライダーを動かしてください。",
          voiceText = MEDIA_VOICE,
          notifyText = MEDIA_NOTIFY,
        )
      VolumeKind.GENERAL ->
        AssistGuidanceRules.Step(
          stepId = "volume-slider-general",
          stageId = "volume-slider",
          displayText = "直したい音量のスライダーを動かしてください。",
          voiceText = GENERAL_VOICE,
          notifyText = GENERAL_NOTIFY,
        )
    }
  }

  private fun doneStep(): AssistGuidanceRules.Step {
    return AssistGuidanceRules.Step(
      stepId = "volume-done",
      stageId = "volume-done",
      displayText = "音量が希望どおりか確認してください。",
      voiceText = DONE_VOICE,
      notifyText = DONE_NOTIFY,
    )
  }
}
