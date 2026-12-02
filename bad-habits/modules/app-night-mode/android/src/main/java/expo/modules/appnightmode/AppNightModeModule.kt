package expo.modules.appnightmode

import android.app.UiModeManager
import android.content.Context
import android.os.Build
import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val TAG = "AppNightMode"

/**
 * Stores the app's own night mode with Android (API 31+), so the system splash, the status bar
 * and system dialogs follow the app's Theme setting: "system" follows the phone, "light" and
 * "dark" fix it. Android keeps it across launches. Below API 31 it does nothing.
 */
class AppNightModeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AppNightMode")

    Function("setAppNightMode") { mode: String ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val nightMode = when (mode) {
          "light" -> UiModeManager.MODE_NIGHT_NO
          "dark" -> UiModeManager.MODE_NIGHT_YES
          else -> UiModeManager.MODE_NIGHT_AUTO
        }
        try {
          val context = appContext.reactContext
          val manager = context?.getSystemService(Context.UI_MODE_SERVICE) as? UiModeManager
          if (manager == null) {
            Log.w(TAG, "No UiModeManager; the splash keeps following the phone.")
          } else {
            manager.setApplicationNightMode(nightMode)
          }
        } catch (e: Exception) {
          Log.w(TAG, "Could not set the app's night mode.", e)
        }
      }
    }
  }
}
