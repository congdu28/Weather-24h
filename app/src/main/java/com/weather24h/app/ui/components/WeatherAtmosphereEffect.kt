package com.weather24h.app.ui.components

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Canvas as ComposeCanvas
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.RadialGradientShader
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.repeatOnLifecycle
import com.weather24h.app.data.model.WeatherType
import com.weather24h.app.ui.theme.AtmospherePerformanceMode
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

/**
 * Động cơ hiệu ứng khí quyển thời tiết tối ưu hiệu năng cao (Zero-GC, Scroll-Aware Atmosphere Engine)
 *
 * Cải tiến chuyên sâu cho máy cấu hình thấp & cuộn 60/120 FPS:
 * 1. TỰ ĐỘNG TẠM DỪNG KHI ĐANG CUỘN (`isScrollingProvider`): Giải phóng 100% GPU/CPU cho LazyColumn
 *    khi người dùng vuốt cuộn; khi dừng cuộn tự nối tiếp mượt mà đúng pha chuyển động (không giật nhảy).
 * 2. TỰ ĐỘNG TẠM DỪNG KHI ẨN NỀN (Lifecycle STARTED): Không đốt pin/GPU khi người dùng thoát app.
 * 3. GIỚI HẠN FPS THÔNG MINH THEO CHẾ ĐỘ:
 *    - HIGH_QUALITY: ~60 FPS
 *    - BALANCED: ~30 FPS (tự giảm về ~20 FPS + ít hạt hơn trên máy RAM thấp / Tiết kiệm pin)
 *    - BATTERY_SAVER: ~18 FPS, tối giản hiệu ứng nặng
 * 4. ZERO-GC TRONG FRAME DRAW:
 *    - Tiền kết xuất texture mây mềm vào 1 ImageBitmap 96x96 (vẽ bằng GPU textured quad thay vì 33 RadialGradient/frame).
 *    - Tái sử dụng Path & cache sẵn Brush tĩnh trong `drawWithCache` (không cấp phát Path/List/Shader mỗi khung hình).
 *    - Mưa & bụi nắng dùng nét vẽ và vòng tròn phẳng tăng tốc phần cứng thay vì hàng chục Shader mỗi frame.
 */
