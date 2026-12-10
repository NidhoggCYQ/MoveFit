package com.movefit.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.IOException

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var lastBackPressMs: Long = 0L

    private val notificationPermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val enabled = granted && NotificationManagerCompat.from(this).areNotificationsEnabled()
        val msg = if (enabled) {
            "已授权安卓后台闹钟与锁屏弹窗提醒"
        } else {
            "未开启通知权限，请在系统设置中允许 MoveFit 发送通知"
        }
        dispatchPermResultToJs(enabled, msg)
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        RestAlarmHelper.ensureNotificationChannel(this)

        // 曜石黑沉浸式状态栏与导航栏，并保留系统安全区防挡住顶部标题与底部导航
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.parseColor("#07090D")
        window.navigationBarColor = Color.parseColor("#07090D")
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = false
        controller.isAppearanceLightNavigationBars = false

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#07090D"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/", OfflineWebAssetsPathHandler())
            .build()

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#07090D"))
            overScrollMode = WebView.OVER_SCROLL_NEVER

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                cacheMode = WebSettings.LOAD_DEFAULT
                textZoom = 100
                useWideViewPort = true
                loadWithOverviewMode = true
            }

            addJavascriptInterface(AndroidJsBridge(), "MoveFitAndroid")

            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
            }
        }

        root.addView(webView)
        setContentView(root)

        setupBackNavigation()
        webView.loadUrl("https://appassets.androidplatform.net/index.html")
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                    return
                }
                val now = System.currentTimeMillis()
                if (now - lastBackPressMs < 2000L) {
                    finish()
                } else {
                    lastBackPressMs = now
                    Toast.makeText(this@MainActivity, "再按一次退出 MoveFit", Toast.LENGTH_SHORT).show()
                }
            }
        })
    }

    private fun hasNotificationPermission(): Boolean {
        val systemEnabled = NotificationManagerCompat.from(this).areNotificationsEnabled()
        if (!systemEnabled) return false
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    private fun dispatchPermResultToJs(enabled: Boolean, message: String) {
        val quotedMsg = JSONObject.quote(message)
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__movefitOnAndroidPermResult && window.__movefitOnAndroidPermResult($enabled, $quotedMsg);",
                null
            )
        }
    }

    private inner class OfflineWebAssetsPathHandler : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            val cleanPath = path.trimStart('/').ifBlank { "index.html" }
            if (cleanPath.contains("..")) return null
            val assetPath = "web/$cleanPath"
            return try {
                val stream = assets.open(assetPath)
                WebResourceResponse(guessMimeType(cleanPath), "UTF-8", stream)
            } catch (_: IOException) {
                // SPA 兜底：若路径无扩展名则回落到 index.html
                if (!cleanPath.contains('.')) {
                    try {
                        WebResourceResponse("text/html", "UTF-8", assets.open("web/index.html"))
                    } catch (_: IOException) {
                        null
                    }
                } else {
                    null
                }
            }
        }

        private fun guessMimeType(path: String): String {
            val lower = path.lowercase()
            return when {
                lower.endsWith(".html") -> "text/html"
                lower.endsWith(".js") || lower.endsWith(".mjs") -> "application/javascript"
                lower.endsWith(".css") -> "text/css"
                lower.endsWith(".webp") -> "image/webp"
                lower.endsWith(".png") -> "image/png"
                lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
                lower.endsWith(".svg") -> "image/svg+xml"
                lower.endsWith(".json") || lower.endsWith(".webmanifest") -> "application/json"
                lower.endsWith(".woff2") -> "font/woff2"
                lower.endsWith(".woff") -> "font/woff"
                lower.endsWith(".ttf") -> "font/ttf"
                else -> "application/octet-stream"
            }
        }
    }

    private inner class AndroidJsBridge {
        @JavascriptInterface
        fun vibrateShort(durationMs: Long) {
            RestAlarmHelper.vibrateShort(this@MainActivity, durationMs)
        }

        @JavascriptInterface
        fun vibrateRestEnd() {
            RestAlarmHelper.vibrateRestEnd(this@MainActivity)
        }

        @JavascriptInterface
        fun hasReminderPermission(): Boolean {
            return hasNotificationPermission()
        }

        @JavascriptInterface
        fun requestReminderPermission() {
            runOnUiThread {
                if (hasNotificationPermission()) {
                    dispatchPermResultToJs(true, "已授权安卓后台闹钟与锁屏弹窗提醒")
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    notificationPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    dispatchPermResultToJs(false, "请在系统设置 → 应用通知中开启 MoveFit 通知权限")
                }
            }
        }

        @JavascriptInterface
        fun scheduleRestReminder(seconds: Int, title: String, content: String): Boolean {
            return RestAlarmHelper.scheduleAlarm(this@MainActivity, seconds, title, content)
        }

        @JavascriptInterface
        fun cancelRestReminder() {
            RestAlarmHelper.cancelAlarm(this@MainActivity)
        }
    }
}
