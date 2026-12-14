package com.movefit.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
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
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val cb = fileChooserCallback
        fileChooserCallback = null
        if (cb == null) return@registerForActivityResult
        if (result.resultCode == Activity.RESULT_OK) {
            val data = result.data
            val uris = mutableListOf<Uri>()
            val clip = data?.clipData
            if (clip != null) {
                for (i in 0 until clip.itemCount) {
                    clip.getItemAt(i).uri?.let { uris.add(it) }
                }
            } else {
                data?.data?.let { uris.add(it) }
            }
            cb.onReceiveValue(if (uris.isNotEmpty()) uris.toTypedArray() else null)
        } else {
            cb.onReceiveValue(null)
        }
    }

    private val notificationPermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val enabled = granted && NotificationManagerCompat.from(this).areNotificationsEnabled()
        val msg = buildPermissionMessage(enabled)
        dispatchPermResultToJs(enabled, msg)
    }

    private fun buildPermissionMessage(notifEnabled: Boolean): String {
        if (!notifEnabled) {
            return "未开启通知权限，请点击下方打开系统通知设置允许 MoveFit 通知与横幅"
        }
        val exact = RestAlarmHelper.canScheduleExactAlarms(this)
        val fsi = RestAlarmHelper.canUseFullScreenIntent(this)
        return when {
            !exact -> "通知已开，但缺少「闹钟与提醒」精确权限，请点下方系统设置开启以防后台延迟"
            !fsi -> "通知已开，但缺少「全屏通知」权限，请点下方系统设置开启以支持锁屏弹出"
            else -> "已授权安卓纯震动锁屏弹窗与横幅提醒（无响铃声）"
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        RestAlarmHelper.ensureNotificationChannel(this)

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
                // 允许读取系统相册 content:// URI 以支持 AI 拍照/选图识餐
                allowContentAccess = true
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                cacheMode = WebSettings.LOAD_DEFAULT
                textZoom = 100
                useWideViewPort = true
                loadWithOverviewMode = true
            }

            addJavascriptInterface(AndroidJsBridge(), "MoveFitAndroid")

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    fileChooserCallback?.onReceiveValue(null)
                    fileChooserCallback = filePathCallback
                    return try {
                        val pickIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "image/*"
                        }
                        val chooser = Intent.createChooser(pickIntent, "选择食物照片（用于 AI 识别）")
                        fileChooserLauncher.launch(chooser)
                        true
                    } catch (_: Throwable) {
                        fileChooserCallback?.onReceiveValue(null)
                        fileChooserCallback = null
                        false
                    }
                }
            }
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
                    dispatchPermResultToJs(true, buildPermissionMessage(true))
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    notificationPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    dispatchPermResultToJs(false, buildPermissionMessage(false))
                }
            }
        }

        @JavascriptInterface
        fun openNotificationSettings() {
            runOnUiThread {
                RestAlarmHelper.openNotificationSettings(this@MainActivity)
            }
        }

        @JavascriptInterface
        fun scheduleRestReminder(seconds: Int, title: String, content: String): Boolean {
            if (!hasNotificationPermission()) return false
            return RestAlarmHelper.scheduleAlarm(this@MainActivity, seconds, title, content)
        }

        @JavascriptInterface
        fun cancelRestReminder() {
            RestAlarmHelper.cancelAlarm(this@MainActivity)
        }
    }
}
