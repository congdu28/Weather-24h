package com.weather24h.app.ui.components

import android.annotation.SuppressLint
import android.view.View
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.weather24h.app.data.model.WeatherData
import com.weather24h.app.ui.theme.LocalCardBorder
import com.weather24h.app.ui.theme.LocalCardGlassBg
import com.weather24h.app.ui.theme.LocalIsDarkTheme
import com.weather24h.app.ui.theme.LocalSubtextColor
import java.util.Locale

private val RadarLegendGradient = Brush.horizontalGradient(
    colors = listOf(
        Color(0xFF22C55E),
        Color(0xFFEAB308),
        Color(0xFFF97316),
        Color(0xFFA855F7)
    )
)

private val RadarFacadeGradient = Brush.verticalGradient(
    colors = listOf(
        Color(0xFF071326),
        Color(0xFF0B1F3A),
        Color(0xFF020617)
    )
)

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WeatherRadarCard(
    weather: WeatherData,
    modifier: Modifier = Modifier
) {
    var showFullscreenDialog by remember { mutableStateOf(false) }
    // Click-to-Load Facade: mặc định KHÔNG khởi tạo WebView WebGL trong LazyColumn để tránh lag cuộn & tốn RAM trên máy cấu hình thấp
    var isInlineLoaded by remember { mutableStateOf(false) }
    var selectedEngine by remember { mutableStateOf("windy") }
    var selectedLayer by remember { mutableStateOf("radar") }
    var hasWebGLError by remember { mutableStateOf(false) }
    var reloadKey by remember { mutableIntStateOf(0) }
    var isPreviewLoading by remember { mutableStateOf(true) }
    var isFullscreenLoading by remember { mutableStateOf(true) }

    val isDark = LocalIsDarkTheme.current
    val subtextColor = LocalSubtextColor.current

    val lat = weather.location.latitude
    val lon = weather.location.longitude
    val locationFullName = remember(weather.location) {
        val base = weather.location.name.trim()
        val admin = weather.location.admin1?.trim()
        if (!admin.isNullOrBlank() && !base.contains(admin, ignoreCase = true)) {
            "$base, $admin"
        } else {
            base
        }
    }
    val shortPinLabel = remember(weather.location.name) {
        weather.location.name.substringBefore(",").trim().ifBlank { weather.location.name }
    }
    val coordsLabel = remember(lat, lon) {
        String.format(Locale.US, "%.2f, %.2f", lat, lon)
    }
    val accentColor = if (isDark) Color(0xFF38BDF8) else Color(0xFF0284C7)

    val onRadarFailure: (String) -> Unit = remember {
        {
            hasWebGLError = true
            if (selectedEngine == "windy") {
                selectedEngine = "rainviewer"
                if (selectedLayer == "wind") selectedLayer = "radar"
            }
        }
    }

    val previewUrl = remember(selectedEngine, selectedLayer, lat, lon, reloadKey) {
        buildRadarMapUrl(selectedEngine, selectedLayer, lat, lon, isFullscreen = false)
    }

    val layerLabel = when (selectedLayer) {
        "satellite" -> "Vệ tinh Mây"
        "wind" -> "Gió động"
        else -> "Radar Mưa"
    }

    // Khối thẻ xem nhanh Radar trên màn hình chính
    Surface(
        shape = RoundedCornerShape(20.dp),
        color = LocalCardGlassBg.current,
        border = BorderStroke(0.5.dp, LocalCardBorder.current),
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            // Header: Title & Action buttons
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .background(
                                if (isDark) Color(0xFF38BDF8).copy(alpha = 0.2f) else Color(0xFFE0F2FE),
                                CircleShape
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(text = "🛰️", fontSize = 16.sp)
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Column(modifier = Modifier.weight(1f, fill = false)) {
                        Text(
                            text = "RADAR KHÍ TƯỢNG",
                            color = accentColor,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.5.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "📍 $locationFullName ($coordsLabel)",
                            color = subtextColor,
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Medium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                Spacer(modifier = Modifier.width(6.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (isInlineLoaded) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (isDark) Color.White.copy(alpha = 0.08f) else Color(0xFFF1F5F9))
                                .border(
                                    0.5.dp,
                                    if (isDark) Color.White.copy(alpha = 0.08f) else Color(0x150F172A),
                                    RoundedCornerShape(10.dp)
                                )
                                .clickable {
                                    isPreviewLoading = true
                                    reloadKey++
                                }
                                .padding(6.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = "Làm mới Radar",
                                tint = accentColor,
                                modifier = Modifier.size(15.dp)
                            )
                        }
                    }

                    // Nút Phóng to toàn màn hình
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (isDark) Color(0xFF38BDF8).copy(alpha = 0.18f) else Color(0xFFE0F2FE))
                            .border(
                                0.5.dp,
                                if (isDark) Color(0xFF38BDF8).copy(alpha = 0.25f) else Color(0xFF0284C7).copy(alpha = 0.20f),
                                RoundedCornerShape(10.dp)
                            )
                            .clickable {
                                isFullscreenLoading = true
                                showFullscreenDialog = true
                            }
                            .padding(horizontal = 8.dp, vertical = 5.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.Fullscreen,
                                contentDescription = "Toàn màn hình",
                                tint = accentColor,
                                modifier = Modifier.size(15.dp)
                            )
                            Spacer(modifier = Modifier.width(3.dp))
                            Text(
                                text = "Phóng to",
                                color = accentColor,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Hàng 1: Bộ chọn Nguồn Radar (Windy vs RainViewer)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                LayerPill(
                    title = "⚡ Windy (WebGL)",
                    isSelected = selectedEngine == "windy",
                    isDark = isDark,
                    onClick = {
                        hasWebGLError = false
                        selectedEngine = "windy"
                    },
                    modifier = Modifier.weight(1f)
                )
                LayerPill(
                    title = "📡 RainViewer (Nhẹ)",
                    isSelected = selectedEngine == "rainviewer",
                    isDark = isDark,
                    onClick = {
                        selectedEngine = "rainviewer"
                        if (selectedLayer == "wind") selectedLayer = "radar"
                    },
                    modifier = Modifier.weight(1f)
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            AnimatedVisibility(
                visible = hasWebGLError,
                enter = fadeIn(),
                exit = fadeOut()
            ) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = Color(0xFFF59E0B).copy(alpha = if (isDark) 0.18f else 0.12f),
                    border = BorderStroke(0.5.dp, Color(0xFFF59E0B).copy(alpha = 0.25f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 8.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Default.Warning,
                            contentDescription = null,
                            tint = Color(0xFFF59E0B),
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "WebGL chưa sẵn sàng trên máy này. Đã tự động chuyển sang RainViewer ổn định.",
                            color = if (isDark) Color(0xFFFDE68A) else Color(0xFF92400E),
                            fontSize = 10.5.sp,
                            lineHeight = 14.sp,
                            modifier = Modifier.weight(1f)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Thử lại",
                            color = Color(0xFF38BDF8),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.clickable {
                                hasWebGLError = false
                                selectedEngine = "windy"
                                reloadKey++
                            }
                        )
                    }
                }
            }

            // Hàng 2: Bộ chọn Lớp (Mưa / Mây / Gió)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                LayerPill(
                    title = "🌧️ Radar Mưa",
                    isSelected = selectedLayer == "radar",
                    isDark = isDark,
                    onClick = { selectedLayer = "radar" },
                    modifier = Modifier.weight(1f)
                )
                LayerPill(
                    title = "☁️ Vệ tinh Mây",
                    isSelected = selectedLayer == "satellite",
                    isDark = isDark,
                    onClick = { selectedLayer = "satellite" },
                    modifier = Modifier.weight(1f)
                )
                if (selectedEngine == "windy") {
                    LayerPill(
                        title = "💨 Gió động",
                        isSelected = selectedLayer == "wind",
                        isDark = isDark,
                        onClick = { selectedLayer = "wind" },
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Vùng bản đồ: mặc định hiển thị Radar Facade siêu nhẹ để cuộn mượt 60/120 FPS
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(if (isInlineLoaded) 210.dp else 176.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Color(0xFF020617))
            ) {
                if (weather.isOffline) {
                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Kết nối mạng để tải dữ liệu Radar trực tiếp",
                            color = Color.White.copy(alpha = 0.6f),
                            fontSize = 12.sp
                        )
                    }
                } else if (!isInlineLoaded) {
                    RadarPreviewFacade(
                        locationLabel = shortPinLabel,
                        coordsLabel = coordsLabel,
                        layerLabel = layerLabel,
                        engineLabel = if (selectedEngine == "windy") "Windy" else "RainViewer",
                        conditionText = weather.current.condition.description,
                        onOpenFullscreen = {
                            isFullscreenLoading = true
                            showFullscreenDialog = true
                        },
                        onLoadInline = {
                            isPreviewLoading = true
                            isInlineLoaded = true
                        }
                    )
                } else {
                    key(lat, lon) {
                        var inlineWebView by remember { mutableStateOf<WebView?>(null) }
                        DisposableEffect(Unit) {
                            onDispose {
                                inlineWebView?.let { releaseRadarWebView(it) }
                                inlineWebView = null
                            }
                        }

                        AndroidView(
                            factory = { ctx ->
                                WebView(ctx).apply {
                                    configureRadarWebView(
                                        webView = this,
                                        url = previewUrl,
                                        lat = lat,
                                        lon = lon,
                                        locationLabel = shortPinLabel,
                                        onFallbackNeeded = onRadarFailure,
                                        onLoadingChanged = { isPreviewLoading = it }
                                    )
                                    tag = previewUrl
                                    inlineWebView = this
                                }
                            },
                            update = { webView ->
                                if (webView.tag != previewUrl) {
                                    webView.tag = previewUrl
                                    isPreviewLoading = true
                                    webView.loadUrl(previewUrl)
                                }
                            },
                            modifier = Modifier.fillMaxSize()
                        )
                    }

                    if (!isPreviewLoading) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .align(Alignment.Center)
                                .offset(y = (-12).dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(Color(0xFF0F172A).copy(alpha = 0.88f))
                                    .border(1.dp, Color(0xFF38BDF8).copy(alpha = 0.85f), RoundedCornerShape(8.dp))
                                    .padding(horizontal = 7.dp, vertical = 3.dp)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Default.LocationOn,
                                        contentDescription = null,
                                        tint = Color(0xFF38BDF8),
                                        modifier = Modifier.size(11.dp)
                                    )
                                    Spacer(modifier = Modifier.width(3.dp))
                                    Text(
                                        text = shortPinLabel,
                                        color = Color.White,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.height(2.dp))
                            Box(
                                modifier = Modifier
                                    .size(10.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFF38BDF8))
                                    .border(2.dp, Color.White, CircleShape)
                            )
                        }
                    }

                    if (isPreviewLoading) {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(Color(0xFF020617)),
                            contentAlignment = Alignment.Center
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(16.dp),
                                    color = accentColor,
                                    strokeWidth = 2.dp
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "Đang tải Radar tại $shortPinLabel...",
                                    color = Color.White.copy(alpha = 0.75f),
                                    fontSize = 11.5.sp
                                )
                            }
                        }
                    }

                    // Touch shield: không chặn cuộn dọc, chạm mở toàn màn hình
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clickable {
                                isFullscreenLoading = true
                                showFullscreenDialog = true
                            }
                    )

                    // Nút đóng xem nhanh để giải phóng RAM WebView
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(8.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color.Black.copy(alpha = 0.72f))
                            .border(0.8.dp, Color.White.copy(alpha = 0.22f), RoundedCornerShape(8.dp))
                            .clickable { isInlineLoaded = false }
                            .padding(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = "✕ Tạm ẩn",
                            color = Color.White.copy(alpha = 0.92f),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(8.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color.Black.copy(alpha = 0.72f))
                            .border(0.8.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(8.dp))
                            .clickable {
                                isFullscreenLoading = true
                                showFullscreenDialog = true
                            }
                            .padding(horizontal = 9.dp, vertical = 5.dp)
                    ) {
                        Text(
                            text = "🔍 Tương tác toàn màn hình ↗",
                            color = Color.White.copy(alpha = 0.95f),
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))
            RadarLegendBar(isDark = isDark)
        }
    }

    // Hộp thoại phóng to toàn màn hình Radar tương tác hoàn toàn
    if (showFullscreenDialog) {
        val fullUrl = remember(selectedEngine, selectedLayer, lat, lon, reloadKey) {
            buildRadarMapUrl(selectedEngine, selectedLayer, lat, lon, isFullscreen = true)
        }
        Dialog(
            onDismissRequest = { showFullscreenDialog = false },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(
                modifier = Modifier.fillMaxSize(),
                color = Color(0xFF0F172A)
            ) {
                Column(modifier = Modifier.fillMaxSize()) {
                    // Top Bar Fullscreen
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFF1E293B))
                            .statusBarsPadding()
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            modifier = Modifier.weight(1f),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            IconButton(
                                onClick = { showFullscreenDialog = false },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Close,
                                    contentDescription = "Đóng",
                                    tint = Color.White,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                            Spacer(modifier = Modifier.width(6.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Radar • $locationFullName",
                                    color = Color.White,
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "📍 Vĩ độ: ${String.format(Locale.US, "%.3f", lat)} • Kinh độ: ${String.format(Locale.US, "%.3f", lon)}",
                                    color = Color(0xFF38BDF8),
                                    fontSize = 10.5.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        Spacer(modifier = Modifier.width(6.dp))

                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(Color(0xFF38BDF8).copy(alpha = 0.18f))
                                .border(0.8.dp, Color(0xFF38BDF8).copy(alpha = 0.45f), RoundedCornerShape(8.dp))
                                .clickable {
                                    isFullscreenLoading = true
                                    reloadKey++
                                }
                                .padding(horizontal = 8.dp, vertical = 5.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Default.MyLocation,
                                    contentDescription = "Về vị trí đã chọn",
                                    tint = Color(0xFF38BDF8),
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = shortPinLabel,
                                    color = Color(0xFF38BDF8),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1
                                )
                            }
                        }
                    }

                    // Thanh chọn Lớp & Nguồn
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFF0F172A))
                            .padding(horizontal = 12.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                            FullscreenChip("🌧️ Mưa", selectedLayer == "radar") { selectedLayer = "radar" }
                            FullscreenChip("☁️ Mây", selectedLayer == "satellite") { selectedLayer = "satellite" }
                            if (selectedEngine == "windy") {
                                FullscreenChip("💨 Gió", selectedLayer == "wind") { selectedLayer = "wind" }
                            }
                        }

                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            FullscreenChip("Windy", selectedEngine == "windy") {
                                hasWebGLError = false
                                selectedEngine = "windy"
                            }
                            FullscreenChip("RainViewer", selectedEngine == "rainviewer") {
                                selectedEngine = "rainviewer"
                                if (selectedLayer == "wind") selectedLayer = "radar"
                            }
                        }
                    }

                    // Bản đồ tương tác toàn màn hình (tái sử dụng 1 WebView + release sạch khi đóng Dialog)
                    Box(modifier = Modifier.weight(1f)) {
                        key(lat, lon) {
                            var fullscreenWebView by remember { mutableStateOf<WebView?>(null) }
                            DisposableEffect(Unit) {
                                onDispose {
                                    fullscreenWebView?.let { releaseRadarWebView(it) }
                                    fullscreenWebView = null
                                }
                            }

                            AndroidView(
                                factory = { ctx ->
                                    WebView(ctx).apply {
                                        configureRadarWebView(
                                            webView = this,
                                            url = fullUrl,
                                            lat = lat,
                                            lon = lon,
                                            locationLabel = shortPinLabel,
                                            onFallbackNeeded = onRadarFailure,
                                            onLoadingChanged = { isFullscreenLoading = it }
                                        )
                                        tag = fullUrl
                                        fullscreenWebView = this
                                    }
                                },
                                update = { webView ->
                                    if (webView.tag != fullUrl) {
                                        webView.tag = fullUrl
                                        isFullscreenLoading = true
                                        webView.loadUrl(fullUrl)
                                    }
                                },
                                modifier = Modifier.fillMaxSize()
                            )
                        }

                        if (isFullscreenLoading) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(Color(0xFF0F172A)),
                                contentAlignment = Alignment.Center
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(20.dp),
                                        color = Color(0xFF38BDF8),
                                        strokeWidth = 2.dp
                                    )
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Text(
                                        text = "Đang tải bản đồ Radar tại $locationFullName...",
                                        color = Color.White.copy(alpha = 0.85f),
                                        fontSize = 13.sp
                                    )
                                }
                            }
                        }
                    }

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFF1E293B))
                            .navigationBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 10.dp)
                    ) {
                        RadarLegendBar(isDark = true)
                    }
                }
            }
        }
    }
}