@Composable
fun WeatherAtmosphereEffect(
    type: WeatherType,
    isDay: Boolean,
    isScrollingProvider: () -> Boolean = { false },
    isPowerSaveMode: Boolean = false,
    isLowEndDevice: Boolean = false,
    performanceMode: AtmospherePerformanceMode = AtmospherePerformanceMode.BALANCED,
    modifier: Modifier = Modifier
) {
    val isLightweight = when (performanceMode) {
        AtmospherePerformanceMode.BATTERY_SAVER -> true
        AtmospherePerformanceMode.HIGH_QUALITY -> false
        AtmospherePerformanceMode.BALANCED -> isPowerSaveMode || isLowEndDevice
    }

    val targetFrameIntervalNanos = remember(performanceMode, isLightweight) {
        when {
            performanceMode == AtmospherePerformanceMode.HIGH_QUALITY && !isPowerSaveMode -> 16_666_666L // ~60 FPS
            performanceMode == AtmospherePerformanceMode.BATTERY_SAVER || isLightweight -> 50_000_000L   // ~20 FPS
            else -> 33_333_333L                                                                          // ~30 FPS
        }
    }

    // Đồng hồ thời gian duy nhất (tính bằng giây), chỉ đọc trong pha Draw -> ZERO recomposition!
    val elapsedSeconds = remember { mutableFloatStateOf(0f) }
    val lifecycleOwner = LocalLifecycleOwner.current
    val currentScrollingProvider by rememberUpdatedState(isScrollingProvider)

    LaunchedEffect(lifecycleOwner, targetFrameIntervalNanos) {
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            var lastTickNanos = 0L
            var lastEmitNanos = 0L
            while (true) {
                withFrameNanos { frameNanos ->
                    if (lastTickNanos == 0L) {
                        lastTickNanos = frameNanos
                        lastEmitNanos = frameNanos
                        return@withFrameNanos
                    }
                    // Khi đang cuộn trang: tạm đóng băng nền khí quyển để dành trọn 100% GPU cho cuộn mượt
                    if (currentScrollingProvider()) {
                        lastTickNanos = frameNanos
                        return@withFrameNanos
                    }
                    val sinceEmit = frameNanos - lastEmitNanos
                    if (sinceEmit >= targetFrameIntervalNanos) {
                        val deltaSec = ((frameNanos - lastTickNanos).coerceIn(0L, 100_000_000L)) / 1_000_000_000f
                        elapsedSeconds.floatValue = (elapsedSeconds.floatValue + deltaSec) % 3600f
                        lastEmitNanos = frameNanos
                    }
                    lastTickNanos = frameNanos
                }
            }
        }
    }

    // Mảng hạt tĩnh được khởi tạo 1 lần duy nhất (Deterministic seed để ổn định thị giác)
    val rainDrops = remember {
        val rng = Random(42)
        List(72) {
            val isFg = rng.nextFloat() > 0.45f
            RainDropParticle(
                xRatio = rng.nextFloat(),
                yRatio = rng.nextFloat(),
                speed = if (isFg) rng.nextFloat() * 0.4f + 0.9f else rng.nextFloat() * 0.3f + 0.6f,
                length = if (isFg) rng.nextFloat() * 14f + 26f else rng.nextFloat() * 8f + 15f,
                thickness = if (isFg) 1.8f else 1.1f,
                alpha = if (isFg) rng.nextFloat() * 0.30f + 0.42f else rng.nextFloat() * 0.18f + 0.22f
            )
        }
    }

    val splashPoints = remember {
        val rng = Random(77)
        List(10) {
            SplashSite(
                xRatio = rng.nextFloat(),
                yRatio = rng.nextFloat() * 0.18f + 0.80f,
                phaseOffset = rng.nextFloat(),
                maxRadius = rng.nextFloat() * 9f + 10f
            )
        }
    }

    val dustMotes = remember {
        val rng = Random(101)
        List(24) {
            DustMoteParticle(
                xRatio = rng.nextFloat(),
                yRatio = rng.nextFloat() * 0.65f + 0.05f,
                radius = rng.nextFloat() * 2.2f + 1.2f,
                driftSpeed = rng.nextFloat() * 0.4f + 0.3f,
                phase = rng.nextFloat() * 6.28f,
                baseAlpha = rng.nextFloat() * 0.40f + 0.28f
            )
        }
    }

    val starField = remember {
        val rng = Random(202)
        List(52) { index ->
            val hasSpikes = index % 9 == 0
            val size = if (hasSpikes) rng.nextFloat() * 1.4f + 2.3f else rng.nextFloat() * 1.0f + 1.0f
            StarParticle(
                xRatio = rng.nextFloat(),
                yRatio = rng.nextFloat() * 0.72f,
                radius = size,
                twinkleSpeed = rng.nextFloat() * 1.4f + 0.7f,
                phase = rng.nextFloat() * 6.28f,
                baseAlpha = if (hasSpikes) 0.92f else rng.nextFloat() * 0.48f + 0.32f,
                hasCrossSpikes = hasSpikes
            )
        }
    }

    val snowFlakes = remember {
        val rng = Random(303)
        List(48) {
            SnowFlakeParticle(
                xRatio = rng.nextFloat(),
                yRatio = rng.nextFloat(),
                radius = rng.nextFloat() * 3.2f + 1.5f,
                speed = rng.nextFloat() * 0.4f + 0.5f,
                swayAmplitude = rng.nextFloat() * 16f + 8f,
                phase = rng.nextFloat() * 6.28f,
                alpha = rng.nextFloat() * 0.42f + 0.48f
            )
        }
    }

    val partlyCloudyClouds = remember {
        listOf(
            CloudMass(
                startXRatio = 0.05f, yRatio = 0.06f, widthRatio = 0.75f, heightRatio = 0.22f,
                speed = 0.12f, baseAlpha = 0.78f,
                puffs = listOf(
                    CloudPuff(0.16f, 0.58f, 0.22f, 0.38f, 0.85f),
                    CloudPuff(0.42f, 0.40f, 0.30f, 0.48f, 1.0f),
                    CloudPuff(0.72f, 0.48f, 0.26f, 0.42f, 0.90f)
                )
            ),
            CloudMass(
                startXRatio = 0.55f, yRatio = 0.18f, widthRatio = 0.80f, heightRatio = 0.24f,
                speed = 0.08f, baseAlpha = 0.72f,
                puffs = listOf(
                    CloudPuff(0.20f, 0.52f, 0.26f, 0.40f, 0.85f),
                    CloudPuff(0.50f, 0.36f, 0.34f, 0.52f, 1.0f),
                    CloudPuff(0.78f, 0.48f, 0.28f, 0.44f, 0.88f)
                )
            )
        )
    }

    val overcastClouds = remember {
        listOf(
            CloudMass(
                startXRatio = 0.0f, yRatio = 0.02f, widthRatio = 1.15f, heightRatio = 0.26f,
                speed = 0.06f, baseAlpha = 0.84f,
                puffs = listOf(
                    CloudPuff(0.14f, 0.50f, 0.32f, 0.48f, 0.88f),
                    CloudPuff(0.46f, 0.36f, 0.38f, 0.56f, 1.0f),
                    CloudPuff(0.78f, 0.44f, 0.34f, 0.50f, 0.92f)
                )
            ),
            CloudMass(
                startXRatio = 0.30f, yRatio = 0.15f, widthRatio = 1.08f, heightRatio = 0.26f,
                speed = 0.10f, baseAlpha = 0.78f,
                puffs = listOf(
                    CloudPuff(0.16f, 0.50f, 0.30f, 0.45f, 0.88f),
                    CloudPuff(0.48f, 0.34f, 0.38f, 0.54f, 1.0f),
                    CloudPuff(0.80f, 0.46f, 0.32f, 0.46f, 0.90f)
                )
            )
        )
    }

    val stormClouds = remember {
        listOf(
            CloudMass(
                startXRatio = 0.0f, yRatio = 0.02f, widthRatio = 1.15f, heightRatio = 0.30f,
                speed = 0.07f, baseAlpha = 0.88f,
                puffs = listOf(
                    CloudPuff(0.18f, 0.42f, 0.36f, 0.56f, 0.95f),
                    CloudPuff(0.50f, 0.32f, 0.44f, 0.62f, 1.0f),
                    CloudPuff(0.82f, 0.40f, 0.38f, 0.58f, 0.92f)
                )
            ),
            CloudMass(
                startXRatio = 0.22f, yRatio = 0.15f, widthRatio = 1.05f, heightRatio = 0.26f,
                speed = 0.12f, baseAlpha = 0.80f,
                puffs = listOf(
                    CloudPuff(0.22f, 0.46f, 0.34f, 0.52f, 0.90f),
                    CloudPuff(0.55f, 0.36f, 0.38f, 0.56f, 1.0f),
                    CloudPuff(0.84f, 0.48f, 0.32f, 0.48f, 0.85f)
                )
            )
        )
    }

    // Texture mây tròn mềm pre-rendered 1 lần duy nhất (96x96px -> ~36KB RAM, vẽ siêu tốc bằng GPU quad)
    val cloudPuffBitmap = remember { createSoftCloudPuffBitmap() }

    // Reusable Path & Stroke objects -> ZERO allocation mỗi frame
    val scratchPath = remember { Path() }
    val lightningMainPath = remember { Path() }
    val lightningBranch1 = remember { Path() }
    val lightningBranch2 = remember { Path() }

    val rainCount = if (isLightweight) 32 else rainDrops.size
    val splashCount = if (isLightweight) 5 else splashPoints.size
    val dustCount = if (isLightweight) 10 else dustMotes.size
    val starCount = if (isLightweight) 24 else starField.size
    val snowCount = if (isLightweight) 22 else snowFlakes.size

    Spacer(
        modifier = modifier
            .fillMaxSize()
            .drawWithCache {
                val width = size.width
                val height = size.height
                val sunCenter = Offset(width * 0.50f, height * 0.045f)
                val moonCenter = Offset(width * 0.80f, height * 0.09f)
                val sunBaseRadius = (width * 0.32f).coerceAtLeast(1f)
                val moonHaloRadius = (width * 0.28f).coerceAtLeast(1f)
                val rayLength = (height * 0.68f).coerceAtLeast(1f)

                // Cache sẵn toàn bộ Brush tĩnh (chỉ tạo lại khi size / weatherType / isDay đổi)
                val sunBloomBrush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFFFEF08A).copy(alpha = if (type == WeatherType.CLOUDY) 0.25f else 0.34f),
                        Color(0xFFFDE047).copy(alpha = if (type == WeatherType.CLOUDY) 0.16f else 0.22f),
                        Color(0xFFF59E0B).copy(alpha = 0.09f),
                        Color.Transparent
                    ),
                    center = sunCenter,
                    radius = sunBaseRadius * 2.3f
                )
                val sunInnerBrush = Brush.radialGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.82f),
                        Color(0xFFFEF9C3).copy(alpha = 0.58f),
                        Color(0xFFFDE047).copy(alpha = 0.22f),
                        Color.Transparent
                    ),
                    center = sunCenter,
                    radius = sunBaseRadius * 1.05f
                )
                val sunCoreBrush = Brush.radialGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.96f),
                        Color(0xFFFEF9C3).copy(alpha = 0.88f),
                        Color(0xFFFDE047).copy(alpha = 0.45f)
                    ),
                    center = sunCenter,
                    radius = sunBaseRadius * 0.38f
                )
                val godRayBrush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFFFEF9C3).copy(alpha = if (type == WeatherType.CLOUDY) 0.09f else 0.14f),
                        Color(0xFFFDE047).copy(alpha = if (type == WeatherType.CLOUDY) 0.04f else 0.07f),
                        Color.Transparent
                    ),
                    center = sunCenter,
                    radius = rayLength
                )
                val moonHaloBrush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFFBAE6FD).copy(alpha = 0.22f),
                        Color(0xFFE2E8F0).copy(alpha = 0.10f),
                        Color.Transparent
                    ),
                    center = moonCenter,
                    radius = moonHaloRadius
                )
                val auroraBrush = Brush.verticalGradient(
                    colors = listOf(
                        Color(0xFF34D399).copy(alpha = 0.08f),
                        Color(0xFF818CF8).copy(alpha = 0.06f),
                        Color.Transparent
                    ),
                    startY = 0f,
                    endY = height * 0.32f
                )
                val stormBottomMist = Brush.verticalGradient(
                    0.72f to Color.Transparent,
                    1.0f to Color(0xFFBAE6FD).copy(alpha = 0.16f),
                    startY = 0f,
                    endY = height
                )
                val rainBottomMist = Brush.verticalGradient(
                    0.76f to Color.Transparent,
                    1.0f to Color.White.copy(alpha = if (type == WeatherType.RAIN) 0.12f else 0.07f),
                    startY = 0f,
                    endY = height
                )
                val snowBottomMist = Brush.verticalGradient(
                    0.80f to Color.Transparent,
                    1.0f to Color(0xFFE0F2FE).copy(alpha = 0.16f),
                    startY = 0f,
                    endY = height
                )

                // Pre-build lightning geometry 1 lần theo size
                val boltStartX = width * 0.52f
                lightningMainPath.reset()
                lightningMainPath.moveTo(boltStartX, 0f)
                lightningMainPath.lineTo(boltStartX - 26f, height * 0.14f)
                lightningMainPath.lineTo(boltStartX + 18f, height * 0.22f)
                lightningMainPath.lineTo(boltStartX - 38f, height * 0.38f)
                lightningMainPath.lineTo(boltStartX + 12f, height * 0.46f)
                lightningMainPath.lineTo(boltStartX - 24f, height * 0.62f)
                lightningMainPath.lineTo(boltStartX + 8f, height * 0.72f)
                lightningMainPath.lineTo(boltStartX - 14f, height * 0.82f)

                lightningBranch1.reset()
                lightningBranch1.moveTo(boltStartX - 38f, height * 0.38f)
                lightningBranch1.lineTo(boltStartX - 78f, height * 0.45f)
                lightningBranch1.lineTo(boltStartX - 95f, height * 0.54f)
                lightningBranch1.lineTo(boltStartX - 120f, height * 0.60f)

                lightningBranch2.reset()
                lightningBranch2.moveTo(boltStartX + 12f, height * 0.46f)
                lightningBranch2.lineTo(boltStartX + 45f, height * 0.52f)
                lightningBranch2.lineTo(boltStartX + 58f, height * 0.61f)

                // Pre-cached ColorFilter cho mây (tránh tạo ColorFilter lặp lại mỗi khung hình)
                val dayCloudShadeFilter = ColorFilter.tint(Color(0xFF5B7D9E))
                val overcastShadeFilter = ColorFilter.tint(Color(0xFF476785))
                val nightCloudShadeFilter = ColorFilter.tint(Color(0xFF1E293B))
                val nightCloudTopFilter = ColorFilter.tint(Color(0xFFE2E8F0))
                val rainCloudShadeFilter = ColorFilter.tint(Color(0xFF1E293B))
                val rainCloudTopFilter = ColorFilter.tint(Color(0xFFCBD5E1))
                val stormCloudShadeFilter = ColorFilter.tint(Color(0xFF0F172A))
                val stormCloudTopFilter = ColorFilter.tint(Color(0xFFC084FC))

                val boltPurpleStroke = Stroke(width = 7.5f, cap = StrokeCap.Round)
                val boltCyanStroke = Stroke(width = 3.8f, cap = StrokeCap.Round)
                val boltCoreStroke = Stroke(width = 2.0f, cap = StrokeCap.Round)
                val rippleStroke = Stroke(width = 1.0f)

                onDrawBehind {
                    val t = elapsedSeconds.floatValue
                    val mainLoop = (t / 2.2f) % 1f
                    val breathingPulse = 0.875f + 0.125f * sin(t * 1.745f)
                    val slowDrift = (t / 28.0f) % 1f

                    when {
                        // 1. DÔNG BÃO & SẤM SÉT
                        type == WeatherType.THUNDERSTORM -> {
                            val stormFlash = computeStormFlash(t)
                            drawTexturedClouds(
                                bitmap = cloudPuffBitmap,
                                clouds = stormClouds,
                                driftProgress = slowDrift,
                                width = width,
                                height = height,
                                shadeFilter = stormCloudShadeFilter,
                                topFilter = if (stormFlash > 0.1f) stormCloudTopFilter else rainCloudTopFilter,
                                flashBoost = stormFlash * 0.4f,
                                isLightweight = isLightweight
                            )

                            if (stormFlash > 0.05f) {
                                drawRect(
                                    color = Color(0xFFC084FC).copy(alpha = (stormFlash * 0.34f).coerceIn(0f, 0.55f)),
                                    size = size
                                )
                                if (stormFlash > 0.35f) {
                                    val purpleAlpha = (stormFlash * 0.55f).coerceIn(0f, 0.75f)
                                    val cyanAlpha = (stormFlash * 0.70f).coerceIn(0f, 0.85f)
                                    val coreAlpha = stormFlash.coerceIn(0f, 0.96f)
                                    drawPath(lightningMainPath, Color(0xFFA855F7).copy(alpha = purpleAlpha), style = boltPurpleStroke)
                                    drawPath(lightningBranch1, Color(0xFFA855F7).copy(alpha = purpleAlpha * 0.8f), style = boltCyanStroke)
                                    drawPath(lightningMainPath, Color(0xFF38BDF8).copy(alpha = cyanAlpha), style = boltCyanStroke)
                                    drawPath(lightningBranch1, Color(0xFF38BDF8).copy(alpha = cyanAlpha * 0.8f), style = boltCoreStroke)
                                    drawPath(lightningBranch2, Color(0xFF38BDF8).copy(alpha = cyanAlpha * 0.75f), style = boltCoreStroke)
                                    drawPath(lightningMainPath, Color.White.copy(alpha = coreAlpha), style = boltCoreStroke)
                                }
                            }

                            drawRainStreaksFast(rainDrops, rainCount, mainLoop, width, height, speedMultiplier = 1.6f, isHeavy = true)
                            if (!isLightweight) {
                                drawWaterSplashesFast(splashPoints, splashCount, mainLoop, width, height, intensity = 1.4f, rippleStroke = rippleStroke)
                            }
                            drawRect(brush = stormBottomMist, size = size)
                        }

                        // 2. MƯA & MƯA PHÙN
                        type == WeatherType.RAIN || type == WeatherType.DRIZZLE -> {
                            val isHeavy = type == WeatherType.RAIN
                            val speed = if (isHeavy) 1.25f else 0.75f
                            drawTexturedClouds(
                                bitmap = cloudPuffBitmap,
                                clouds = stormClouds,
                                driftProgress = slowDrift * 0.7f,
                                width = width,
                                height = height,
                                shadeFilter = rainCloudShadeFilter,
                                topFilter = rainCloudTopFilter,
                                isLightweight = isLightweight
                            )
                            drawRainStreaksFast(rainDrops, rainCount, mainLoop, width, height, speedMultiplier = speed, isHeavy = isHeavy)
                            if (!isLightweight) {
                                drawWaterSplashesFast(splashPoints, splashCount, mainLoop, width, height, intensity = if (isHeavy) 1.0f else 0.5f, rippleStroke = rippleStroke)
                            }
                            drawRect(brush = rainBottomMist, size = size)
                        }

                        // 3. TRỜI NẮNG / CÓ MÂY BAN NGÀY
                        (type == WeatherType.CLEAR || type == WeatherType.PARTLY_CLOUDY) && isDay -> {
                            val godRaySway = sin(t * 0.35f) * 10f
                            drawCachedSun(
                                sunCenter = sunCenter,
                                sunBaseRadius = sunBaseRadius,
                                sunBloomBrush = sunBloomBrush,
                                sunInnerBrush = sunInnerBrush,
                                sunCoreBrush = sunCoreBrush,
                                godRayBrush = godRayBrush,
                                scratchPath = scratchPath,
                                width = width,
                                rayLength = rayLength,
                                swayAngle = godRaySway,
                                alphaPulse = breathingPulse,
                                isLightweight = isLightweight
                            )
                            drawSolarMotesFast(dustMotes, dustCount, mainLoop, width, height)
                            if (type == WeatherType.PARTLY_CLOUDY) {
                                drawTexturedClouds(
                                    bitmap = cloudPuffBitmap,
                                    clouds = partlyCloudyClouds,
                                    driftProgress = slowDrift,
                                    width = width,
                                    height = height,
                                    shadeFilter = dayCloudShadeFilter,
                                    topFilter = null,
                                    isLightweight = isLightweight
                                )
                            }
                        }

                        // 4. NHIỀU MÂY BAN NGÀY
                        type == WeatherType.CLOUDY && isDay -> {
                            val godRaySway = sin(t * 0.35f) * 10f
                            drawCachedSun(
                                sunCenter = sunCenter,
                                sunBaseRadius = sunBaseRadius,
                                sunBloomBrush = sunBloomBrush,
                                sunInnerBrush = sunInnerBrush,
                                sunCoreBrush = sunCoreBrush,
                                godRayBrush = godRayBrush,
                                scratchPath = scratchPath,
                                width = width,
                                rayLength = rayLength,
                                swayAngle = godRaySway,
                                alphaPulse = breathingPulse,
                                isLightweight = isLightweight
                            )
                            drawTexturedClouds(
                                bitmap = cloudPuffBitmap,
                                clouds = overcastClouds,
                                driftProgress = slowDrift,
                                width = width,
                                height = height,
                                shadeFilter = overcastShadeFilter,
                                topFilter = null,
                                isLightweight = isLightweight
                            )
                            drawSolarMotesFast(dustMotes, minOf(dustCount, 12), mainLoop, width, height)
                        }

                        // 5. BẦU TRỜI ĐÊM SAO & CỰC QUANG
                        !isDay && (type == WeatherType.CLEAR || type == WeatherType.PARTLY_CLOUDY || type == WeatherType.CLOUDY) -> {
                            drawCircle(brush = moonHaloBrush, center = moonCenter, radius = moonHaloRadius, alpha = breathingPulse)
                            val moonR = width * 0.068f
                            drawCircle(color = Color(0xFFF8FAFC).copy(alpha = 0.95f), center = moonCenter, radius = moonR)
                            drawCircle(color = Color(0xFFCBD5E1).copy(alpha = 0.35f), center = moonCenter + Offset(-moonR * 0.25f, -moonR * 0.15f), radius = moonR * 0.28f)
                            drawCircle(color = Color(0xFF94A3B8).copy(alpha = 0.28f), center = moonCenter + Offset(moonR * 0.20f, moonR * 0.25f), radius = moonR * 0.22f)

                            if (!isLightweight) {
                                drawAuroraRibbonFast(scratchPath, auroraBrush, width, height, slowDrift, breathingPulse)
                            }
                            drawStarFieldFast(starField, starCount, breathingPulse, width, height, isLightweight)

                            if (!isLightweight) {
                                val meteorProgress = computeMeteorProgress(t)
                                if (meteorProgress in 0.01f..0.99f) {
                                    drawShootingMeteorFast(width, height, meteorProgress)
                                }
                            }

                            if (type == WeatherType.PARTLY_CLOUDY || type == WeatherType.CLOUDY) {
                                val nightClouds = if (type == WeatherType.CLOUDY) overcastClouds else partlyCloudyClouds
                                drawTexturedClouds(
                                    bitmap = cloudPuffBitmap,
                                    clouds = nightClouds,
                                    driftProgress = slowDrift,
                                    width = width,
                                    height = height,
                                    shadeFilter = nightCloudShadeFilter,
                                    topFilter = nightCloudTopFilter,
                                    isLightweight = isLightweight
                                )
                            }
                        }

                        // 6. SƯƠNG MÙ KHÍ QUYỂN
                        type == WeatherType.FOG -> {
                            drawRollingMistFast(scratchPath, width, height, slowDrift, breathingPulse, isLightweight)
                        }

                        // 7. TUYẾT RƠI
                        type == WeatherType.SNOW -> {
                            drawSnowfallFast(snowFlakes, snowCount, mainLoop, width, height)
                            drawRect(brush = snowBottomMist, size = size)
                        }
                    }
                }
            }
    )
}

