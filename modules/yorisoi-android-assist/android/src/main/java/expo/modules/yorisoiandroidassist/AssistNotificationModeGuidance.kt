package expo.modules.yorisoiandroidassist

import android.content.Context

/**
 * Notification on/off / ringer mode guidance (mirrors JS notificationModeGuidance.ts).
 * Opens the same Sound Settings Intent as volume ops — never auto-taps
 * Sound / Vibrate / Silent mode buttons.
 */
object AssistNotificationModeGuidance {
  const val GOAL_SUMMARY = "通知のオンオフを変えたい"

  const val OPEN_NOTIFY = "音設定を開きました"
  const val CHOOSE_NOTIFY = "音のモードを選ぶ"
  const val DONE_NOTIFY = "音のモードを確認"

  /**
   * Fixed TTS for notification / ringer mode path.
   * Explains Sound / Vibrate / Silent — do not auto-tap those buttons.
   */
  const val MODE_VOICE =
    "サウンドにすると通知音が鳴ります。バイブにすると、音は鳴らずスマホが振動します。サイレントにすると、音も振動もしません。この中から、ご自身の使いやすいものを選んでください。"

  @Volatile private var soundSettingsOpened = false

  fun reset() {
    soundSettingsOpened = false
  }

  fun looksLikeNotificationModeGoal(goalNormalized: String): Boolean {
    val g = goalNormalized.replace("\\s+".toRegex(), "").lowercase()
    if (g.isEmpty()) return false
    if (
      g.contains("マナーモード") ||
      g.contains("マナー") ||
      g.contains("サイレント") ||
      g.contains("silent") ||
      g.contains("バイブレーション") ||
      g.contains("バイブ") ||
      g.contains("vibrate") ||
      g.contains("vibration") ||
      g.contains("ringer") ||
      g.contains("着信モード") ||
      g.contains("サウンドモード") ||
      g.contains("音のモード") ||
      g.contains("鳴らないように") ||
      g.contains("振動だけ")
    ) {
      return true
    }
    if (
      g.contains("通知のオンオフ") ||
      g.contains("通知オンオフ") ||
      g.contains("notificationonoff") ||
      (
        g.contains("通知") &&
          (
            g.contains("オンオフ") ||
              g.contains("をオン") ||
              g.contains("をオフ") ||
              g.contains("オフに") ||
              g.contains("オンに") ||
              g.contains("を切") ||
              g.contains("切る") ||
              g.contains("止め") ||
              g.contains("止める")
          ) &&
          !g.contains("届かない") &&
          !g.contains("来ない") &&
          !g.contains("こない")
      )
    ) {
      return true
    }
    if (
      g.contains("通知音") &&
      (
        g.contains("オン") ||
          g.contains("オフ") ||
          g.contains("切") ||
          g.contains("止") ||
          g.contains("モード")
      )
    ) {
      return true
    }
    return false
  }

  fun buildStep(
    @Suppress("UNUSED_PARAMETER") goalNormalized: String,
    ocrNormalized: String,
    @Suppress("UNUSED_PARAMETER") ocrRaw: String,
  ): AssistGuidanceRules.Step {
    val o = ocrNormalized
    if (looksLikeNotificationModeDone(o)) {
      return doneStep()
    }
    if (looksLikeRingerModeScreen(o)) {
      return chooseStep()
    }
    return openStep()
  }

  /**
   * Open Sound Settings once per session via the same public Intent as volume.
   * Never auto-taps mode buttons. Returns true if an activity was started.
   */
  fun tryOpenSoundSettingsOnce(context: Context): Boolean {
    if (soundSettingsOpened) {
      return false
    }
    // Share Intent implementation with volume path (ACTION_SOUND_SETTINGS).
    val opened = AssistVolumeGuidance.openSoundSettings(context)
    if (opened) {
      soundSettingsOpened = true
    }
    return opened
  }

  /** True when step/stage is notification-mode ops (FGS may open Sound Settings). */
  fun isNotificationModeStep(step: AssistGuidanceRules.Step): Boolean {
    return step.stepId.startsWith("notify-mode") ||
      step.stageId.startsWith("notify-mode")
  }

  private fun looksLikeRingerModeScreen(o: String): Boolean {
    return o.contains("サウンド") ||
      o.contains("sound") ||
      o.contains("バイブ") ||
      o.contains("vibrate") ||
      o.contains("サイレント") ||
      o.contains("silent") ||
      o.contains("マナー") ||
      o.contains("着信モード") ||
      o.contains("音と振動") ||
      o.contains("音とバイブ") ||
      (o.contains("音") && (o.contains("振動") || o.contains("モード")))
  }

  private fun looksLikeNotificationModeDone(o: String): Boolean {
    return (
      o.contains("サウンド") ||
        o.contains("バイブ") ||
        o.contains("サイレント") ||
        o.contains("マナー")
    ) &&
      (o.contains("完了") || o.contains("保存しました"))
  }

  private fun openStep(): AssistGuidanceRules.Step {
    return AssistGuidanceRules.Step(
      stepId = "notify-mode-open-settings",
      stageId = "notify-mode-open",
      displayText =
        "音の設定画面です。サウンド・バイブ・サイレントから使いやすいものを選んでください。",
      voiceText = MODE_VOICE,
      notifyText = OPEN_NOTIFY,
    )
  }

  private fun chooseStep(): AssistGuidanceRules.Step {
    return AssistGuidanceRules.Step(
      stepId = "notify-mode-choose",
      stageId = "notify-mode-choose",
      displayText =
        "「サウンド」「バイブ」「サイレント」の中から、ご自身で選んでください。",
      voiceText = MODE_VOICE,
      notifyText = CHOOSE_NOTIFY,
    )
  }

  private fun doneStep(): AssistGuidanceRules.Step {
    return AssistGuidanceRules.Step(
      stepId = "notify-mode-done",
      stageId = "notify-mode-done",
      displayText = "音のモードが希望どおりか確認してください。",
      voiceText = MODE_VOICE,
      notifyText = DONE_NOTIFY,
    )
  }
}
