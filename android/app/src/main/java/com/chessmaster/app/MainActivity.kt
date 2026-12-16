package com.chessmaster.app

import android.annotation.SuppressLint
import android.graphics.Color
import android.view.HapticFeedbackConstants
import android.os.Build
import android.os.Bundle
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat

/**
 * Thin native shell. All gameplay/UI lives in the bundled WebView assets so the
 * exact same experience runs as a standalone web app. The Kotlin layer provides
 * a fast native engine bridge (Rust via JNI when built) haptics and safe storage.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled", "AddJavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.parseColor("#0D1410")
        window.navigationBarColor = Color.parseColor("#0D1410")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.insetsController?.setSystemBarsAppearance(
                0,
                WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            )
        }

        webView = WebView(this).apply {
            layoutParams = android.view.ViewGroup.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0D1410"))
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = true
                allowContentAccess = true
                cacheMode = WebSettings.LOAD_NO_CACHE
                mediaPlaybackRequiresUserGesture = false
                setRenderPriority(WebSettings.RenderPriority.HIGH)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    safeBrowsingEnabled = false // bundled local content only
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
            }
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    view?.evaluateJavascript("window.ChessAppReady === true") { ready ->
                        if (ready == "true") {
                            view.evaluateJavascript(
                                "window.ChessNative = { bestMove: (fen, d) => NativeBridge.bestMove(fen, d) };" +
                                    "window.chessMasterNative('geminiKey', NativeBridge.geminiKey());",
                                null
                            )
                        }
                    }
                }
            }
            webChromeClient = WebChromeClient()
            addJavascriptInterface(NativeBridge(this@MainActivity), "NativeBridge")
        }
        setContentView(webView)
        webView.loadUrl("file:///android_asset/web/index.html")
    }

    /** JS bridge exposed to the WebView. */
    class NativeBridge(private val activity: MainActivity) {
        @JavascriptInterface
        fun bestMove(fen: String, depth: Int): String = ChessNative.bestMove(fen, depth)

        @JavascriptInterface
        fun evaluate(fen: String): Int = ChessNative.evaluate(fen)

        /** Key injected by Google AI Studio Secrets, if present. */
        @JavascriptInterface
        fun geminiKey(): String = BuildConfig.GEMINI_API_KEY

        @JavascriptInterface
        fun haptic(style: String) {
            activity.webView.post {
                val v = activity.webView
                when (style) {
                    "success" -> v.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                    "error" -> v.performHapticFeedback(
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
                            HapticFeedbackConstants.REJECT
                        else HapticFeedbackConstants.LONG_PRESS
                    )
                    else -> v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
                }
            }
        }

        @JavascriptInterface
        fun getSetting(key: String): String =
            activity.getSharedPreferences("chessmaster", MODE_PRIVATE).getString(key, "") ?: ""

        @JavascriptInterface
        fun setSetting(key: String, value: String) {
            activity.getSharedPreferences("chessmaster", MODE_PRIVATE).edit().putString(key, value).apply()
        }
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            webView.evaluateJavascript(
                "(function(){var a=document.querySelector('.nav__btn.is-active');" +
                    "if(a&&a.dataset.go!=='home'){a.dataset.go='home';a.click();return true;}return false;})()"
            ) { result ->
                if (result != "true") finish()
            }
        }
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