// =====================================================================================
// PRE-RENDERED SOFT CLOUD PUFF BITMAP (1 LẦN DUY NHẤT - VẼ BẰNG GPU TEXTURED QUAD)
// =====================================================================================

private fun createSoftCloudPuffBitmap(): ImageBitmap {
    val size = 96
    val bitmap = ImageBitmap(size, size)
    val canvas = ComposeCanvas(bitmap)
    val paint = Paint().apply {
        isAntiAlias = true
        shader = RadialGradientShader(
            center = Offset(size / 2f, size / 2f),
            radius = size / 2f,
            colors = listOf(
                Color.White.copy(alpha = 0.95f),
                Color.White.copy(alpha = 0.55f),
                Color.White.copy(alpha = 0.14f),
                Color.Transparent
            ),
            colorStops = listOf(0f, 0.45f, 0.78f, 1f)
        )
    }
    canvas.drawCircle(Offset(size / 2f, size / 2f), size / 2f, paint)
    return bitmap
}

// =====================================================================================
// DATA CLASSES CHO HẠT HIỆU ỨNG (PRE-ALLOCATED)
// =====================================================================================

private data class RainDropParticle(
    val xRatio: Float,
    val yRatio: Float,
    val speed: Float,
    val length: Float,
    val thickness: Float,
    val alpha: Float
)

