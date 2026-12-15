package com.notefloat.app

import android.annotation.SuppressLint
import android.app.*
import android.content.*
import android.graphics.*
import android.os.*
import android.view.*
import android.webkit.*
import androidx.core.app.NotificationCompat
import org.json.JSONObject

class FloatingNoteService : Service() {

    companion object {
        const val ACTION_START = "ACTION_START"
        const val ACTION_STOP = "ACTION_STOP"
        private const val CHANNEL_ID = "notefloat_overlay_channel"
    }

    private lateinit var wm: WindowManager
    private lateinit var webView: WebView
    private lateinit var params: WindowManager.LayoutParams
    private var isExpanded = false
    private var pendingTitle: String? = null
    private var winW = 310
    private var winH = 400

    override fun onBind(intent: Intent?): IBinder? = null
    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate() {
        super.onCreate()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(CHANNEL_ID, "NoteFloat Overlay", NotificationManager.IMPORTANCE_LOW)
            getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
        val notif = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("NoteFloat Aktif")
            .setContentText("Ketuk bola mengambang untuk catatan cepat.")
            .setSmallIcon(android.R.drawable.ic_menu_edit)
            .setOngoing(true)
            .build()
        startForeground(101, notif)

        wm = getSystemService(WINDOW_SERVICE) as WindowManager
        val flag = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE

        params = WindowManager.LayoutParams(
            dp(66), dp(66), flag,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = dp(16)
            y = dp(110)
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT)
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    setExpanded(isExpanded)
                    pendingTitle?.let { t ->
                        evaluateJavascript("if(window.selectByTitle) window.selectByTitle(${JSONObject.quote(t)});", null)
                    }
                }
            }
            addJavascriptInterface(FloatBridge(), "AndroidFloat")
        }
        wm.addView(webView, params)
        webView.loadUrl("file:///android_asset/float.html")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        val exp = intent?.getBooleanExtra("expanded", false) ?: false
        val title = intent?.getStringExtra("title")
        if (!title.isNullOrEmpty()) {
            pendingTitle = title
            webView.evaluateJavascript("if(window.selectByTitle) window.selectByTitle(${JSONObject.quote(title)});", null)
        }
        setExpanded(exp)
        return START_STICKY
    }

    private fun setExpanded(exp: Boolean) {
        isExpanded = exp
        if (exp) {
            params.width = dp(winW)
            params.height = dp(winH)
            params.flags = WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
        } else {
            params.width = dp(66)
            params.height = dp(66)
            params.flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        }
        if (::webView.isInitialized) {
            wm.updateViewLayout(webView, params)
            webView.evaluateJavascript("if(window.setMode) window.setMode(${if (exp) 1 else 0});", null)
        }
    }

    inner class FloatBridge {
        @JavascriptInterface
        fun expand() = webView.post { setExpanded(true) }

        @JavascriptInterface
        fun collapse() = webView.post { setExpanded(false) }

        @JavascriptInterface
        fun getPos(): String = "${params.x},${params.y},$winW,$winH"

        @JavascriptInterface
        fun setPos(x: Int, y: Int) = webView.post {
            params.x = x
            params.y = y
            wm.updateViewLayout(webView, params)
        }

        @JavascriptInterface
        fun setSize(wDp: Int, hDp: Int) = webView.post {
            winW = wDp.coerceIn(250, 380)
            winH = hDp.coerceIn(280, 560)
            if (isExpanded) {
                params.width = dp(winW)
                params.height = dp(winH)
                wm.updateViewLayout(webView, params)
            }
        }

        @JavascriptInterface
        fun saveNotesJson(json: String) {
            getSharedPreferences("notefloat_prefs", Context.MODE_PRIVATE)
                .edit().putString("notes_json", json).apply()
        }

        @JavascriptInterface
        fun getNotesJson(): String {
            return getSharedPreferences("notefloat_prefs", Context.MODE_PRIVATE)
                .getString("notes_json", "") ?: ""
        }

        @JavascriptInterface
        fun copyText(text: String) {
            val cb = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cb.setPrimaryClip(ClipData.newPlainText("NoteFloat", text))
        }

        @JavascriptInterface
        fun pasteText(): String {
            val cb = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            return cb.primaryClip?.getItemAt(0)?.text?.toString() ?: ""
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        if (::webView.isInitialized) {
            wm.removeView(webView)
            webView.destroy()
        }
    }
}