/**
 * Thẻ đại diện Radar siêu nhẹ (Zero WebView / Zero WebGL) giúp cuộn màn hình chính mượt mà tuyệt đối.
 */
@Composable
private fun RadarPreviewFacade(
    locationLabel: String,
    coordsLabel: String,
    layerLabel: String,
    engineLabel: String,
    conditionText: String,
    onOpenFullscreen: () -> Unit,
    onLoadInline: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(RadarFacadeGradient)
            .clickable { onOpenFullscreen() }
    ) {
        // Lưới vòng tròn đồng tâm radar tĩnh siêu nhẹ (1 draw pass, 0 animation)
        Canvas(modifier = Modifier.fillMaxSize()) {
            val center = Offset(size.width * 0.5f, size.height * 0.5f)
            val maxR = minOf(size.width, size.height) * 0.46f
            val ringColor = Color(0xFF38BDF8).copy(alpha = 0.14f)
            val stroke = Stroke(width = 1.dp.toPx())
            drawCircle(color = ringColor, radius = maxR * 0.38f, center = center, style = stroke)
            drawCircle(color = ringColor, radius = maxR * 0.72f, center = center, style = stroke)
            drawCircle(color = ringColor, radius = maxR, center = center, style = stroke)
            drawLine(color = ringColor, start = Offset(0f, center.y), end = Offset(size.width, center.y), strokeWidth = 1f)
            drawLine(color = ringColor, start = Offset(center.x, 0f), end = Offset(center.x, size.height), strokeWidth = 1f)
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color(0xFF0F172A).copy(alpha = 0.78f))
                    .border(0.8.dp, Color(0xFF38BDF8).copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                    .padding(horizontal = 9.dp, vertical = 4.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.LocationOn,
                    contentDescription = null,
                    tint = Color(0xFF38BDF8),
                    modifier = Modifier.size(13.dp)
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = "$locationLabel • $conditionText",
                    color = Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = "Bản đồ $layerLabel ($engineLabel) • $coordsLabel",
                color = Color(0xFFCBD5E1),
                fontSize = 11.sp,
                textAlign = TextAlign.Center,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFF38BDF8))
                        .clickable { onOpenFullscreen() }
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.Fullscreen,
                            contentDescription = null,
                            tint = Color(0xFF020617),
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(modifier = Modifier.width(5.dp))
                        Text(
                            text = "Mở Radar trực tiếp",
                            color = Color(0xFF020617),
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color.White.copy(alpha = 0.10f))
                        .border(0.8.dp, Color.White.copy(alpha = 0.22f), RoundedCornerShape(12.dp))
                        .clickable { onLoadInline() }
                        .padding(horizontal = 10.dp, vertical = 8.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.PlayArrow,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.width(3.dp))
                        Text(
                            text = "Xem tại đây",
                            color = Color.White,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun FullscreenChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(if (selected) Color(0xFF38BDF8) else Color.White.copy(alpha = 0.11f))
            .clickable { onClick() }
            .padding(horizontal = 8.dp, vertical = 4.dp)
    ) {
        Text(
            text = label,
            color = if (selected) Color.Black else Color.White,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold
        )
    }
}