private data class SplashSite(
    val xRatio: Float,
    val yRatio: Float,
    val phaseOffset: Float,
    val maxRadius: Float
)

private data class DustMoteParticle(
    val xRatio: Float,
    val yRatio: Float,
    val radius: Float,
    val driftSpeed: Float,
    val phase: Float,
    val baseAlpha: Float
)

private data class StarParticle(
    val xRatio: Float,
    val yRatio: Float,
    val radius: Float,
    val twinkleSpeed: Float,
    val phase: Float,
    val baseAlpha: Float,
    val hasCrossSpikes: Boolean
)

private data class SnowFlakeParticle(
    val xRatio: Float,
    val yRatio: Float,
    val radius: Float,
    val speed: Float,
    val swayAmplitude: Float,
    val phase: Float,
    val alpha: Float
)

private data class CloudPuff(
    val relX: Float,
    val relY: Float,
    val radiusX: Float,
    val radiusY: Float,
    val alphaRatio: Float
)

private data class CloudMass(
    val startXRatio: Float,
    val yRatio: Float,
    val widthRatio: Float,
    val heightRatio: Float,
    val speed: Float,
    val baseAlpha: Float,
    val puffs: List<CloudPuff>
)

// =====================================================================================
// TIMELINE HELPERS (KHÔNG CẦN INFINITE TRANSITION RIÊNG BIỆT)
// =====================================================================================

