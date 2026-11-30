package expo.modules.yorisoiandroidassist

import android.graphics.Bitmap
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.Build
import android.util.Log
import android.view.Surface
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean

/**
 * H.264 MP4 recorder fed from shared ImageReader bitmaps (one VirtualDisplay).
 * Draws each frame onto [MediaCodec.createInputSurface] — no second VirtualDisplay.
 * Does not send frames off-device.
 */
class AssistMp4Recorder(
  private val width: Int,
  private val height: Int,
  private val outputFile: File,
  private val bitRate: Int = DEFAULT_BIT_RATE,
  private val frameRate: Int = DEFAULT_FRAME_RATE,
) {
  companion object {
    private const val TAG = "AssistMp4Recorder"
    const val DEFAULT_BIT_RATE = 2_500_000
    const val DEFAULT_FRAME_RATE = 15
    private const val MIME = "video/avc"
    private const val I_FRAME_INTERVAL_SEC = 1
    private const val TIMEOUT_US = 10_000L
  }

  private var codec: MediaCodec? = null
  private var inputSurface: Surface? = null
  private var muxer: MediaMuxer? = null
  private var trackIndex: Int = -1
  private var muxerStarted = false
  private val recording = AtomicBoolean(false)
  private var startNs: Long = 0L
  private var lastFrameNs: Long = 0L
  private val minFrameIntervalNs: Long = 1_000_000_000L / frameRate

  val isRecording: Boolean
    get() = recording.get()

  val outputPath: String
    get() = outputFile.absolutePath

  fun start() {
    if (recording.get()) {
      return
    }
    outputFile.parentFile?.mkdirs()
    if (outputFile.exists()) {
      outputFile.delete()
    }

    val w = width evenAlign 2
    val h = height evenAlign 2
    val format =
      MediaFormat.createVideoFormat(MIME, w, h).apply {
        setInteger(
          MediaFormat.KEY_COLOR_FORMAT,
          MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface,
        )
        setInteger(MediaFormat.KEY_BIT_RATE, bitRate)
        setInteger(MediaFormat.KEY_FRAME_RATE, frameRate)
        setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, I_FRAME_INTERVAL_SEC)
      }

    val encoder = MediaCodec.createEncoderByType(MIME)
    encoder.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    val surface = encoder.createInputSurface()
    encoder.start()

    val mediaMuxer =
      MediaMuxer(outputFile.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)

    codec = encoder
    inputSurface = surface
    muxer = mediaMuxer
    trackIndex = -1
    muxerStarted = false
    startNs = 0L
    lastFrameNs = 0L
    recording.set(true)
  }

  /**
   * Draw [bitmap] onto the encoder input surface when recording.
   * Throttles to ~[frameRate]. Safe to call from the capture worker thread.
   */
  fun offerBitmap(bitmap: Bitmap, timestampNs: Long = System.nanoTime()) {
    if (!recording.get()) {
      return
    }
    val surface = inputSurface ?: return
    if (lastFrameNs != 0L && timestampNs - lastFrameNs < minFrameIntervalNs) {
      return
    }
    lastFrameNs = timestampNs
    if (startNs == 0L) {
      startNs = timestampNs
    }

    try {
      val canvas =
        try {
          if (Build.VERSION.SDK_INT >= 23) {
            surface.lockHardwareCanvas()
          } else {
            @Suppress("DEPRECATION")
            surface.lockCanvas(null)
          }
        } catch (_: Exception) {
          @Suppress("DEPRECATION")
          surface.lockCanvas(null)
        }
      try {
        // Scale source (OCR capture size) into encoder buffer.
        val dstW = canvas.width
        val dstH = canvas.height
        val srcW = bitmap.width
        val srcH = bitmap.height
        if (srcW > 0 && srcH > 0 && dstW > 0 && dstH > 0) {
          val scale = minOf(dstW.toFloat() / srcW, dstH.toFloat() / srcH)
          val drawW = (srcW * scale).toInt().coerceAtLeast(1)
          val drawH = (srcH * scale).toInt().coerceAtLeast(1)
          val left = (dstW - drawW) / 2
          val top = (dstH - drawH) / 2
          canvas.drawColor(android.graphics.Color.BLACK)
          canvas.drawBitmap(
            bitmap,
            android.graphics.Rect(0, 0, srcW, srcH),
            android.graphics.Rect(left, top, left + drawW, top + drawH),
            null,
          )
        }
      } finally {
        surface.unlockCanvasAndPost(canvas)
      }
    } catch (e: Exception) {
      Log.w(TAG, "offerBitmap draw failed: ${e.message}")
      return
    }

    drainEncoder(endOfStream = false)
  }

  /**
   * Finish the MP4. Returns the output [File] when a usable file was written.
   */
  fun stop(): File? {
    if (!recording.compareAndSet(true, false)) {
      return null
    }
    try {
      codec?.signalEndOfInputStream()
    } catch (e: Exception) {
      Log.w(TAG, "EOS signal failed: ${e.message}")
    }
    try {
      drainEncoder(endOfStream = true)
    } catch (e: Exception) {
      Log.w(TAG, "final drain failed: ${e.message}")
    }
    releaseCodecAndMuxer()
    return if (outputFile.exists() && outputFile.length() > 0L) {
      outputFile
    } else {
      outputFile.delete()
      null
    }
  }

  fun release() {
    if (recording.get()) {
      stop()
    } else {
      releaseCodecAndMuxer()
    }
  }

  private fun drainEncoder(endOfStream: Boolean) {
    val encoder = codec ?: return
    val mediaMuxer = muxer ?: return
    val bufferInfo = MediaCodec.BufferInfo()
    var spin = 0
    while (spin < 64) {
      spin += 1
      val outIndex = encoder.dequeueOutputBuffer(bufferInfo, TIMEOUT_US)
      when {
        outIndex == MediaCodec.INFO_TRY_AGAIN_LATER -> {
          if (!endOfStream) {
            return
          }
          // Brief spin while waiting for EOS after signalEndOfInputStream.
          continue
        }
        outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
          if (muxerStarted) {
            throw IllegalStateException("format changed twice")
          }
          trackIndex = mediaMuxer.addTrack(encoder.outputFormat)
          mediaMuxer.start()
          muxerStarted = true
        }
        outIndex >= 0 -> {
          val encoded = encoder.getOutputBuffer(outIndex)
          if (encoded == null) {
            encoder.releaseOutputBuffer(outIndex, false)
            continue
          }
          if (bufferInfo.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) {
            bufferInfo.size = 0
          }
          if (bufferInfo.size != 0 && muxerStarted) {
            encoded.position(bufferInfo.offset)
            encoded.limit(bufferInfo.offset + bufferInfo.size)
            mediaMuxer.writeSampleData(trackIndex, encoded, bufferInfo)
          }
          val eos = bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
          encoder.releaseOutputBuffer(outIndex, false)
          if (eos) {
            return
          }
        }
        else -> return
      }
    }
  }

  private fun releaseCodecAndMuxer() {
    try {
      if (muxerStarted) {
        muxer?.stop()
      }
    } catch (_: Exception) {
    }
    try {
      muxer?.release()
    } catch (_: Exception) {
    }
    muxer = null
    muxerStarted = false
    trackIndex = -1

    try {
      inputSurface?.release()
    } catch (_: Exception) {
    }
    inputSurface = null

    try {
      codec?.stop()
    } catch (_: Exception) {
    }
    try {
      codec?.release()
    } catch (_: Exception) {
    }
    codec = null
  }

  private infix fun Int.evenAlign(n: Int): Int {
    val v = this.coerceAtLeast(n)
    return v - (v % n)
  }
}