private fun buildRadarMapUrl(
    engine: String,
    layer: String,
    lat: Double,
    lon: Double,
    isFullscreen: Boolean
): String {
    val latStr = String.format(Locale.US, "%.4f", lat)
    val lonStr = String.format(Locale.US, "%.4f", lon)
    val zoom = if (isFullscreen) 11 else 10
    return if (engine == "windy") {
        val windyOverlay = when (layer) {
            "satellite" -> "satellite"
            "wind" -> "wind"
            else -> "radar"
        }
        val product = if (layer == "wind") "ecmwf" else windyOverlay
        "https://embed.windy.com/embed2.html?lat=$latStr&lon=$lonStr&detailLat=$latStr&detailLon=$lonStr&zoom=$zoom&level=surface&overlay=$windyOverlay&product=$product&menu=&message=false&marker=true&calendar=now&pressure=&type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km%2Fh&radarRange=-1"
    } else {
        val rvLayer = if (layer == "satellite") "satellite" else "radar"
        "https://www.rainviewer.com/map.html?loc=$latStr,$lonStr,$zoom&oFa=0&oC=1&oU=0&oCS=1&oF=0&oAP=1&c=3&o=83&lm=1&layer=$rvLayer&sm=1&sn=1"
    }
}

private fun releaseRadarWebView(webView: WebView) {
    try {
        webView.stopLoading()
        webView.onPause()
        webView.webChromeClient = null
        webView.webViewClient = WebViewClient()
        webView.loadUrl("about:blank")
        webView.removeAllViews()
        webView.destroy()
    } catch (_: Exception) {
    }
}

