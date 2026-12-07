package com.weather24h.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.weather24h.app.data.model.CityLocation
import com.weather24h.app.data.model.CityWeatherSummary
import com.weather24h.app.data.model.icon
import com.weather24h.app.ui.theme.LocalCardOpacity
import com.weather24h.app.ui.theme.LocalIsDarkTheme

private val QuickBarChipShape = RoundedCornerShape(20.dp)

/**
 * Thanh chuyển đổi nhanh địa điểm yêu thích trên màn hình chính (tối ưu không tạo Animator trong LazyRow).
 */
@Composable
fun FavoriteCitiesQuickBar(
    currentCityName: String,
    isCurrentGps: Boolean,
    favoriteCities: List<CityLocation>,
    favoriteSummaries: Map<String, CityWeatherSummary> = emptyMap(),
    onSelectCity: (CityLocation) -> Unit,
    onSelectGps: () -> Unit,
    onOpenSearch: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isDark = LocalIsDarkTheme.current
    val cardOpacity = LocalCardOpacity.current

    val activeColor = if (isDark) Color(0xFF38BDF8) else Color(0xFF0284C7)
    val activeBg = activeColor.copy(alpha = if (isDark) 0.28f else 0.20f)
    val inactiveBg = if (isDark) Color(0xFF0F172A).copy(alpha = 0.55f * cardOpacity) else Color.White.copy(alpha = 0.70f * cardOpacity)
    val inactiveBorder = if (isDark) Color.White.copy(alpha = 0.08f) else Color.Black.copy(alpha = 0.05f)
    val textPrimary = if (isDark) Color.White else Color(0xFF0F172A)
    val mutedIconTint = if (isDark) Color(0xFF94A3B8) else Color(0xFF334155)

    LazyRow(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        // Chip 1: Vị trí GPS Hiện tại
        item(key = "chip_gps") {
            val isGpsActive = isCurrentGps
            Row(
                modifier = Modifier
                    .clip(QuickBarChipShape)
                    .background(if (isGpsActive) activeBg else inactiveBg)
                    .border(if (isGpsActive) 1.dp else 0.5.dp, if (isGpsActive) activeColor else inactiveBorder, QuickBarChipShape)
                    .clickable { onSelectGps() }
                    .padding(horizontal = 12.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Default.MyLocation,
                    contentDescription = "GPS",
                    tint = if (isGpsActive) activeColor else mutedIconTint,
                    modifier = Modifier.size(14.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Vị trí GPS",
                    color = if (isGpsActive) activeColor else textPrimary,
                    fontSize = 12.sp,
                    fontWeight = if (isGpsActive) FontWeight.Bold else FontWeight.Medium,
                    maxLines = 1,
                    softWrap = false
                )
            }
        }

        // Các Chip Thành phố yêu thích
        items(items = favoriteCities, key = { "${it.name}_${it.latitude}_${it.longitude}" }) { city ->
            val isActive = !isCurrentGps && city.name.equals(currentCityName, ignoreCase = true)
            val summary = favoriteSummaries[city.name.lowercase()]

            Row(
                modifier = Modifier
                    .clip(QuickBarChipShape)
                    .background(if (isActive) activeBg else inactiveBg)
                    .border(if (isActive) 1.dp else 0.5.dp, if (isActive) activeColor else inactiveBorder, QuickBarChipShape)
                    .clickable { onSelectCity(city) }
                    .padding(horizontal = 11.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (summary != null) {
                    Text(text = summary.weatherType.icon, fontSize = 13.sp)
                } else {
                    Icon(
                        imageVector = Icons.Default.Star,
                        contentDescription = null,
                        tint = Color(0xFFFFD166),
                        modifier = Modifier.size(13.dp)
                    )
                }
                Spacer(modifier = Modifier.width(5.dp))
                Text(
                    text = city.name,
                    color = if (isActive) activeColor else textPrimary,
                    fontSize = 12.sp,
                    fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium,
                    maxLines = 1,
                    softWrap = false
                )
                if (summary != null) {
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(
                        text = "${summary.tempC}°",
                        color = if (isActive) activeColor else (if (isDark) Color(0xFFBAE6FD) else Color(0xFF0369A1)),
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        softWrap = false
                    )
                }
            }
        }

        // Chip Thêm / Quản lý (+)
        item(key = "chip_add") {
            Row(
                modifier = Modifier
                    .clip(QuickBarChipShape)
                    .background(inactiveBg)
                    .border(0.5.dp, inactiveBorder, QuickBarChipShape)
                    .clickable { onOpenSearch() }
                    .padding(horizontal = 10.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Default.Add,
                    contentDescription = "Thêm thành phố",
                    tint = mutedIconTint,
                    modifier = Modifier.size(14.dp)
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = "Thêm",
                    color = mutedIconTint,
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.Medium
                )
            }
        }
    }
}