private fun computeStormFlash(t: Float): Float {
    val cycle = (t % 6.8f) * 1000f
    return when {
        cycle < 4800f || cycle > 5160f -> 0f
        cycle < 4860f -> ((cycle - 4800f) / 60f) * 0.75f
        cycle < 4910f -> 0.75f - ((cycle - 4860f) / 50f) * 0.57f
        cycle < 4980f -> 0.18f + ((cycle - 4910f) / 70f) * 0.82f
        cycle < 5050f -> 1.0f - ((cycle - 4980f) / 70f) * 0.65f
        else -> (0.35f * (1f - (cycle - 5050f) / 110f)).coerceAtLeast(0f)
    }
}

private fun computeMeteorProgress(t: Float): Float {
    val cycle = (t % 8.5f) * 1000f
    return if (cycle in 5800f..6900f) (cycle - 5800f) / 1100f else 0f
}

// =====================================================================================
// HARDWARE-ACCELERATED ZERO-ALLOCATION DRAW FUNCTIONS
// =====================================================================================

private fun DrawScope.drawTexturedClouds(
    bitmap: ImageBitmap,
    clouds: List<CloudMass>,
    driftProgress: Float,
    width: Float,
    height: Float,
    shadeFilter: ColorFilter,
    topFilter: ColorFilter?,
    flashBoost: Float = 0f,
    isLightweight: Boolean
) {
    val totalSpan = width * 1.8f
    val cloudLimit = if (isLightweight) 1 else clouds.size
    for (cIdx in 0 until cloudLimit) {
        val cloud = clouds[cIdx]
        val driftX = driftProgress * cloud.speed * totalSpan
        val cloudBaseX = ((cloud.startXRatio * width + driftX) % totalSpan) - width * 0.4f
        val cloudBaseY = cloud.yRatio * height
        val cloudW = cloud.widthRatio * width
        val cloudH = cloud.heightRatio * height

        val puffs = cloud.puffs
        for (pIdx in puffs.indices) {
            val puff = puffs[pIdx]
            val cx = cloudBaseX + puff.relX * cloudW
            val cy = cloudBaseY + puff.relY * cloudH
            val rx = puff.radiusX * cloudW
            val ry = puff.radiusY * cloudH
            // Bỏ qua cụm mây nằm hoàn toàn ngoài khung nhìn
            if (cx + rx < 0f || cx - rx > width) continue

            val effectiveAlpha = (cloud.baseAlpha * puff.alphaRatio + flashBoost).coerceIn(0f, 0.92f)

            // Pass 1: Đế bóng mây mềm (chỉ vẽ khi không ở chế độ siêu nhẹ)
            if (!isLightweight) {
                drawImage(
                    image = bitmap,
                    dstOffset = IntOffset((cx - rx).roundToInt(), (cy - ry * 0.62f).roundToInt()),
                    dstSize = IntSize((rx * 2f).roundToInt().coerceAtLeast(1), (ry * 1.75f).roundToInt().coerceAtLeast(1)),
                    alpha = (effectiveAlpha * 0.55f).coerceIn(0f, 1f),
                    colorFilter = shadeFilter
                )
            }

            // Pass 2: Thân mây trắng sáng thể tích
            drawImage(
                image = bitmap,
                dstOffset = IntOffset((cx - rx * 0.92f).roundToInt(), (cy - ry * 0.96f).roundToInt()),
                dstSize = IntSize((rx * 1.84f).roundToInt().coerceAtLeast(1), (ry * 1.78f).roundToInt().coerceAtLeast(1)),
                alpha = (effectiveAlpha * 0.80f).coerceIn(0f, 1f),
                colorFilter = topFilter
            )
        }
    }
}

