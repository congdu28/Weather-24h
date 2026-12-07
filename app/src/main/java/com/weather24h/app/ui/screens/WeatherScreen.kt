package com.weather24h.app.ui.screens

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.PowerManager
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Velocity
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.weather24h.app.R
import com.weather24h.app.data.model.CityLocation
import com.weather24h.app.data.model.SevereWeatherDetector
import com.weather24h.app.data.model.WeatherType
import com.weather24h.app.ui.components.*
import com.weather24h.app.ui.theme.AtmospherePerformanceMode
import com.weather24h.app.ui.theme.LocalIsDarkTheme
import com.weather24h.app.ui.theme.rememberAnimatedSkyGradient
import com.weather24h.app.util.DevicePerformanceHelper

@Composable
fun WeatherScreen(
    viewModel: WeatherViewModel,
    onRequestGps: (Boolean) -> Unit = {}
) {
    val context = LocalContext.current
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val favoriteCities by viewModel.favoriteCities.collectAsStateWithLifecycle()
    val favoriteSummaries by viewModel.favoriteSummaries.collectAsStateWithLifecycle()
    val isLunarCalendarEnabled by viewModel.isLunarCalendarEnabled.collectAsStateWithLifecycle()
    val openLunarAlmanacEvent by viewModel.openLunarAlmanacEvent.collectAsStateWithLifecycle()

    val listState = rememberLazyListState()
    val isDarkTheme = LocalIsDarkTheme.current

    var showSearchDialog by remember { mutableStateOf(false) }
    var showSettingsDialog by remember { mutableStateOf(false) }
    var showHeroLunarDialog by remember { mutableStateOf(false) }

    LaunchedEffect(openLunarAlmanacEvent) {
        if (openLunarAlmanacEvent) {
            showHeroLunarDialog = true
            viewModel.consumeOpenLunarAlmanacEvent()
        }
    }

    var lastBackPressTime by remember { mutableLongStateOf(0L) }
    BackHandler(enabled = !showSearchDialog && !showSettingsDialog && !showHeroLunarDialog) {
        val currentTime = System.currentTimeMillis()
        if (currentTime - lastBackPressTime < 2000L) {
            (context as? Activity)?.finish()
        } else {
            lastBackPressTime = currentTime
            Toast.makeText(context, "Nhấn lần nữa để thoát Weather 24h", Toast.LENGTH_SHORT).show()
        }
    }

    val weatherType = when (val state = uiState) {
        is WeatherUiState.Success -> state.weather.current.condition.type
        else -> WeatherType.CLEAR
    }
    val isDay = when (val state = uiState) {
        is WeatherUiState.Success -> state.weather.current.isDay
        else -> true
    }

    val onOpenSearch = remember { { showSearchDialog = true } }
    val onOpenSettings = remember { { showSettingsDialog = true } }
    val onOpenLunar = remember { { showHeroLunarDialog = true } }
    val onSelectCity = remember(viewModel) { { city: CityLocation -> viewModel.loadWeather(city) } }
    val onToggleFavorite = remember(viewModel) { { city: CityLocation -> viewModel.toggleFavoriteCity(city) } }
    val onRefreshOutfit = remember(viewModel) { { viewModel.refreshOutfit() } }
    val onSelectGps = remember(onRequestGps) { { onRequestGps(false) } }

    Box(modifier = Modifier.fillMaxSize()) {
        // Tách riêng lớp nền khí quyển: đọc trạng thái cuộn qua lambda, KHÔNG gây recompose toàn màn hình
        WeatherBackgroundLayer(
            viewModel = viewModel,
            weatherType = weatherType,
            isDay = isDay,
            isDarkTheme = isDarkTheme,
            listState = listState
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
        ) {
            WeatherTopBar(
                viewModel = viewModel,
                onRequestGps = onRequestGps,
                onOpenSearch = onOpenSearch,
                onOpenSettings = onOpenSettings
            )

            UpdateMiniBanner(
                viewModel = viewModel,
                isDarkTheme = isDarkTheme
            )

            when (val state = uiState) {
                is WeatherUiState.Loading -> {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            CircularProgressIndicator(color = if (isDarkTheme) Color.White else Color(0xFF0284C7))
                            Spacer(modifier = Modifier.height(16.dp))
                            Text(
                                text = "Đang tải dữ liệu Weather 24h...",
                                color = if (isDarkTheme) Color.White else Color(0xFF0F172A),
                                fontSize = 15.sp
                            )
                        }
                    }
                }
                is WeatherUiState.Error -> {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier.padding(24.dp)
                        ) {
                            Text(
                                text = state.message,
                                color = if (isDarkTheme) Color.White else Color(0xFF0F172A),
                                fontSize = 16.sp
                            )
                            Spacer(modifier = Modifier.height(16.dp))
                            Button(onClick = { viewModel.refreshWeather() }) {
                                Icon(Icons.Default.Refresh, contentDescription = null)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Thử lại")
                            }
                        }
                    }
                }
                is WeatherUiState.Success -> {
                    val weather = state.weather
                    val severeAlerts = remember(weather) { SevereWeatherDetector.detectAlerts(weather) }

                    PullRefreshContainer(
                        viewModel = viewModel,
                        isDarkTheme = isDarkTheme,
                        onRequestGps = onRequestGps
                    ) {
                        LazyColumn(
                            state = listState,
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                            verticalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            if (favoriteCities.isNotEmpty()) {
                                item(key = "favorite_quick_bar", contentType = "quickbar") {
                                    FavoriteCitiesQuickBar(
                                        currentCityName = weather.location.name,
                                        isCurrentGps = weather.location.isCurrentLocation,
                                        favoriteCities = favoriteCities,
                                        favoriteSummaries = favoriteSummaries,
                                        onSelectCity = onSelectCity,
                                        onSelectGps = onSelectGps,
                                        onOpenSearch = onOpenSearch
                                    )
                                }
                            }

                            item(key = "current_weather_hero", contentType = "hero") {
                                val isFav = remember(favoriteCities, weather.location.name) {
                                    favoriteCities.any { it.name.equals(weather.location.name, ignoreCase = true) }
                                }
                                CurrentWeatherCard(
                                    weather = weather,
                                    onLocationClick = onOpenSearch,
                                    isFavorite = isFav,
                                    onToggleFavorite = { onToggleFavorite(weather.location) },
                                    showLunarCalendar = isLunarCalendarEnabled,
                                    onLunarClick = onOpenLunar
                                )
                            }

                            if (severeAlerts.isNotEmpty()) {
                                item(key = "severe_weather_alerts", contentType = "alert") {
                                    SevereWeatherAlertCard(alerts = severeAlerts)
                                }
                            }

                            item(key = "hourly_forecast_section", contentType = "hourly") {
                                HourlyForecastSection(hourlyList = weather.hourly24h)
                            }

                            item(key = "weather_radar_card", contentType = "radar") {
                                WeatherRadarCard(weather = weather)
                            }

                            if (isLunarCalendarEnabled) {
                                item(key = "vietnamese_lunar_card", contentType = "lunar") {
                                    VietnameseLunarCard(dailyForecasts = weather.daily7Days)
                                }
                            }

                            item(key = "daily_forecast_section", contentType = "daily") {
                                DailyForecastSection(
                                    dailyList = weather.daily7Days,
                                    showLunarCalendar = isLunarCalendarEnabled
                                )
                            }

                            item(key = "outfit_stylist_card", contentType = "stylist") {
                                OutfitStylistCard(
                                    outfit = state.outfit,
                                    isLoading = state.isOutfitLoading,
                                    onRefresh = onRefreshOutfit,
                                    onConfigureApiKey = onOpenSettings
                                )
                            }

                            item(key = "air_quality_card", contentType = "aqi") {
                                AirQualityCard(weather = weather)
                            }

                            item(key = "lifestyle_index_card", contentType = "lifestyle") {
                                LifestyleIndexCard(weather = weather)
                            }

                            item(key = "weather_metrics_grid", contentType = "metrics") {
                                WeatherMetricsGrid(weather = weather)
                            }

                            item(key = "weather_footer", contentType = "footer") {
                                WeatherFooter(
                                    providerName = weather.providerName,
                                    isOffline = weather.isOffline,
                                    isDarkTheme = isDarkTheme
                                )
                            }
                        }
                    }
                }
            }
        }

        // Các hộp thoại được tách riêng: chỉ collect 20+ StateFlow cài đặt/tìm kiếm KHI dialog đang mở
        WeatherDialogsHost(
            viewModel = viewModel,
            uiState = uiState,
            favoriteCities = favoriteCities,
            favoriteSummaries = favoriteSummaries,
            isLunarCalendarEnabled = isLunarCalendarEnabled,
            showSearchDialog = showSearchDialog,
            onDismissSearch = { showSearchDialog = false },
            showSettingsDialog = showSettingsDialog,
            onDismissSettings = { showSettingsDialog = false },
            showHeroLunarDialog = showHeroLunarDialog,
            onDismissHeroLunar = { showHeroLunarDialog = false },
            onRequestGps = onRequestGps
        )
    }
}