@SuppressLint("SetJavaScriptEnabled")
private fun configureRadarWebView(
    webView: WebView,
    url: String,
    lat: Double,
    lon: Double,
    locationLabel: String,
    onFallbackNeeded: (String) -> Unit,
    onLoadingChanged: ((Boolean) -> Unit)? = null
) {
    val safeLabel = locationLabel
        .replace("\\", "\\\\")
        .replace("'", "\\'")
        .replace("\"", "&quot;")
        .replace("\n", " ")

    val locationInjectionScript = """
        (function() {
            try {
                var targetLat = $lat;
                var targetLon = $lon;
                var targetLabel = '$safeLabel';

                if (navigator.geolocation) {
                    var mockPos = {
                        coords: {
                            latitude: targetLat,
                            longitude: targetLon,
                            accuracy: 15,
                            altitude: null,
                            altitudeAccuracy: null,
                            heading: null,
                            speed: null
                        },
                        timestamp: Date.now()
                    };
                    navigator.geolocation.getCurrentPosition = function(success) {
                        if (typeof success === 'function') success(mockPos);
                    };
                    navigator.geolocation.watchPosition = function(success) {
                        if (typeof success === 'function') success(mockPos);
                        return 1;
                    };
                }

                if (!document.getElementById('w24h-radar-style')) {
                    var style = document.createElement('style');
                    style.id = 'w24h-radar-style';
                    style.innerHTML = '.my-location, .leaflet-marker-icon.my-location { display: none !important; } ' +
                        '.w24h-pin-wrap { display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%); pointer-events: none; } ' +
                        '.w24h-pin-badge { background: rgba(15, 23, 42, 0.92); color: #ffffff; border: 1.5px solid #38bdf8; border-radius: 8px; padding: 2px 7px; font-size: 11px; font-weight: 700; white-space: nowrap; box-shadow: 0 2px 6px rgba(0,0,0,0.45); font-family: sans-serif; } ' +
                        '.w24h-pin-dot { width: 11px; height: 11px; background: #38bdf8; border: 2px solid #ffffff; border-radius: 50%; margin-top: 2px; box-shadow: 0 0 8px #38bdf8; }';
                    document.head.appendChild(style);
                }

                var attempts = 0;
                var attachPin = function() {
                    attempts++;
                    var L = window.L;
                    var mapObj = (window.W && window.W.map) ? window.W.map : (window.map || null);
                    if (L && mapObj && typeof mapObj.addLayer === 'function') {
                        if (window.__w24hMarker) {
                            try { mapObj.removeLayer(window.__w24hMarker); } catch (e) {}
                        }
                        var icon = L.divIcon({
                            className: 'w24h-custom-div-icon',
                            html: '<div class="w24h-pin-wrap"><div class="w24h-pin-badge">📍 ' + targetLabel + '</div><div class="w24h-pin-dot"></div></div>',
                            iconSize: [0, 0],
                            iconAnchor: [0, 0]
                        });
                        window.__w24hMarker = L.marker([targetLat, targetLon], { icon: icon, interactive: false }).addTo(mapObj);
                        return;
                    }
                    if (attempts < 16) {
                        setTimeout(attachPin, 450);
                    }
                };
                setTimeout(attachPin, 500);
            } catch (e) {}
        })();
    """.trimIndent()

    webView.apply {
        layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
        setBackgroundColor(android.graphics.Color.parseColor("#020617"))
        setLayerType(View.LAYER_TYPE_HARDWARE, null)
        isVerticalScrollBarEnabled = false
        isHorizontalScrollBarEnabled = false
        overScrollMode = View.OVER_SCROLL_NEVER

        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mediaPlaybackRequiresUserGesture = false
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            cacheMode = WebSettings.LOAD_DEFAULT
            useWideViewPort = true
            loadWithOverviewMode = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }

        webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                super.onPageStarted(view, url, favicon)
                onLoadingChanged?.invoke(true)
                view?.evaluateJavascript(locationInjectionScript, null)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                view?.evaluateJavascript(locationInjectionScript, null)
                onLoadingChanged?.invoke(false)
            }

            override fun onRenderProcessGone(
                view: WebView?,
                detail: RenderProcessGoneDetail?
            ): Boolean {
                onFallbackNeeded("Tiến trình kết xuất đồ họa WebView gặp sự cố.")
                return true
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
            }
        }

        webChromeClient = object : WebChromeClient() {
            override fun onJsAlert(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
                result?.confirm()
                val msg = message.orEmpty()
                if (msg.contains("radar failed", ignoreCase = true) ||
                    msg.contains("webgl", ignoreCase = true) ||
                    msg.contains("hardware", ignoreCase = true) ||
                    msg.contains("graphics", ignoreCase = true)
                ) {
                    onFallbackNeeded("Radar Windy không hỗ trợ WebGL trên thiết bị này.")
                }
                return true
            }

            override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
                result?.confirm()
                return true
            }

            override fun onJsPrompt(view: WebView?, url: String?, message: String?, defaultValue: String?, result: JsPromptResult?): Boolean {
                result?.confirm()
                return true
            }

            override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                val msg = consoleMessage?.message().orEmpty()
                if (msg.contains("webgl", ignoreCase = true) &&
                    (msg.contains("failed", ignoreCase = true) ||
                        msg.contains("context lost", ignoreCase = true) ||
                        msg.contains("not supported", ignoreCase = true) ||
                        msg.contains("error", ignoreCase = true))
                ) {
                    onFallbackNeeded("WebGL error: $msg")
                }
                return true
            }
        }

        loadUrl(url)
    }
}

