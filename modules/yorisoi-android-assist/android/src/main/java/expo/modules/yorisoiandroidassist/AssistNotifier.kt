package expo.modules.yorisoiandroidassist

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.FileProvider

object AssistNotifier {
  const val CHANNEL_ID = "yorisoi-android-assist"
  const val FOREGROUND_ID = 42041
  const val GUIDANCE_ID = 42042
  const val RECORDING_SAVED_ID = 42043

  /**
   * Heads-up / FGS status lines must stay ≤17 Japanese characters.
   * Guidance step heads-ups are permanently disabled ([showGuidance] is a no-op).
   * Keep FGS ongoing (FOREGROUND_ID) and recording-saved share notify.
   * This truncate is a safety net only — TTS / displayText stay full length.
   */
  const val MAX_INSTRUCTION_CHARS = 17

  /** Safety-net truncate for notify title/body (ellipsis when cut). Prefer AssistNotifyCopy. */
  fun truncateForNotify(text: String, maxChars: Int = MAX_INSTRUCTION_CHARS): String {
    val trimmed = text.trim()
    if (trimmed.length <= maxChars) {
      return trimmed
    }
    if (maxChars <= 1) {
      return trimmed.take(maxChars)
    }
    return trimmed.take(maxChars - 1) + "…"
  }

  fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val existing = manager.getNotificationChannel(CHANNEL_ID)
    if (existing != null) {
      return
    }
    val channel = NotificationChannel(
      CHANNEL_ID,
      "よりそいAIの背面支援",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "画面を読み取りながらの案内（画像は端末の外へ送りません）"
    }
    manager.createNotificationChannel(channel)
  }

  /**
   * Foreground notification with pause/resume/stop via Service PendingIntents
   * (does not require bringing the app to the foreground).
   * Content tap may open the app; action buttons must not depend on that.
   */
  fun buildForegroundNotification(
    context: Context,
    body: String,
    paused: Boolean,
  ): Notification {
    ensureChannel(context)
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
    val contentPending = if (launch != null) {
      PendingIntent.getActivity(
        context,
        0,
        launch,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    } else {
      null
    }

    val safeBody = truncateForNotify(AssistSecretRedactor.forPublicText(body))
    val title = truncateForNotify(
      if (paused) "よりそいAI（一時停止）" else "よりそいAI（支援中）",
    )
    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setContentTitle(title)
      .setContentText(safeBody)
      .setSmallIcon(android.R.drawable.ic_menu_info_details)
      .setOngoing(true)
      .setContentIntent(contentPending)
      .setOnlyAlertOnce(true)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)

    if (paused) {
      builder.addAction(
        0,
        "再開",
        serviceActionPending(context, AssistForegroundService.ACTION_RESUME, 11),
      )
    } else {
      builder.addAction(
        0,
        "一時停止",
        serviceActionPending(context, AssistForegroundService.ACTION_PAUSE, 10),
      )
    }
    // Always allow stop without opening the app.
    builder.addAction(
      0,
      "終了",
      serviceActionPending(context, AssistForegroundService.ACTION_STOP, 12),
    )

    return builder.build()
  }

  /**
   * Guidance / instruction step heads-ups are permanently disabled.
   * Call sites must not post step text; this method is a hard no-op
   * (no [NotificationManager.notify], no channel ensure).
   * Mandatory FGS ongoing + [showRecordingSaved] stay elsewhere.
   */
  @Suppress("UNUSED_PARAMETER")
  fun showGuidance(
    context: Context,
    title: String,
    body: String,
    openAppOnTap: Boolean = true,
  ) {
    return
  }

  fun cancelGuidance(context: Context) {
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.cancel(GUIDANCE_ID)
  }

  /**
   * Notify that an assist-session MP4 was saved under app-accessible storage.
   * Optional share action uses FileProvider (local only — no cloud upload).
   */
  fun showRecordingSaved(
    context: Context,
    absolutePath: String,
  ) {
    ensureChannel(context)
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val file = java.io.File(absolutePath)
    val shortName = file.name.ifBlank { "録画" }
    val title = truncateForNotify("録画を保存しました")
    val body = truncateForNotify(shortName)
    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(
        NotificationCompat.BigTextStyle().bigText(
          AssistSecretRedactor.forPublicText("保存先: $absolutePath"),
        ),
      )
      .setSmallIcon(android.R.drawable.ic_menu_save)
      .setAutoCancel(true)
      .setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_DEFAULT)
      .setCategory(NotificationCompat.CATEGORY_STATUS)
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)

    val sharePending = buildShareRecordingPending(context, file)
    if (sharePending != null) {
      builder.addAction(0, "共有", sharePending)
      builder.setContentIntent(sharePending)
    }

    manager.notify(RECORDING_SAVED_ID, builder.build())
  }

  private fun buildShareRecordingPending(
    context: Context,
    file: java.io.File,
  ): PendingIntent? {
    if (!file.exists() || file.length() <= 0L) {
      return null
    }
    return try {
      // Kotlin does not inherit Java statics onto subclasses — call FileProvider directly.
      // AssistRecordingFileProvider remains the manifest provider class (authority below).
      val authority = "${context.packageName}.yorisoi.assist.fileprovider"
      val uri = FileProvider.getUriForFile(context, authority, file)
      val share = Intent(Intent.ACTION_SEND).apply {
        type = "video/mp4"
        putExtra(Intent.EXTRA_STREAM, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(share, "録画を共有").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      PendingIntent.getActivity(
        context,
        21,
        chooser,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    } catch (_: Exception) {
      null
    }
  }

  private fun serviceActionPending(
    context: Context,
    action: String,
    requestCode: Int,
  ): PendingIntent {
    val intent = Intent(context, AssistForegroundService::class.java).apply {
      this.action = action
    }
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    // getForegroundService delivers to the FGS without opening the Activity.
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      PendingIntent.getForegroundService(context, requestCode, intent, flags)
    } else {
      PendingIntent.getService(context, requestCode, intent, flags)
    }
  }
}
