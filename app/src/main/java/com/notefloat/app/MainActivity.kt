package com.notefloat.app

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    private val overlayPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
        if (Settings.canDrawOverlays(this)) {
            startFloatingService(null, null, false)
        } else {
            Toast.makeText(this, "Izin tampil di atas aplikasi lain diperlukan", Toast.LENGTH_LONG).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webViewClient = WebViewClient()
            webChromeClient = WebChromeClient()
            addJavascriptInterface(AndroidBridge(), "AndroidApp")
        }
        setContentView(webView)
        webView.loadUrl("file:///android_asset/index.html")
    }

    override fun onResume() {
        super.onResume()
        val prefs = getSharedPreferences("notefloat_prefs", Context.MODE_PRIVATE)
        if (prefs.getString("notes_json", null) != null) {
            webView.evaluateJavascript("if(window.syncFromAndroid) window.syncFromAndroid();", null)
        }
    }

    private fun checkAndStartOverlay(title: String?, body: String?, openExpanded: Boolean) {
        if (!Settings.canDrawOverlays(this)) {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            overlayPermissionLauncher.launch(intent)
        } else {
            startFloatingService(title, body, openExpanded)
        }
    }

    private fun startFloatingService(title: String?, body: String?, openExpanded: Boolean) {
        val intent = Intent(this, FloatingNoteService::class.java).apply {
            action = FloatingNoteService.ACTION_START
            putExtra("title", title)
            putExtra("body", body)
            putExtra("expanded", openExpanded)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent)
        } else {
            startService(intent)
        }
    }

    private fun stopFloatingService() {
        startService(Intent(this, FloatingNoteService::class.java).apply {
            action = FloatingNoteService.ACTION_STOP
        })
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun toggleBubble(enabled: Boolean) {
            runOnUiThread {
                if (enabled) checkAndStartOverlay(null, null, false) else stopFloatingService()
            }
        }

        @JavascriptInterface
        fun openFloatingWindow(title: String, body: String) {
            runOnUiThread {
                checkAndStartOverlay(title, body, true)
                Toast.makeText(this@MainActivity, "Jendela mengambang aktif", Toast.LENGTH_SHORT).show()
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
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}