private fun DrawScope.drawCachedSun(
    sunCenter: Offset,
    sunBaseRadius: Float,
    sunBloomBrush: Brush,
    sunInnerBrush: Brush,
    sunCoreBrush: Brush,
    godRayBrush: Brush,
    scratchPath: Path,
    width: Float,
    rayLength: Float,
    swayAngle: Float,
    alphaPulse: Float,
    isLightweight: Boolean
) {
    drawCircle(brush = sunBloomBrush, center = sunCenter, radius = sunBaseRadius * 2.3f, alpha = alphaPulse)
    drawCircle(brush = sunInnerBrush, center = sunCenter, radius = sunBaseRadius * 1.05f, alpha = alphaPulse)
    drawCircle(brush = sunCoreBrush, center = sunCenter, radius = sunBaseRadius * 0.38f)

    // Chùm tia nắng dùng chung 1 Brush & tái sử dụng 1 Path (Zero-GC)
    val rayCount = if (isLightweight) 3 else 5
    val raySpanAngle = 84f
    val startAngle = 90f - raySpanAngle / 2f
    val step = raySpanAngle / (rayCount - 1)
    val halfWidth = width * 0.055f

    rotate(degrees = swayAngle, pivot = sunCenter) {
        scratchPath.reset()
        for (i in 0 until rayCount) {
            val angleRad = (startAngle + i * step) * (Math.PI / 180.0)
            val endX = sunCenter.x + (cos(angleRad) * rayLength).toFloat()
            val endY = sunCenter.y + (sin(angleRad) * rayLength).toFloat()
            scratchPath.moveTo(sunCenter.x, sunCenter.y)
            scratchPath.lineTo(endX + halfWidth, endY)
            scratchPath.lineTo(endX - halfWidth, endY)
            scratchPath.close()
        }
        drawPath(path = scratchPath, brush = godRayBrush, alpha = alphaPulse)
    }
}

