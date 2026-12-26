package io.github.vitorhmcorreia.amisafe

import android.app.Activity
import android.app.AlertDialog
import android.app.role.RoleManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ResolveInfo
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast

/**
 * Finds the browser the person normally uses and opens links there.
 *
 * Every link is sent to a named browser. Leaving the choice to Android would send it straight back to this app
 * whenever it is the default browser.
 */
class Browsers(private val activity: Activity) {
    private val packages: PackageManager = activity.packageManager
    private val memory = activity.getSharedPreferences("browser", Context.MODE_PRIVATE)
    private var question: AlertDialog? = null

    fun open(link: Uri, afterwards: () -> Unit = {}) {
        val installed = installed()
        val chosen = usual(installed)
        when {
            installed.isEmpty() -> Toast.makeText(activity, R.string.no_browser, Toast.LENGTH_LONG).show()
            chosen != null -> launch(link, chosen, afterwards)
            else -> choose(installed) { launch(link, it, afterwards) }
        }
    }

    /** The system's default when it isn't us, else the one remembered from before, else the only one there is. */
    private fun usual(installed: List<ResolveInfo>): String? {
        val names = installed.map { it.activityInfo.packageName }
        return listOf(systemDefault(), memory.getString(REMEMBERED, null), names.singleOrNull()).firstOrNull { it in names }
    }

    private fun launch(link: Uri, browser: String, afterwards: () -> Unit) {
        try {
            activity.startActivity(Intent(Intent.ACTION_VIEW, link).addCategory(Intent.CATEGORY_BROWSABLE).setPackage(browser))
            afterwards()
        } catch (_: ActivityNotFoundException) {
            memory.edit().remove(REMEMBERED).apply()
            Toast.makeText(activity, R.string.no_browser, Toast.LENGTH_LONG).show()
        }
    }

    private fun choose(installed: List<ResolveInfo>, then: (String) -> Unit) {
        val labels = installed.map { it.loadLabel(packages) }.toTypedArray()
        question = AlertDialog.Builder(activity)
            .setTitle(R.string.choose_browser)
            .setItems(labels) { _, index ->
                val browser = installed[index].activityInfo.packageName
                memory.edit().putString(REMEMBERED, browser).apply()
                then(browser)
            }
            .show()
    }

    fun stopAsking() {
        question?.dismiss()
        question = null
    }

    private fun installed(): List<ResolveInfo> {
        val all = if (Build.VERSION.SDK_INT >= 23) PackageManager.MATCH_ALL else 0
        return packages.queryIntentActivities(anyWebPage(), all)
            .filter { it.activityInfo.packageName != activity.packageName && it.activityInfo.exported }
            .distinctBy { it.activityInfo.packageName }
            .filter { hasIcon(it.activityInfo.packageName) }
    }

    /**
     * A browser can be started from the home screen. Android's setup assistant can't, yet for a while after a start of
     * the phone it answers web links ahead of every browser, and shows nothing.
     */
    private fun hasIcon(name: String): Boolean = packages.getLaunchIntentForPackage(name) != null

    private fun systemDefault(): String? =
        packages.resolveActivity(anyWebPage(), PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName

    fun isDefault(): Boolean = systemDefault() == activity.packageName

    fun canBecomeDefault(): Boolean = Build.VERSION.SDK_INT >= 24

    fun askToBecomeDefault() {
        // Remember today's browser first, so links keep opening where the person expects them.
        systemDefault()?.takeIf { name -> installed().any { it.activityInfo.packageName == name } }
            ?.let { memory.edit().putString(REMEMBERED, it).apply() }
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                val roles = activity.getSystemService(RoleManager::class.java)
                if (roles.isRoleAvailable(RoleManager.ROLE_BROWSER)) {
                    @Suppress("DEPRECATION") // The replacement needs an extra library for no gain here.
                    activity.startActivityForResult(roles.createRequestRoleIntent(RoleManager.ROLE_BROWSER), 1)
                    return
                }
            }
            if (Build.VERSION.SDK_INT >= 24) activity.startActivity(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(activity, R.string.no_settings, Toast.LENGTH_LONG).show()
        }
    }

    private fun anyWebPage() = Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com/")).addCategory(Intent.CATEGORY_BROWSABLE)

    private companion object {
        const val REMEMBERED = "package"
    }
}