@Composable
private fun WeatherBackgroundLayer(
    viewModel: WeatherViewModel,
    weatherType: WeatherType,
    isDay: Boolean,
    isDarkTheme: Boolean,
    listState: LazyListState
) {
    val context = LocalContext.current
    val bgDimmingLevel by viewModel.bgDimmingLevel.collectAsStateWithLifecycle()
    val ambientGlowStyle by viewModel.ambientGlowStyle.collectAsStateWithLifecycle()
    val ambientGlowIntensity by viewModel.ambientGlowIntensity.collectAsStateWithLifecycle()
    val atmospherePerformanceMode by viewModel.atmospherePerformanceMode.collectAsStateWithLifecycle()

    val isLowEndDevice = remember(context) { DevicePerformanceHelper.isLowEndDevice(context) }
    val powerManager = remember(context) { context.getSystemService(Context.POWER_SERVICE) as? PowerManager }
    var isPowerSaveMode by remember { mutableStateOf(powerManager?.isPowerSaveMode == true) }

    DisposableEffect(context) {
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                isPowerSaveMode = powerManager?.isPowerSaveMode == true
            }
        }
        val filter = IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED)
        context.registerReceiver(receiver, filter)
        onDispose {
            try {
                context.unregisterReceiver(receiver)
            } catch (_: Exception) {
            }
        }
    }

    val animatedSkyGradient = rememberAnimatedSkyGradient(weatherType, isDay, isDarkTheme)
    val isLightweight = isPowerSaveMode ||
        atmospherePerformanceMode == AtmospherePerformanceMode.BATTERY_SAVER ||
        (atmospherePerformanceMode == AtmospherePerformanceMode.BALANCED && isLowEndDevice)

    val isScrollingProvider = remember(listState) { { listState.isScrollInProgress } }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(animatedSkyGradient)
    ) {
        AmbientGlowOverlay(
            style = ambientGlowStyle,
            intensity = ambientGlowIntensity,
            weatherType = weatherType,
            isDay = isDay,
            isLightweight = isLightweight
        )

        WeatherAtmosphereEffect(
            type = weatherType,
            isDay = isDay,
            isScrollingProvider = isScrollingProvider,
            isPowerSaveMode = isPowerSaveMode,
            isLowEndDevice = isLowEndDevice,
            performanceMode = atmospherePerformanceMode
        )

        if (bgDimmingLevel > 0.01f) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = bgDimmingLevel))
            )
        }
    }
}

