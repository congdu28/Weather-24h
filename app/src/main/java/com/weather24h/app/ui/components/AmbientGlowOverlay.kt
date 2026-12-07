package com.weather24h.app.ui.components

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import com.weather24h.app.data.model.WeatherType
import com.weather24h.app.ui.theme.AmbientGlowStyle

/**
 * Lớp phủ ánh sáng hào quang nền (Optimized GPU-Cached Ambient Glow Overlay).
 *
 * Tối ưu hiệu năng cho máy cấu hình thấp & cuộn 60/120 FPS:
 * - Dùng `drawWithCache` để khởi tạo `Brush.radialGradient` DUY NHẤT 1 LẦN khi kích thước/trạng thái đổi.
 * - Loại bỏ hoàn toàn vòng lặp vô hạn 60/120Hz và việc cấp phát 3 Shader mỗi khung hình.
 * - Không gây recomposition hay cạnh tranh băng thông GPU khi người dùng cuộn danh sách.
 */
@Composable
fun AmbientGlowOverlay(
    style: AmbientGlowStyle,
    intensity: Float,
    weatherType: WeatherType,
    isDay: Boolean,
    isLightweight: Boolean = false,
    modifier: Modifier = Modifier
) {
    if (intensity <= 0.01f) return

    val colors = remember(style, weatherType, isDay) {
        if (style == AmbientGlowStyle.NATURAL) {
            when {
                weatherType == WeatherType.CLEAR && isDay -> Triple(Color(0xFFF59E0B), Color(0xFF38BDF8), Color(0xFFFBBF24))
                weatherType == WeatherType.CLEAR && !isDay -> Triple(Color(0xFF6366F1), Color(0xFF3B82F6), Color(0xFF1E1B4B))
                weatherType == WeatherType.PARTLY_CLOUDY && isDay -> Triple(Color(0xFFFBBF24), Color(0xFF38BDF8), Color(0xFF93C5FD))
                weatherType == WeatherType.PARTLY_CLOUDY && !isDay -> Triple(Color(0xFF818CF8), Color(0xFF38BDF8), Color(0xFF1E293B))
                weatherType == WeatherType.CLOUDY && isDay -> Triple(Color(0xFFFDE047), Color(0xFF38BDF8), Color(0xFF1E3A5F))
                weatherType == WeatherType.CLOUDY && !isDay -> Triple(Color(0xFF818CF8), Color(0xFF1E293B), Color(0xFF0F172A))
                weatherType == WeatherType.THUNDERSTORM -> Triple(Color(0xFF8B5CF6), Color(0xFF06B6D4), Color(0xFF4C1D95))
                weatherType == WeatherType.RAIN || weatherType == WeatherType.DRIZZLE -> Triple(Color(0xFF0284C7), Color(0xFF06B6D4), Color(0xFF1E3A5F))
                weatherType == WeatherType.SNOW -> Triple(Color(0xFF38BDF8), Color(0xFFE0F2FE), Color(0xFF0284C7))
                weatherType == WeatherType.FOG -> Triple(Color(0xFF94A3B8), Color(0xFF64748B), Color(0xFF38BDF8))
                else -> Triple(Color(0xFF38BDF8), Color(0xFF818CF8), Color(0xFF0284C7))
            }
        } else {
            Triple(style.primaryColor, style.secondaryColor, style.accentColor)
        }
    }

    val alphaBase = (intensity * 0.40f).coerceIn(0f, 0.80f)
    val primary = colors.first
    val secondary = colors.second
    val accent = colors.third

    Spacer(
        modifier = modifier
            .fillMaxSize()
            .drawWithCache {
                val w = size.width
                val h = size.height

                val center1 = Offset(w * 0.76f, h * 0.22f)
                val radius1 = (w * 0.65f).coerceAtLeast(1f)
                val brush1 = Brush.radialGradient(
                    colors = listOf(
                        primary.copy(alpha = alphaBase),
                        secondary.copy(alpha = alphaBase * 0.4f),
                        Color.Transparent
                    ),
                    center = center1,
                    radius = radius1
                )

                val center2 = Offset(w * 0.24f, h * 0.68f)
                val radius2 = (w * 0.72f).coerceAtLeast(1f)
                val brush2 = if (!isLightweight) {
                    Brush.radialGradient(
                        colors = listOf(
                            secondary.copy(alpha = alphaBase * 0.75f),
                            accent.copy(alpha = alphaBase * 0.32f),
                            Color.Transparent
                        ),
                        center = center2,
                        radius = radius2
                    )
                } else null

                onDrawBehind {
                    drawCircle(brush = brush1, center = center1, radius = radius1)
                    if (brush2 != null) {
                        drawCircle(brush = brush2, center = center2, radius = radius2)
                    }
                }
            }
    )
}
