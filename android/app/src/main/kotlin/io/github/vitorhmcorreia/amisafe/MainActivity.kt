package io.github.vitorhmcorreia.amisafe

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import java.io.ByteArrayInputStream
import java.io.IOException

/**
 * Receives a link from another app and shows the same report as the website, from a page packed inside the app.
 *
 * The web view is a display, not a browser: it can load nothing but the packed files, and every address it tries to
 * open is either one of our own `amisafe:` actions or is handed to the person's real browser.
 */
class MainActivity : Activity() {
    private val browsers by lazy { Browsers(this) }
    private var page: WebView? = null
    private var wasDefault = false
    private var goBackInPage: Any? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val frame = FrameLayout(this)
        setContentView(frame)
        keepClearOfSystemBars(frame)
        wasDefault = browsers.isDefault()

        val view = try {
            WebView(this)
        } catch (_: RuntimeException) {
            // The system's web view is missing, disabled or being updated right now.
            frame.addView(TextView(this).apply { setText(R.string.no_web_view); textSize = 18f; setPadding(48, 48, 48, 48) })
            return
        }
        page = view
        frame.addView(view)
        setUp(view)
        if (savedInstanceState == null || view.restoreState(savedInstanceState) == null) show(linkFrom(intent), intent.htmlText())
    }

    private fun setUp(view: WebView) {
        view.setBackgroundColor(getColorCompat(R.color.paper))
        view.isVerticalScrollBarEnabled = false
        @SuppressLint("SetJavaScriptEnabled") // Only our own packed script can load; see shouldInterceptRequest.
        view.settings.javaScriptEnabled = true
        view.settings.allowFileAccess = false
        view.settings.allowContentAccess = false
        view.settings.setGeolocationEnabled(false)
        view.settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        view.webViewClient = Client()
    }

    /** Everything after `#` stays inside the page, exactly as on the website. */
    private fun show(text: String?, html: String? = null) {
        val offer = if (browsers.canBecomeDefault() && !browsers.isDefault()) "1" else "0"
        val link = if (text == null) "" else "#link=" + Uri.encode(text.take(MAX_TEXT)) + formatting(html) + if (text.length > MAX_TEXT) "&cut=1" else ""
        page?.loadUrl("$PAGE?offer=$offer$link")
    }

    /** A copied or shared message keeps the real destination of its links only in its formatted version. */
    private fun formatting(html: String?): String = when {
        html == null -> ""
        html.length > MAX_HTML -> "&cut=1"
        else -> "&html=" + Uri.encode(html)
    }

    private fun Intent.htmlText(): String? = if (action == Intent.ACTION_SEND) getStringExtra(Intent.EXTRA_HTML_TEXT) else null

    @SuppressLint("InlinedApi") // A plain text constant; Android 5 simply never sends it.
    private fun linkFrom(intent: Intent?): String? = when (intent?.action) {
        Intent.ACTION_VIEW -> intent.dataString
        Intent.ACTION_SEND -> intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()
        Intent.ACTION_PROCESS_TEXT -> intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()
        else -> null
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.action == null || intent.action == Intent.ACTION_MAIN) return // The app's icon: keep what is on screen.
        setIntent(intent)
        browsers.stopAsking() // The question was about the previous link.
        wasDefault = browsers.isDefault() // Otherwise onResume could replace this message with the start page.
        show(linkFrom(intent) ?: "", intent.htmlText()) // Without the "", the page would reload with the old report.
    }

    override fun onResume() {
        super.onResume()
        val isDefault = browsers.isDefault()
        if (isDefault != wasDefault) {
            wasDefault = isDefault
            if (isDefault) Toast.makeText(this, R.string.now_default, Toast.LENGTH_LONG).show()
            show(null)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        page?.saveState(outState)
    }

    override fun onDestroy() {
        page?.destroy()
        page = null
        super.onDestroy()
    }

    // region Back: first through the page's own steps, then out of the app

    @SuppressLint("GestureBackNavigation") // Newer versions use updateBack() below.
    @Deprecated("Used by Android 12 and older")
    override fun onBackPressed() {
        val view = page
        @Suppress("DEPRECATION")
        if (view != null && view.canGoBack()) view.goBack() else super.onBackPressed()
    }

    private fun updateBack(view: WebView) {
        if (Build.VERSION.SDK_INT < 33) return
        val current = goBackInPage as OnBackInvokedCallback?
        if (view.canGoBack() && current == null) {
            goBackInPage = OnBackInvokedCallback { view.goBack() }.also {
                onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, it)
            }
        } else if (!view.canGoBack() && current != null) {
            onBackInvokedDispatcher.unregisterOnBackInvokedCallback(current)
            goBackInPage = null
        }
    }
    // endregion

    private inner class Client : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse =
            packedFile(request.url) ?: WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), ByteArrayInputStream(ByteArray(0)))

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = handle(request.url)

        @Deprecated("Used by Android 6 and older")
        override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean = handle(Uri.parse(url))

        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) = updateBack(view)

        private fun handle(url: Uri): Boolean {
            when {
                url.scheme == ACTIONS -> act(url)
                url.host == PAGE_HOST -> return false
                url.scheme == "https" -> browsers.open(url)
            }
            return true
        }
    }

    private fun act(url: Uri) {
        when (url.host) {
            "paste" -> paste()
            "default-browser" -> browsers.askToBecomeDefault()
            "open" -> {
                val link = Uri.parse(url.getQueryParameter("link") ?: return)
                if (link.scheme == "http" || link.scheme == "https") browsers.open(link) { if (linkFrom(intent) != null) finish() }
            }
        }
    }

    private fun paste() {
        val clip = (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager).primaryClip
        val item = clip?.takeIf { it.itemCount > 0 }?.getItemAt(0)
        val text = item?.coerceToText(this)?.toString()
        if (text.isNullOrBlank()) Toast.makeText(this, R.string.nothing_copied, Toast.LENGTH_SHORT).show() else show(text, item?.htmlText)
    }

    private fun packedFile(url: Uri): WebResourceResponse? {
        val path = url.path?.removePrefix("/") ?: return null
        val type = TYPES[path.substringAfterLast('.')]
        if (url.scheme != "https" || url.host != PAGE_HOST || type == null || ".." in path) return null
        return try {
            WebResourceResponse(type, if (type.startsWith("text")) "utf-8" else null, assets.open(path))
        } catch (_: IOException) {
            null
        }
    }

    private fun keepClearOfSystemBars(view: View) {
        if (Build.VERSION.SDK_INT < 30) return
        view.setOnApplyWindowInsetsListener { target, insets ->
            val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
            target.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsets.CONSUMED
        }
    }

    @Suppress("DEPRECATION")
    private fun getColorCompat(id: Int): Int = if (Build.VERSION.SDK_INT >= 23) getColor(id) else resources.getColor(id)

    private companion object {
        /** `.invalid` is reserved and can never exist on the internet. */
        const val PAGE_HOST = "am-i-safe.invalid"
        const val PAGE = "https://$PAGE_HOST/index.html"
        const val ACTIONS = "amisafe"
        const val MAX_TEXT = 100_000
        const val MAX_HTML = 200_000
        val TYPES = mapOf("html" to "text/html", "js" to "text/javascript", "css" to "text/css", "woff2" to "font/woff2")
    }
}