private fun DrawScope.drawRainStreaksFast(
    drops: List<RainDropParticle>,
    count: Int,
    progress: Float,
    width: Float,
    height: Float,
    speedMultiplier: Float,
    isHeavy: Boolean
) {
    val slantX = -18f
    val lengthMult = if (isHeavy) 1.25f else 1.0f
    val limit = minOf(count, drops.size)

    for (i in 0 until limit) {
        val drop = drops[i]
        val currentProgress = (progress * drop.speed * speedMultiplier + drop.yRatio) % 1f
        val startY = currentProgress * (height + 120f) - 60f
        val rawX = drop.xRatio * width + (slantX * currentProgress * 2.2f)
        val startX = ((rawX % width) + width) % width
        val streakLength = drop.length * lengthMult

        val endX = startX + slantX * (streakLength / 40f)
        val endY = startY + streakLength

        drawLine(
            color = Color(0xFFBAE6FD).copy(alpha = drop.alpha),
            start = Offset(startX, startY),
            end = Offset(endX, endY),
            strokeWidth = drop.thickness,
            cap = StrokeCap.Round
        )
    }
}

private fun DrawScope.drawWaterSplashesFast(
    sites: List<SplashSite>,
    count: Int,
    progress: Float,
    width: Float,
    height: Float,
    intensity: Float,
    rippleStroke: Stroke
) {
    val limit = minOf(count, sites.size)
    for (i in 0 until limit) {
        val site = sites[i]
        val cycle = (progress * 2.2f + site.phaseOffset) % 1f
        val splashX = site.xRatio * width
        val splashY = site.yRatio * height

        if (cycle < 0.65f) {
            val rippleScale = cycle / 0.65f
            val rippleRadius = site.maxRadius * rippleScale * intensity
            val rippleAlpha = ((1f - rippleScale) * 0.38f * intensity).coerceIn(0f, 0.55f)
            drawOval(
                color = Color(0xFFBAE6FD).copy(alpha = rippleAlpha),
                topLeft = Offset(splashX - rippleRadius, splashY - rippleRadius * 0.35f),
                size = Size(rippleRadius * 2f, rippleRadius * 0.70f),
                style = rippleStroke
            )
        }
    }
}

private fun DrawScope.drawSolarMotesFast(
    motes: List<DustMoteParticle>,
    count: Int,
    progress: Float,
    width: Float,
    height: Float
) {
    val limit = minOf(count, motes.size)
    for (i in 0 until limit) {
        val mote = motes[i]
        val moteProgress = (progress * mote.driftSpeed + i * 0.033f) % 1f
        val sway = sin(moteProgress * 6.28f + mote.phase) * 20f
        val rawX = mote.xRatio * width + sway
        val curX = ((rawX % width) + width) % width
        val curY = ((mote.yRatio + 1f - moteProgress) % 1f) * (height * 0.70f) + (height * 0.05f)
        val alphaPulse = ((sin(moteProgress * 6.28f + mote.phase) * 0.25f + 0.75f) * mote.baseAlpha).coerceIn(0f, 0.85f)

        val center = Offset(curX, curY)
        drawCircle(color = Color(0xFFFEF08A).copy(alpha = alphaPulse * 0.32f), center = center, radius = mote.radius * 2.0f)
        drawCircle(color = Color.White.copy(alpha = alphaPulse * 0.85f), center = center, radius = mote.radius * 0.85f)
    }
}

