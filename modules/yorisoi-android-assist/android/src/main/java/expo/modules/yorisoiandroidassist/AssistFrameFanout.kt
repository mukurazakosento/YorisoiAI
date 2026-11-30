package expo.modules.yorisoiandroidassist

import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.media.Image
import android.media.ImageReader
import android.os.Handler
import android.util.Log
import android.view.Surface
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * Single VirtualDisplay consumer: [ImageReader] receives mirrored frames, then fans out to
 * (1) OCR/assist (latest bitmap snapshot) and (2) optional [AssistMp4Recorder].
 *
 * Keeps **one** VirtualDisplay surface (Android 14+ friendly — no second VD for recording).
 * OCR bitmaps are not persisted; MP4 is written only when a recorder is attached.
 */
class AssistFrameFanout(
  private val width: Int,
  private val height: Int,
  private val handler: Handler,
) {
  companion object {
    private const val TAG = "AssistFrameFanout"
    private const val MAX_IMAGES = 3
  }

  private val imageReader: ImageReader =
    ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, MAX_IMAGES)

  private val latestBitmap = AtomicReference<Bitmap?>(null)
  private val frameSeq = AtomicBoolean(false)
  private var recorder: AssistMp4Recorder? = null
  private var released = false

  /** Surface for [android.hardware.display.VirtualDisplay] — the only VD consumer. */
  val virtualDisplaySurface: Surface
    get() = imageReader.surface

  @Volatile
  var framesReceived: Int = 0
    private set

  init {
    imageReader.setOnImageAvailableListener({ reader ->
      onImageAvailable(reader)
    }, handler)
  }

  fun attachRecorder(mp4: AssistMp4Recorder?) {
    recorder = mp4
  }

  /**
   * Take the newest frame for OCR. Caller owns the returned bitmap and must recycle it.
   * Returns null when no frame has arrived yet.
   */
  fun takeLatestBitmapForOcr(): Bitmap? {
    return latestBitmap.getAndSet(null)
  }

  /**
   * Peek without clearing (e.g. status). Does not transfer ownership.
   */
  fun peekLatestBitmap(): Bitmap? = latestBitmap.get()

  fun release() {
    if (released) {
      return
    }
    released = true
    try {
      imageReader.setOnImageAvailableListener(null, null)
    } catch (_: Exception) {
    }
    try {
      imageReader.close()
    } catch (_: Exception) {
    }
    val old = latestBitmap.getAndSet(null)
    if (old != null && !old.isRecycled) {
      old.recycle()
    }
    recorder = null
  }

  private fun onImageAvailable(reader: ImageReader) {
    if (released) {
      return
    }
    var image: Image? = null
    try {
      image = reader.acquireLatestImage() ?: return
      val bitmap = imageToBitmap(image) ?: return
      framesReceived += 1

      // (2) MediaCodec MP4 path — same frame, no second VirtualDisplay.
      try {
        recorder?.offerBitmap(bitmap)
      } catch (e: Exception) {
        Log.w(TAG, "recorder offer failed: ${e.message}")
      }

      // (1) OCR/assist path — keep one latest snapshot.
      val previous = latestBitmap.getAndSet(bitmap)
      if (previous != null && previous !== bitmap && !previous.isRecycled) {
        previous.recycle()
      }
      frameSeq.set(true)
    } catch (e: Exception) {
      Log.w(TAG, "onImageAvailable failed: ${e.message}")
    } finally {
      try {
        image?.close()
      } catch (_: Exception) {
      }
    }
  }

  private fun imageToBitmap(image: Image): Bitmap? {
    val plane = image.planes.getOrNull(0) ?: return null
    val buffer = plane.buffer ?: return null
    val pixelStride = plane.pixelStride
    val rowStride = plane.rowStride
    if (pixelStride <= 0 || width <= 0 || height <= 0) {
      return null
    }
    val rowPadding = rowStride - pixelStride * width
    val bitmapWidth = width + rowPadding / pixelStride
    val raw = Bitmap.createBitmap(bitmapWidth, height, Bitmap.Config.ARGB_8888)
    buffer.rewind()
    raw.copyPixelsFromBuffer(buffer)
    return if (bitmapWidth != width) {
      Bitmap.createBitmap(raw, 0, 0, width, height).also {
        if (it !== raw) {
          raw.recycle()
        }
      }
    } else {
      raw
    }
  }
}