@Composable
private fun WeatherTopBar(
    viewModel: WeatherViewModel,
    onRequestGps: (Boolean) -> Unit,
    onOpenSearch: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val isRefreshing by viewModel.isRefreshing.collectAsStateWithLifecycle()

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Image(
            painter = painterResource(id = R.drawable.app_logo),
            contentDescription = "Weather 24h Logo",
            modifier = Modifier
                .size(36.dp)
                .clip(RoundedCornerShape(10.dp))
        )

        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(
                onClick = {
                    if (viewModel.isCurrentCityGps()) {
                        onRequestGps(true)
                    } else {
                        viewModel.refreshWeather(isPullRefresh = true)
                    }
                },
                enabled = !isRefreshing
            ) {
                if (isRefreshing) {
                    val infiniteTransition = rememberInfiniteTransition(label = "RefreshSpin")
                    val rotation by infiniteTransition.animateFloat(
                        initialValue = 0f,
                        targetValue = 360f,
                        animationSpec = infiniteRepeatable(
                            animation = tween(900, easing = LinearEasing),
                            repeatMode = RepeatMode.Restart
                        ),
                        label = "Spin"
                    )
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Đang cập nhật thời tiết",
                        tint = Color.White,
                        modifier = Modifier
                            .size(22.dp)
                            .graphicsLayer { rotationZ = rotation }
                    )
                } else {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Cập nhật thời tiết mới nhất",
                        tint = Color.White,
                        modifier = Modifier.size(22.dp)
                    )
                }
            }

            IconButton(onClick = onOpenSearch) {
                Icon(
                    imageVector = Icons.Default.Search,
                    contentDescription = "Tìm kiếm",
                    tint = Color.White,
                    modifier = Modifier.size(22.dp)
                )
            }

            IconButton(onClick = onOpenSettings) {
                Icon(
                    imageVector = Icons.Default.Settings,
                    contentDescription = "Cài đặt",
                    tint = Color.White,
                    modifier = Modifier.size(22.dp)
                )
            }
        }
    }
}