private fun DrawScope.drawAuroraRibbonFast(
    scratchPath: Path,
    auroraBrush: Brush,
    width: Float,
    height: Float,
    drift: Float,
    pulse: Float
) {
    val auroraY = height * 0.18f
    val waveOffset = drift * 6.28f
    val segments = 6
    val step = width / segments

    scratchPath.reset()
    scratchPath.moveTo(0f, auroraY)
    for (i in 1..segments) {
        val cx = (i - 0.5f) * step
        val cy = auroraY + sin(i * 0.8f + waveOffset) * 26f
        val ex = i * step
        val ey = auroraY + sin(i * 0.8f + waveOffset + 0.4f) * 18f
        scratchPath.quadraticBezierTo(cx, cy, ex, ey)
    }
    scratchPath.lineTo(width, 0f)
    scratchPath.lineTo(0f, 0f)
    scratchPath.close()

    drawPath(path = scratchPath, brush = auroraBrush, alpha = pulse)
}

private fun DrawScope.drawStarFieldFast(
    stars: List<StarParticle>,
    count: Int,
    pulse: Float,
    width: Float,
    height: Float,
    isLightweight: Boolean
) {
    val limit = minOf(count, stars.size)
    for (i in 0 until limit) {
        val star = stars[i]
        val starX = star.xRatio * width
        val starY = star.yRatio * height
        val twinkle = sin(pulse * 6.28f * star.twinkleSpeed + star.phase) * 0.38f + 0.62f
        val alpha = (star.baseAlpha * twinkle).coerceIn(0.18f, 0.96f)

        drawCircle(color = Color.White.copy(alpha = alpha), center = Offset(starX, starY), radius = star.radius)

        if (!isLightweight && star.hasCrossSpikes && alpha > 0.65f) {
            val spikeLen = star.radius * 2.6f
            val spikeColor = Color.White.copy(alpha = (alpha * 0.50f).coerceIn(0f, 0.65f))
            drawLine(color = spikeColor, start = Offset(starX - spikeLen, starY), end = Offset(starX + spikeLen, starY), strokeWidth = 0.8f)
            drawLine(color = spikeColor, start = Offset(starX, starY - spikeLen), end = Offset(starX, starY + spikeLen), strokeWidth = 0.8f)
        }
    }
}

private fun DrawScope.drawShootingMeteorFast(width: Float, height: Float, progress: Float) {
    val startX = width * (0.88f - progress * 0.72f)
    val startY = height * (0.04f + progress * 0.38f)
    val tailLength = 52f
    val endX = startX + tailLength * 0.82f
    val endY = startY - tailLength * 0.52f
    val fade = (1f - abs(progress - 0.5f) * 2f).coerceIn(0.15f, 1f)

    drawLine(
        color = Color(0xFFBAE6FD).copy(alpha = 0.55f * fade),
        start = Offset(endX, endY),
        end = Offset(startX, startY),
        strokeWidth = 2.0f,
        cap = StrokeCap.Round
    )
    drawCircle(color = Color.White.copy(alpha = fade), radius = 2.0f, center = Offset(startX, startY))
}

private fun DrawScope.drawRollingMistFast(
    scratchPath: Path,
    width: Float,
    height: Float,
    drift: Float,
    pulse: Float,
    isLightweight: Boolean
) {
    val mistBaseY = height * 0.16f
    val bands = if (isLightweight) 2 else 3
    val segments = 5
    val step = width / segments

    for (i in 0 until bands) {
        val waveOffset = drift * 6.28f * (i + 1) * 0.5f
        val curY = mistBaseY + i * 55f
        scratchPath.reset()
        scratchPath.moveTo(0f, curY)
        for (s in 1..segments) {
            val cx = (s - 0.5f) * step
            val cy = curY + sin(s * 1.1f + waveOffset) * 16f
            val ex = s * step
            val ey = curY + sin(s * 1.1f + waveOffset + 0.5f) * 10f
            scratchPath.quadraticBezierTo(cx, cy, ex, ey)
        }
        scratchPath.lineTo(width, curY + 45f)
        scratchPath.lineTo(0f, curY + 45f)
        scratchPath.close()
        drawPath(path = scratchPath, color = Color.White.copy(alpha = (0.07f + i * 0.035f) * pulse))
    }
}

private fun DrawScope.drawSnowfallFast(
    snowFlakes: List<SnowFlakeParticle>,
    count: Int,
    progress: Float,
    width: Float,
    height: Float
) {
    val limit = minOf(count, snowFlakes.size)
    for (i in 0 until limit) {
        val flake = snowFlakes[i]
        val flakeProgress = (progress * flake.speed + i * 0.025f) % 1f
        val sway = sin(flakeProgress * 6.28f + flake.phase) * flake.swayAmplitude
        val rawX = flake.xRatio * width + sway
        val curX = ((rawX % width) + width) % width
        val curY = (flake.yRatio + flakeProgress) % 1f * height
        drawCircle(color = Color.White.copy(alpha = flake.alpha), center = Offset(curX, curY), radius = flake.radius)
    }
}
