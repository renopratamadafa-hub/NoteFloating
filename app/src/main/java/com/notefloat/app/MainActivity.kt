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
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File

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

    private val importFileLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                val text = contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() } ?: ""
                if (text.isNotEmpty()) {
                    webView.evaluateJavascript(
                        "if(window.onBackupFileLoaded) window.onBackupFileLoaded(${JSONObject.quote(text)});",
                        null
                    )
                } else {
                    Toast.makeText(this, "File kosong atau tidak terbaca", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this, "Gagal membaca file backup", Toast.LENGTH_SHORT).show()
            }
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

        @JavascriptInterface
        fun shareAllNotesFile(json: String) {
            runOnUiThread {
                try {
                    val dir = File(cacheDir, "shared").apply { mkdirs() }
                    val file = File(dir, "NoteFloat_Catatan.json")
                    file.writeText(json, Charsets.UTF_8)
                    val uri = FileProvider.getUriForFile(
                        this@MainActivity,
                        "$packageName.fileprovider",
                        file
                    )
                    val sendIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "application/json"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        putExtra(Intent.EXTRA_SUBJECT, "Backup Catatan NoteFloat")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivity(Intent.createChooser(sendIntent, "Bagikan semua catatan ke perangkat lain"))
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Gagal menyiapkan file backup", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun shareAllNotesText(text: String) {
            runOnUiThread {
                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, "Semua Catatan NoteFloat")
                    putExtra(Intent.EXTRA_TEXT, text)
                }
                startActivity(Intent.createChooser(sendIntent, "Bagikan catatan sebagai teks"))
            }
        }

        @JavascriptInterface
        fun importBackupFile() {
            runOnUiThread {
                importFileLauncher.launch("*/*")
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}
