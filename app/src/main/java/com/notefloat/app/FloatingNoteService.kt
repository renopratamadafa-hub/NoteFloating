package com.notefloat.app

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.*
import android.content.*
import android.graphics.*
import android.os.*
import android.view.*
import android.view.animation.DecelerateInterpolator
import android.view.inputmethod.InputMethodManager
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
    private var isInputFocused = false
    private var pendingTitle: String? = null
    private var winW = 300
    private var winH = 400
    private var bubSizeDp = 58
    private var bubOpacity = 100
    private var dragSens = 1.3f
    private var sideMode = false
    private var sideDock = "right"
    private val sideRailDp = 96

    override fun onBind(intent: Intent?): IBinder? = null
    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    override fun onCreate() {
        super.onCreate()
        val prefs = getSharedPreferences("notefloat_prefs", Context.MODE_PRIVATE)
        bubSizeDp = prefs.getInt("bub_size", 58).coerceIn(42, 84)
        bubOpacity = prefs.getInt("bub_opacity", 100).coerceIn(25, 100)
        dragSens = prefs.getFloat("drag_sens", 1.3f).coerceIn(0.5f, 2.5f)
        sideMode = prefs.getString("tab_mode", "top") == "side"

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

        val box = dp(bubSizeDp + 8)
        params = WindowManager.LayoutParams(
            box, box, flag,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = dp(10)
            y = dp(120)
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
            setOnTouchListener { _, event ->
                if (event.action == MotionEvent.ACTION_OUTSIDE && isInputFocused) {
                    clearFocus()
                    evaluateJavascript("document.activeElement?.blur();", null)
                    setInputFocusable(false)
                }
                false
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

    private fun setInputFocusable(focusable: Boolean) {
        if (!isExpanded || !::webView.isInitialized) return
        isInputFocused = focusable
        params.flags = if (focusable) {
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
        } else {
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
        }
        wm.updateViewLayout(webView, params)
        if (focusable) {
            webView.requestFocus()
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
            imm.showSoftInput(webView, InputMethodManager.SHOW_IMPLICIT)
        } else {
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
            imm.hideSoftInputFromWindow(webView.windowToken, 0)
        }
    }

    private fun updateSideDock() {
        val screenW = resources.displayMetrics.widthPixels
        val centerX = params.x + params.width / 2
        val dock = if (centerX < screenW / 2) "right" else "left"
        if (dock != sideDock) {
            sideDock = dock
            if (::webView.isInitialized) {
                webView.evaluateJavascript("if(window.setSideDock) window.setSideDock('$sideDock');", null)
            }
        }
    }

    private fun totalExpandedWidthDp(): Int = if (sideMode) winW + sideRailDp else winW

    private fun setExpanded(exp: Boolean) {
        val wasExpanded = isExpanded
        isExpanded = exp
        isInputFocused = false
        val screenW = resources.displayMetrics.widthPixels
        val screenH = resources.displayMetrics.heightPixels

        if (exp) {
            val totalW = dp(totalExpandedWidthDp())
            val totalH = dp(winH)
            if (!wasExpanded) {
                val bubCenterX = params.x + params.width / 2
                sideDock = if (bubCenterX < screenW / 2) "right" else "left"
                params.x = if (sideDock == "right") dp(10) else (screenW - totalW - dp(10)).coerceAtLeast(0)
            } else {
                params.x = params.x.coerceIn(0, (screenW - totalW).coerceAtLeast(0))
            }
            params.y = params.y.coerceIn(dp(20), (screenH - totalH - dp(20)).coerceAtLeast(dp(20)))
            params.width = totalW
            params.height = totalH
            params.flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
        } else {
            val winCenterX = if (wasExpanded) {
                if (sideMode && sideDock == "left") params.x + dp(sideRailDp) + dp(winW) / 2
                else params.x + dp(winW) / 2
            } else {
                params.x + params.width / 2
            }
            val box = dp(bubSizeDp + 8)
            params.width = box
            params.height = box
            params.x = (winCenterX - box / 2).coerceIn(0, (screenW - box).coerceAtLeast(0))
            params.flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        }
        if (::webView.isInitialized) {
            wm.updateViewLayout(webView, params)
            webView.evaluateJavascript("if(window.setSideDock) window.setSideDock('$sideDock');", null)
            webView.evaluateJavascript("if(window.setMode) window.setMode(${if (exp) 1 else 0});", null)
            if (!exp && wasExpanded) snapBubbleToEdge()
        }
    }

    private fun snapBubbleToEdge() {
        val dm = resources.displayMetrics
        val screenW = dm.widthPixels
        val screenH = dm.heightPixels
        val margin = dp(10)
        val minY = dp(28)
        val maxY = (screenH - params.height - dp(28)).coerceAtLeast(minY)
        params.y = params.y.coerceIn(minY, maxY)

        val centerX = params.x + params.width / 2
        val targetX = if (centerX < screenW / 2) margin else (screenW - params.width - margin).coerceAtLeast(margin)
        val startX = params.x

        ValueAnimator.ofInt(startX, targetX).apply {
            duration = 220
            interpolator = DecelerateInterpolator()
            addUpdateListener { anim ->
                if (!isExpanded && ::webView.isInitialized) {
                    params.x = anim.animatedValue as Int
                    try { wm.updateViewLayout(webView, params) } catch (_: Exception) {}
                }
            }
            start()
        }
    }

    inner class FloatBridge {
        @JavascriptInterface
        fun expand() = webView.post { setExpanded(true) }

        @JavascriptInterface
        fun collapse() = webView.post { setExpanded(false) }

        @JavascriptInterface
        fun setFocusable(focusable: Boolean) = webView.post { setInputFocusable(focusable) }

        @JavascriptInterface
        fun getPos(): String = "${params.x},${params.y},$winW,$winH"

        @JavascriptInterface
        fun setPos(x: Int, y: Int) = webView.post {
            val screenW = resources.displayMetrics.widthPixels
            val screenH = resources.displayMetrics.heightPixels
            params.x = x.coerceIn(-dp(20), (screenW - params.width + dp(20)).coerceAtLeast(0))
            params.y = y.coerceIn(0, (screenH - params.height).coerceAtLeast(0))
            wm.updateViewLayout(webView, params)
        }

        @JavascriptInterface
        fun onWinDragEnd() = webView.post {
            if (isExpanded) updateSideDock()
        }

        @JavascriptInterface
        fun snapBubble() = webView.post {
            if (!isExpanded) snapBubbleToEdge()
        }

        @JavascriptInterface
        fun setSize(wDp: Int, hDp: Int) = webView.post {
            winW = wDp.coerceIn(240, 360)
            winH = hDp.coerceIn(280, 560)
            if (isExpanded) {
                params.width = dp(totalExpandedWidthDp())
                params.height = dp(winH)
                wm.updateViewLayout(webView, params)
                updateSideDock()
            }
        }

        @JavascriptInterface
        fun getPrefsJson(): String {
            return JSONObject().apply {
                put("bubSize", bubSizeDp)
                put("bubOpacity", bubOpacity)
                put("dragSens", dragSens.toDouble())
                put("tabMode", if (sideMode) "side" else "top")
                put("sideDock", sideDock)
            }.toString()
        }

        @JavascriptInterface
        fun updateSettings(sizeDp: Int, opacityPct: Int, sens: Float, mode: String) = webView.post {
            val newSide = mode == "side"
            val oldSide = sideMode
            bubSizeDp = sizeDp.coerceIn(42, 84)
            bubOpacity = opacityPct.coerceIn(25, 100)
            dragSens = sens.coerceIn(0.5f, 2.5f)
            sideMode = newSide

            getSharedPreferences("notefloat_prefs", Context.MODE_PRIVATE).edit()
                .putInt("bub_size", bubSizeDp)
                .putInt("bub_opacity", bubOpacity)
                .putFloat("drag_sens", dragSens)
                .putString("tab_mode", if (sideMode) "side" else "top")
                .apply()

            if (isExpanded) {
                val screenW = resources.displayMetrics.widthPixels
                val deltaPx = dp(sideRailDp)
                if (newSide && !oldSide) {
                    updateSideDock()
                    if (sideDock == "left") params.x = (params.x - deltaPx).coerceAtLeast(0)
                } else if (!newSide && oldSide) {
                    if (sideDock == "left") params.x += deltaPx
                }
                val totalW = dp(totalExpandedWidthDp())
                params.x = params.x.coerceIn(0, (screenW - totalW).coerceAtLeast(0))
                params.width = totalW
                wm.updateViewLayout(webView, params)
                updateSideDock()
            } else {
                val box = dp(bubSizeDp + 8)
                params.width = box
                params.height = box
                wm.updateViewLayout(webView, params)
                snapBubbleToEdge()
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