@Composable
private fun UpdateMiniBanner(
    viewModel: WeatherViewModel,
    isDarkTheme: Boolean
) {
    val newUpdateInfo by viewModel.newUpdateAvailableInfo.collectAsStateWithLifecycle()

    AnimatedVisibility(
        visible = newUpdateInfo != null,
        enter = slideInVertically(initialOffsetY = { -it / 2 }) + fadeIn(),
        exit = slideOutVertically(targetOffsetY = { -it / 2 }) + fadeOut()
    ) {
        newUpdateInfo?.let { info ->
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = (if (isDarkTheme) Color(0xFF0F172A) else Color(0xFF0284C7)).copy(alpha = 0.95f),
                border = BorderStroke(1.dp, (if (isDarkTheme) Color(0xFF38BDF8) else Color.White).copy(alpha = 0.45f)),
                shadowElevation = 4.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 4.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { viewModel.openUpdateDialogFromBanner() }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text(text = "🚀", fontSize = 16.sp)
                        Spacer(modifier = Modifier.width(8.dp))
                        Column {
                            Text(
                                text = "Có bản cập nhật mới: v${info.latestVersionName}",
                                color = Color.White,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "Chạm để nâng cấp trải nghiệm",
                                color = Color.White.copy(alpha = 0.85f),
                                fontSize = 11.sp
                            )
                        }
                    }

                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = if (isDarkTheme) Color(0xFF38BDF8) else Color.White,
                            modifier = Modifier.clickable { viewModel.openUpdateDialogFromBanner() }
                        ) {
                            Text(
                                text = "Cập nhật",
                                color = if (isDarkTheme) Color(0xFF0F172A) else Color(0xFF0284C7),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }

                        Spacer(modifier = Modifier.width(6.dp))

                        IconButton(
                            onClick = { viewModel.dismissUpdateBanner() },
                            modifier = Modifier.size(24.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = "Đóng thông báo",
                                tint = Color.White.copy(alpha = 0.85f),
                                modifier = Modifier.size(15.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PullRefreshContainer(
    viewModel: WeatherViewModel,
    isDarkTheme: Boolean,
    onRequestGps: (Boolean) -> Unit,
    content: @Composable () -> Unit
) {
    val isRefreshing by viewModel.isRefreshing.collectAsStateWithLifecycle()
    val pullOffsetState = remember { mutableFloatStateOf(0f) }
    val density = LocalDensity.current
    val pullThreshold = with(density) { 72.dp.toPx() }
    val maxPull = with(density) { 120.dp.toPx() }
    val currentRefreshing by rememberUpdatedState(isRefreshing)
    val currentOnRequestGps by rememberUpdatedState(onRequestGps)

    val nestedScrollConnection = remember(viewModel, pullThreshold, maxPull) {
        object : NestedScrollConnection {
            override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                val cur = pullOffsetState.floatValue
                if (source == NestedScrollSource.Drag && cur > 0f && available.y < 0f) {
                    val consumed = available.y.coerceAtLeast(-cur)
                    pullOffsetState.floatValue = cur + consumed
                    return Offset(0f, consumed)
                }
                return Offset.Zero
            }

            override fun onPostScroll(
                consumed: Offset,
                available: Offset,
                source: NestedScrollSource
            ): Offset {
                if (source == NestedScrollSource.Drag && available.y > 0f) {
                    pullOffsetState.floatValue = (pullOffsetState.floatValue + available.y * 0.45f).coerceAtMost(maxPull)
                    return Offset(0f, available.y)
                }
                return Offset.Zero
            }

            override suspend fun onPreFling(available: Velocity): Velocity {
                if (pullOffsetState.floatValue >= pullThreshold && !currentRefreshing) {
                    if (viewModel.isCurrentCityGps()) {
                        currentOnRequestGps(true)
                    } else {
                        viewModel.refreshWeather(isPullRefresh = true)
                    }
                }
                pullOffsetState.floatValue = 0f
                return Velocity.Zero
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .nestedScroll(nestedScrollConnection)
    ) {
        PullRefreshBadge(
            pullOffsetProvider = { pullOffsetState.floatValue },
            pullThreshold = pullThreshold,
            isRefreshing = isRefreshing,
            isDarkTheme = isDarkTheme,
            modifier = Modifier.align(Alignment.TopCenter)
        )
        content()
    }
}

@Composable
private fun WeatherFooter(
    providerName: String,
    isOffline: Boolean,
    isDarkTheme: Boolean
) {
    val footerText = remember(providerName, isOffline) {
        val cleanProvider = when {
            providerName.contains("Open-Meteo", ignoreCase = true) -> "Open-Meteo"
            providerName.contains("WeatherAPI", ignoreCase = true) -> "WeatherAPI.com"
            providerName.contains("Google", ignoreCase = true) -> "Google Weather"
            else -> providerName.substringBefore("(").trim()
        }
        val offlineTag = if (isOffline) " • Ngoại tuyến" else ""
        "Nguồn: $cleanProvider$offlineTag"
    }
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 14.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = footerText,
            color = if (isDarkTheme) Color.White.copy(alpha = 0.70f) else Color(0xFF1E293B),
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
private fun WeatherDialogsHost(
    viewModel: WeatherViewModel,
    uiState: WeatherUiState,
    favoriteCities: List<CityLocation>,
    favoriteSummaries: Map<String, com.weather24h.app.data.model.CityWeatherSummary>,
    isLunarCalendarEnabled: Boolean,
    showSearchDialog: Boolean,
    onDismissSearch: () -> Unit,
    showSettingsDialog: Boolean,
    onDismissSettings: () -> Unit,
    showHeroLunarDialog: Boolean,
    onDismissHeroLunar: () -> Unit,
    onRequestGps: (Boolean) -> Unit
) {
    if (showSearchDialog) {
        val searchResults by viewModel.searchResults.collectAsStateWithLifecycle()
        val isSearching by viewModel.isSearching.collectAsStateWithLifecycle()
        val currentCityName = (uiState as? WeatherUiState.Success)?.weather?.location?.name ?: ""
        CitySearchDialog(
            onDismiss = onDismissSearch,
            onSearch = { viewModel.searchCities(it) },
            searchResults = searchResults,
            isSearching = isSearching,
            onSelectCity = { city -> viewModel.loadWeather(city) },
            onUseGps = { onRequestGps(false) },
            favoriteCities = favoriteCities,
            currentCityName = currentCityName,
            favoriteSummaries = favoriteSummaries,
            onToggleFavorite = { city -> viewModel.toggleFavoriteCity(city) }
        )
    }

    if (showHeroLunarDialog) {
        val forecasts = (uiState as? WeatherUiState.Success)?.weather?.daily7Days ?: emptyList()
        LunarAlmanacFullScreenDialog(
            initialDate = java.time.LocalDate.now(),
            initialTab = LunarDialogTab.DETAIL,
            dailyForecasts = forecasts,
            onDismiss = onDismissHeroLunar
        )
    }

    if (showSettingsDialog) {
        val themeMode by viewModel.themeMode.collectAsStateWithLifecycle()
        val autoRefreshMinutes by viewModel.autoRefreshMinutes.collectAsStateWithLifecycle()
        val defaultCity by viewModel.defaultCity.collectAsStateWithLifecycle()
        val isStartWithGps by viewModel.isStartWithGps.collectAsStateWithLifecycle()
        val isMorningNotif by viewModel.isMorningNotif.collectAsStateWithLifecycle()
        val isSevereAlerts by viewModel.isSevereAlerts.collectAsStateWithLifecycle()
        val periodicNotifHours by viewModel.periodicNotifHours.collectAsStateWithLifecycle()
        val bgDimmingLevel by viewModel.bgDimmingLevel.collectAsStateWithLifecycle()
        val cardOpacity by viewModel.cardOpacity.collectAsStateWithLifecycle()
        val isLunarFestivalNotifEnabled by viewModel.isLunarFestivalNotifEnabled.collectAsStateWithLifecycle()
        val ambientGlowStyle by viewModel.ambientGlowStyle.collectAsStateWithLifecycle()
        val ambientGlowIntensity by viewModel.ambientGlowIntensity.collectAsStateWithLifecycle()
        val atmospherePerformanceMode by viewModel.atmospherePerformanceMode.collectAsStateWithLifecycle()
        val widgetThemeMode by viewModel.widgetThemeMode.collectAsStateWithLifecycle()
        val widgetOpacity by viewModel.widgetOpacity.collectAsStateWithLifecycle()
        val widgetStyle by viewModel.widgetStyle.collectAsStateWithLifecycle()
        val isWidgetAutoRefresh by viewModel.isWidgetAutoRefresh.collectAsStateWithLifecycle()
        val forecastModel by viewModel.forecastModel.collectAsStateWithLifecycle()
        val weatherProvider by viewModel.weatherProvider.collectAsStateWithLifecycle()
        val customWeatherApiKey by viewModel.customWeatherApiKey.collectAsStateWithLifecycle()
        val customGoogleWeatherKey by viewModel.customGoogleWeatherKey.collectAsStateWithLifecycle()

        SettingsDialog(
            currentThemeMode = themeMode,
            currentWeatherProvider = weatherProvider,
            customWeatherApiKey = customWeatherApiKey,
            isUsingCustomWeatherApiKey = viewModel.isUsingCustomWeatherApiKey(),
            hasEffectiveWeatherApiKey = viewModel.hasWeatherApiKey(),
            customGoogleWeatherKey = customGoogleWeatherKey,
            isUsingCustomGoogleWeatherKey = viewModel.isUsingCustomGoogleWeatherKey(),
            hasEffectiveGoogleWeatherKey = viewModel.hasGoogleWeatherKey(),
            initialCustomKey = viewModel.getCustomApiKey(),
            isUsingCustomKey = viewModel.isUsingCustomKey(),
            hasDefaultKey = viewModel.hasDefaultKey(),
            currentAutoRefreshMinutes = autoRefreshMinutes,
            defaultCity = defaultCity,
            isStartWithGps = isStartWithGps,
            isMorningNotif = isMorningNotif,
            isSevereAlerts = isSevereAlerts,
            periodicNotifHours = periodicNotifHours,
            bgDimmingLevel = bgDimmingLevel,
            cardOpacity = cardOpacity,
            isLunarCalendarEnabled = isLunarCalendarEnabled,
            isLunarFestivalNotifEnabled = isLunarFestivalNotifEnabled,
            ambientGlowStyle = ambientGlowStyle,
            ambientGlowIntensity = ambientGlowIntensity,
            atmospherePerformanceMode = atmospherePerformanceMode,
            widgetThemeMode = widgetThemeMode,
            widgetOpacity = widgetOpacity,
            widgetStyle = widgetStyle,
            isWidgetAutoRefresh = isWidgetAutoRefresh,
            forecastModel = forecastModel,
            favoriteCities = favoriteCities,
            onDismiss = onDismissSettings,
            onSelectThemeMode = { viewModel.setThemeMode(it) },
            onSelectWeatherProvider = { viewModel.setWeatherProvider(it) },
            onSaveWeatherApiKey = { viewModel.saveWeatherApiKey(it) },
            onClearWeatherApiKey = { viewModel.clearWeatherApiKey() },
            onTestWeatherApiKey = { key, onResult -> viewModel.testWeatherApiKey(key, onResult) },
            onSaveGoogleWeatherKey = { viewModel.saveGoogleWeatherKey(it) },
            onClearGoogleWeatherKey = { viewModel.clearGoogleWeatherKey() },
            onTestGoogleWeatherKey = { key, onResult -> viewModel.testGoogleWeatherKey(key, onResult) },
            onSetBgDimmingLevel = { viewModel.setBgDimmingLevel(it) },
            onSetCardOpacity = { viewModel.setCardOpacity(it) },
            onToggleLunarCalendar = { viewModel.setLunarCalendarEnabled(it) },
            onToggleLunarFestivalNotif = { viewModel.setLunarFestivalNotifEnabled(it) },
            onSelectAmbientGlowStyle = { viewModel.setAmbientGlowStyle(it) },
            onSetAmbientGlowIntensity = { viewModel.setAmbientGlowIntensity(it) },
            onSelectAtmospherePerformanceMode = { viewModel.setAtmospherePerformanceMode(it) },
            onSelectWidgetThemeMode = { viewModel.setWidgetThemeMode(it) },
            onSetWidgetOpacity = { viewModel.setWidgetOpacity(it) },
            onSelectWidgetStyle = { viewModel.setWidgetStyle(it) },
            onSetWidgetAutoRefresh = { viewModel.setWidgetAutoRefresh(it) },
            onSelectForecastModel = { viewModel.setForecastModel(it) },
            onSelectPeriodicNotifHours = { viewModel.setPeriodicNotifHours(it) },
            onSendCurrentWeatherNotif = { viewModel.sendCurrentWeatherNotification() },
            onSaveCustomKey = { key -> viewModel.saveCustomGeminiApiKey(key) },
            onClearCustomKey = { viewModel.clearCustomGeminiApiKey() },
            onSelectAutoRefreshInterval = { minutes -> viewModel.setAutoRefreshInterval(minutes) },
            onSetDefaultCity = { city -> viewModel.setDefaultCity(city) },
            onSetStartWithGps = { enabled -> viewModel.setStartWithGps(enabled) },
            onSetMorningNotif = { enabled -> viewModel.setMorningNotification(enabled) },
            onSetSevereAlerts = { enabled -> viewModel.setSevereAlerts(enabled) },
            onSendTestNotif = { isAlert -> viewModel.sendTestNotification(isAlert) },
            onClearCache = { viewModel.clearOfflineCache() },
            onRemoveFavorite = { city -> viewModel.toggleFavoriteCity(city) },
            onCheckForUpdates = { viewModel.checkForUpdates(silent = false) }
        )
    }

    val updateState by viewModel.updateUiState.collectAsStateWithLifecycle()
    if (updateState !is UpdateUiState.Idle) {
        AppUpdateDialog(
            state = updateState,
            onDismiss = { viewModel.dismissUpdateDialog() },
            onStartDownload = { info -> viewModel.startDownloadUpdate(info) },
            onInstall = { file -> viewModel.installDownloadedApk(file) },
            onRetry = { viewModel.checkForUpdates(silent = false) }
        )
    }
}

@Composable
private fun PullRefreshBadge(
    pullOffsetProvider: () -> Float,
    pullThreshold: Float,
    isRefreshing: Boolean,
    isDarkTheme: Boolean,
    modifier: Modifier = Modifier
) {
    val pullOffset = pullOffsetProvider()
    val showPullIndicator = pullOffset > 10f || isRefreshing
    val pullProgress = (pullOffset / pullThreshold).coerceIn(0f, 1f)

    val indicatorAlpha by animateFloatAsState(
        targetValue = if (showPullIndicator) 1f else 0f,
        animationSpec = tween(180),
        label = "PullAlpha"
    )

    if (indicatorAlpha > 0.01f) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = if (isDarkTheme) Color(0xFF1E293B).copy(alpha = 0.95f) else Color.White.copy(alpha = 0.95f),
            border = BorderStroke(
                0.5.dp,
                if (isDarkTheme) Color.White.copy(alpha = 0.12f) else Color(0xFF0F172A).copy(alpha = 0.08f)
            ),
            shadowElevation = 4.dp,
            modifier = modifier
                .zIndex(10f)
                .padding(top = 8.dp)
                .graphicsLayer { alpha = indicatorAlpha }
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp)
            ) {
                if (isRefreshing) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(15.dp),
                        color = if (isDarkTheme) Color(0xFF38BDF8) else Color(0xFF0284C7),
                        strokeWidth = 2.dp
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Đang cập nhật thời tiết...",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (isDarkTheme) Color.White else Color(0xFF0F172A)
                    )
                } else {
                    Icon(
                        imageVector = Icons.Default.ArrowDownward,
                        contentDescription = null,
                        tint = if (isDarkTheme) Color(0xFF38BDF8) else Color(0xFF0284C7),
                        modifier = Modifier
                            .size(15.dp)
                            .graphicsLayer { rotationZ = pullProgress * 180f }
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (pullOffset >= pullThreshold) "Thả tay để cập nhật" else "Vuốt xuống để cập nhật",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (isDarkTheme) Color.White else Color(0xFF0F172A)
                    )
                }
            }
        }
    }
}