@Composable
private fun LayerPill(
    title: String,
    isSelected: Boolean,
    isDark: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val activeColor = if (isDark) Color(0xFF38BDF8) else Color(0xFF0284C7)
    val bgColor = if (isSelected) {
        activeColor.copy(alpha = if (isDark) 0.22f else 0.15f)
    } else {
        if (isDark) Color.White.copy(alpha = 0.06f) else Color(0xFFF1F5F9)
    }
    val borderColor = if (isSelected) {
        activeColor.copy(alpha = 0.45f)
    } else {
        if (isDark) Color.White.copy(alpha = 0.08f) else Color(0x150F172A)
    }

    Box(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(bgColor)
            .border(if (isSelected) 1.dp else 0.5.dp, borderColor, RoundedCornerShape(10.dp))
            .clickable { onClick() }
            .padding(horizontal = 4.dp, vertical = 7.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = title,
            color = if (isSelected) activeColor else (if (isDark) Color.White.copy(alpha = 0.75f) else Color(0xFF334155)),
            fontSize = 11.sp,
            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
            textAlign = TextAlign.Center,
            maxLines = 1,
            softWrap = false,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun RadarLegendBar(isDark: Boolean = true) {
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = "Lượng mưa:",
                color = if (isDark) Color.White.copy(alpha = 0.65f) else Color(0xFF334155),
                fontSize = 10.sp,
                fontWeight = FontWeight.Medium
            )
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                LegendPill(color = Color(0xFF22C55E), label = "Mưa nhỏ", isDark = isDark)
                LegendPill(color = Color(0xFFEAB308), label = "Vừa", isDark = isDark)
                LegendPill(color = Color(0xFFF97316), label = "To", isDark = isDark)
                LegendPill(color = Color(0xFFA855F7), label = "Dông sét", isDark = isDark)
            }
        }
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(3.dp)
                .clip(RoundedCornerShape(2.dp))
                .background(RadarLegendGradient)
        )
    }
}

@Composable
private fun LegendPill(color: Color, label: String, isDark: Boolean = true) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .size(6.dp)
                .background(color, CircleShape)
        )
        Spacer(modifier = Modifier.width(3.dp))
        Text(
            text = label,
            color = if (isDark) Color.White.copy(alpha = 0.85f) else Color(0xFF334155),
            fontSize = 9.5.sp,
            maxLines = 1
        )
    }
}
