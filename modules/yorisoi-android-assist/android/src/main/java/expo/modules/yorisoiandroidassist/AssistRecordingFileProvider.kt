package expo.modules.yorisoiandroidassist

import androidx.core.content.FileProvider

/**
 * Dedicated FileProvider for sharing locally saved assist-session MP4 files.
 * Separate class name avoids colliding with a host-app FileProvider entry.
 */
class AssistRecordingFileProvider : FileProvider()
