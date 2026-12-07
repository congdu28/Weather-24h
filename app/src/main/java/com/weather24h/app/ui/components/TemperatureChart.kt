package com.weather24h.app.ui.components

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.weather24h.app.data.model.HourlyForecast
import com.weather24h.app.ui.theme.LocalIsDarkTheme

enum class ChartDisplayMode(val label: String, val iconEmoji: String) {
    COMBINED("Tổng hợp", "📊"),
    TEMPERATURE("Nhiệt độ", "🌡️"),
    PRECIPITATION("Lượng mưa", "🌧️"),
    HUMIDITY("Độ ẩm", "💧")
}

/**
 * Biểu đồ thời tiết trực quan đa chế độ tối ưu bằng `drawWithCache`:
 * - Toàn bộ Path Bezier, FillPath, tọa độ điểm & Gradient Brush được tính 1 lần duy nhất
 *   khi dữ liệu hoặc chế độ đổi — ZERO allocation khi cuộn ngang/dọc!
 */
@Composable
fun TemperatureChart(
    temperatures: List<Double>,
    itemWidth: Dp = 68.dp,
    modifier: Modifier = Modifier,
    hourlyList: List<HourlyForecast> = emptyList(),
    displayMode: ChartDisplayMode = ChartDisplayMode.COMBINED,
    selectedIndex: Int? = null
) {
    if (temperatures.size < 2 && hourlyList.size < 2) return

    val isDark = LocalIsDarkTheme.current
    val effectiveTemps = remember(hourlyList, temperatures) {
        if (hourlyList.isNotEmpty()) hourlyList.map { it.temperature } else temperatures
    }
    val totalWidth = itemWidth * effectiveTemps.size

    val chartHeight = when (displayMode) {
        ChartDisplayMode.COMBINED -> 94.dp
        ChartDisplayMode.TEMPERATURE,
        ChartDisplayMode.PRECIPITATION,
        ChartDisplayMode.HUMIDITY -> 72.dp
    }

    Spacer(
        modifier = modifier
            .width(totalWidth)
            .height(chartHeight)
            .drawWithCache {
                val heightPx = size.height
                val itemWidthPx = itemWidth.toPx()
                val strokeWidthPx = 2.6.dp.toPx()
                val chartStroke = Stroke(width = strokeWidthPx, cap = StrokeCap.Round)

                val highlightCorner = CornerRadius(12.dp.toPx(), 12.dp.toPx())
                val barCorner = CornerRadius(4.dp.toPx(), 4.dp.toPx())
                val highlightInset = 8.dp.toPx()
                val highlightTop = 2.dp.toPx()
                val highlightColor = if (isDark) Color(0xFFFF6B00).copy(alpha = 0.12f) else Color(0xFFFF6B00).copy(alpha = 0.08f)

                val selectedHaloR = 8.dp.toPx()
                val peakHaloR = 5.8.dp.toPx()
                val selectedDotR = 4.4.dp.toPx()
                val normalDotR = 3.4.dp.toPx()
                val selectedCoreR = 2.2.dp.toPx()
                val normalCoreR = 1.6.dp.toPx()

                // --- A. Precompute Precipitation Bars ---
                val drawRain = displayMode == ChartDisplayMode.PRECIPITATION || displayMode == ChartDisplayMode.COMBINED
                val rainBars = if (drawRain) {
                    val rainBarBaseY = heightPx - 4.dp.toPx()
                    val maxBarHeight = if (displayMode == ChartDisplayMode.COMBINED) heightPx * 0.32f else heightPx * 0.70f
                    val barWidth = 14.dp.toPx()
                    var maxRain = 0.0
                    for (h in hourlyList) {
                        val mm = h.precipitationMm ?: 0.0
                        if (mm > maxRain) maxRain = mm
                    }
                    val rainScale = maxOf(maxRain, 5.0).toFloat()

                    buildList {
                        for (index in effectiveTemps.indices) {
                            val hourItem = hourlyList.getOrNull(index)
                            val prob = hourItem?.precipitationProbability ?: 0
                            val rainMm = hourItem?.precipitationMm ?: 0.0
                            val shouldDraw = if (displayMode == ChartDisplayMode.COMBINED) {
                                rainMm >= 0.1
                            } else {
                                rainMm >= 0.1 || prob >= 25
                            }
                            if (shouldDraw) {
                                val barCenterX = index * itemWidthPx + (itemWidthPx / 2f)
                                val normalizedHeight = if (rainMm >= 0.1) {
                                    (rainMm.toFloat() / rainScale).coerceIn(0.12f, 1.0f)
                                } else {
                                    (prob / 100f).coerceIn(0.10f, 0.85f)
                                }
                                val barHeight = maxBarHeight * normalizedHeight
                                val barTopY = rainBarBaseY - barHeight
                                add(
                                    CachedRainBar(
                                        index = index,
                                        topLeft = Offset(barCenterX - barWidth / 2f, barTopY),
                                        size = Size(barWidth, barHeight)
                                    )
                                )
                            }
                        }
                    }
                } else emptyList()

                val rainBarBrush = Brush.verticalGradient(
                    colors = listOf(
                        Color(0xFF38BDF8).copy(alpha = 0.80f),
                        Color(0xFF0284C7).copy(alpha = 0.48f)
                    ),
                    startY = heightPx * 0.3f,
                    endY = heightPx
                )
                val rainBarSelectedBrush = Brush.verticalGradient(
                    colors = listOf(
                        Color(0xFF38BDF8).copy(alpha = 0.96f),
                        Color(0xFF0284C7).copy(alpha = 0.72f)
                    ),
                    startY = heightPx * 0.3f,
                    endY = heightPx
                )

                // --- B. Precompute Temperature Bezier Path ---
                val drawTemp = displayMode == ChartDisplayMode.TEMPERATURE || displayMode == ChartDisplayMode.COMBINED
                val tempColorPrimary = if (isDark) Color(0xFFFF7A00) else Color(0xFFFF6B00)
                var tempPoints: List<Offset> = emptyList()
                var tempPath: Path? = null
                var tempFillPath: Path? = null
                var tempFillBrush: Brush? = null
                var minTempIdx = -1
                var maxTempIdx = -1

                if (drawTemp) {
                    val topPaddingY = 14.dp.toPx()
                    val bottomPaddingY = if (displayMode == ChartDisplayMode.COMBINED) heightPx * 0.38f else 16.dp.toPx()
                    val availableTempHeight = (heightPx - topPaddingY - bottomPaddingY).coerceAtLeast(1f)

                    var minT = Double.POSITIVE_INFINITY
                    var maxT = Double.NEGATIVE_INFINITY
                    for (i in effectiveTemps.indices) {
                        val v = effectiveTemps[i]
                        if (v < minT) { minT = v; minTempIdx = i }
                        if (v > maxT) { maxT = v; maxTempIdx = i }
                    }
                    if (kotlin.math.abs(maxT - minT) < 1.0) {
                        maxT += 1.0
                        minT -= 1.0
                    }

                    tempPoints = effectiveTemps.mapIndexed { index, temp ->
                        val x = index * itemWidthPx + (itemWidthPx / 2f)
                        val normalizedY = (temp - minT) / (maxT - minT)
                        val y = heightPx - bottomPaddingY - (normalizedY * availableTempHeight).toFloat()
                        Offset(x, y)
                    }

                    val p = buildSmoothCurvePath(tempPoints)
                    tempPath = p
                    tempFillPath = Path().apply {
                        addPath(p)
                        lineTo(tempPoints.last().x, heightPx - bottomPaddingY)
                        lineTo(tempPoints.first().x, heightPx - bottomPaddingY)
                        close()
                    }
                    tempFillBrush = Brush.verticalGradient(
                        colors = listOf(
                            tempColorPrimary.copy(alpha = if (isDark) 0.32f else 0.25f),
                            tempColorPrimary.copy(alpha = 0.01f)
                        ),
                        startY = topPaddingY,
                        endY = heightPx - bottomPaddingY
                    )
                }

                // --- C. Precompute Humidity Bezier Path ---
                val drawHum = displayMode == ChartDisplayMode.HUMIDITY
                val humColorPrimary = if (isDark) Color(0xFF2DD4BF) else Color(0xFF0D9488)
                var humPoints: List<Offset> = emptyList()
                var humPath: Path? = null
                var humFillPath: Path? = null
                var humFillBrush: Brush? = null

                if (drawHum) {
                    val topPaddingY = 16.dp.toPx()
                    val bottomPaddingY = 16.dp.toPx()
                    val availableHumHeight = (heightPx - topPaddingY - bottomPaddingY).coerceAtLeast(1f)

                    var minH = Double.POSITIVE_INFINITY
                    var maxH = Double.NEGATIVE_INFINITY
                    val humValues = DoubleArray(effectiveTemps.size) { idx ->
                        val h = hourlyList.getOrNull(idx)?.humidity?.toDouble() ?: 60.0
                        if (h < minH) minH = h
                        if (h > maxH) maxH = h
                        h
                    }
                    if (kotlin.math.abs(maxH - minH) < 5.0) {
                        maxH = (maxH + 5.0).coerceAtMost(100.0)
                        minH = (minH - 5.0).coerceAtLeast(0.0)
                    }

                    humPoints = List(humValues.size) { index ->
                        val x = index * itemWidthPx + (itemWidthPx / 2f)
                        val normalizedY = (humValues[index] - minH) / (maxH - minH)
                        val y = heightPx - bottomPaddingY - (normalizedY * availableHumHeight).toFloat()
                        Offset(x, y)
                    }

                    val p = buildSmoothCurvePath(humPoints)
                    humPath = p
                    humFillPath = Path().apply {
                        addPath(p)
                        lineTo(humPoints.last().x, heightPx - bottomPaddingY)
                        lineTo(humPoints.first().x, heightPx - bottomPaddingY)
                        close()
                    }
                    humFillBrush = Brush.verticalGradient(
                        colors = listOf(
                            humColorPrimary.copy(alpha = if (isDark) 0.30f else 0.22f),
                            humColorPrimary.copy(alpha = 0.01f)
                        ),
                        startY = topPaddingY,
                        endY = heightPx - bottomPaddingY
                    )
                }

                onDrawBehind {
                    // 1. Vùng highlight cột giờ đang chọn
                    if (selectedIndex != null && selectedIndex in effectiveTemps.indices) {
                        val selCenterX = selectedIndex * itemWidthPx + (itemWidthPx / 2f)
                        val highlightWidth = itemWidthPx - highlightInset
                        drawRoundRect(
                            color = highlightColor,
                            topLeft = Offset(selCenterX - highlightWidth / 2f, highlightTop),
                            size = Size(highlightWidth, heightPx - highlightTop * 2f),
                            cornerRadius = highlightCorner
                        )
                    }

                    // 2. Cột mưa
                    for (bar in rainBars) {
                        drawRoundRect(
                            brush = if (bar.index == selectedIndex) rainBarSelectedBrush else rainBarBrush,
                            topLeft = bar.topLeft,
                            size = bar.size,
                            cornerRadius = barCorner
                        )
                    }

                    // 3. Đường cong nhiệt độ
                    if (tempPath != null && tempFillPath != null && tempFillBrush != null) {
                        drawPath(path = tempFillPath, brush = tempFillBrush)
                        drawPath(path = tempPath, color = tempColorPrimary, style = chartStroke)
                        for (index in tempPoints.indices) {
                            val point = tempPoints[index]
                            val isSelected = index == selectedIndex
                            val isPeak = index == minTempIdx || index == maxTempIdx
                            if (isSelected || isPeak) {
                                drawCircle(
                                    color = tempColorPrimary.copy(alpha = 0.38f),
                                    radius = if (isSelected) selectedHaloR else peakHaloR,
                                    center = point
                                )
                            }
                            drawCircle(
                                color = tempColorPrimary,
                                radius = if (isSelected) selectedDotR else normalDotR,
                                center = point
                            )
                            drawCircle(
                                color = Color.White,
                                radius = if (isSelected) selectedCoreR else normalCoreR,
                                center = point
                            )
                        }
                    }

                    // 4. Đường cong độ ẩm
                    if (humPath != null && humFillPath != null && humFillBrush != null) {
                        drawPath(path = humFillPath, brush = humFillBrush)
                        drawPath(path = humPath, color = humColorPrimary, style = chartStroke)
                        for (index in humPoints.indices) {
                            val point = humPoints[index]
                            val isSelected = index == selectedIndex
                            if (isSelected) {
                                drawCircle(color = humColorPrimary.copy(alpha = 0.38f), radius = selectedHaloR, center = point)
                            }
                            drawCircle(color = humColorPrimary, radius = if (isSelected) selectedDotR else normalDotR, center = point)
                            drawCircle(color = Color.White, radius = if (isSelected) selectedCoreR else normalCoreR, center = point)
                        }
                    }
                }
            }
    )
}

private data class CachedRainBar(
    val index: Int,
    val topLeft: Offset,
    val size: Size
)

private fun buildSmoothCurvePath(points: List<Offset>): Path {
    return Path().apply {
        moveTo(points.first().x, points.first().y)
        for (i in 0 until points.size - 1) {
            val p0 = points[i]
            val p1 = points[i + 1]
            val midX = p0.x + (p1.x - p0.x) / 2f
            cubicTo(midX, p0.y, midX, p1.y, p1.x, p1.y)
        }
    }
}
