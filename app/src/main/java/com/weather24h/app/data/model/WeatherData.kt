package com.weather24h.app.data.model

import androidx.compose.runtime.Immutable

private val WIND_DIRECTIONS = arrayOf(
    "Bắc", "Đông Bắc", "Đông", "Đông Nam", "Nam", "Tây Nam", "Tây", "Tây Bắc"
)

private fun isModerateOrHeavyRainCode(code: Int): Boolean =
    code == 63 || code == 65 || code == 81 || code == 82

private fun isHeavyRainOrStormCode(code: Int): Boolean =
    code == 63 || code == 65 || code == 81 || code == 82 || code == 95 || code == 96 || code == 99

private fun isRainType(type: WeatherType): Boolean =
    type == WeatherType.DRIZZLE || type == WeatherType.RAIN || type == WeatherType.THUNDERSTORM

@Immutable
data class CurrentWeather(
    val temperature: Double,
    val feelsLike: Double,
    val weatherCode: Int,
    val humidity: Int,
    val windSpeed: Double,
    val windDirection: Int,
    val uvIndex: Double,
    val surfacePressure: Double,
    val visibilityKm: Double,
    val precipitation: Double,
    val isDay: Boolean,
    val time: String,
    val sourceCondition: WeatherCondition? = null,
    val cloudCover: Double = 50.0
) {
    @Transient
    private var _cachedCondition: WeatherCondition? = null

    val condition: WeatherCondition
        get() {
            _cachedCondition?.let { return it }
            val computed = computeCondition()
            _cachedCondition = computed
            return computed
        }

    private fun computeCondition(): WeatherCondition {
        val base = sourceCondition ?: WeatherCondition.fromWmoCode(weatherCode)
        val isRainCode = isRainType(base.type)

        // 0. Bức xạ mặt trời / UV quang học mặt đất & Mây phủ
        val isPhysicallySunny = isDay && (
            (uvIndex >= 2.0 && cloudCover <= 60.0) ||
            (uvIndex >= 1.5 && cloudCover <= 45.0) ||
            (precipitation <= 0.25 && (uvIndex >= 1.8 || cloudCover <= 55.0 || temperature >= 26.0))
        )
        if (isRainCode && isPhysicallySunny) {
            return when {
                cloudCover <= 15.0 -> WeatherCondition("Trời quang đãng, nắng đẹp", WeatherType.CLEAR)
                temperature >= 32.0 || feelsLike >= 36.0 ->
                    WeatherCondition("Trời nắng, mây thay đổi", WeatherType.PARTLY_CLOUDY)
                else ->
                    WeatherCondition("Nắng xen mây", WeatherType.PARTLY_CLOUDY)
            }
        }

        // Đêm khô ráo không mưa khi lượng mưa mô phỏng vi lượng
        if (!isDay && isRainCode && precipitation <= 0.15) {
            return if (cloudCover <= 50.0) {
                WeatherCondition("Đêm ít mây", WeatherType.CLEAR)
            } else {
                WeatherCondition("Đêm nhiều mây, khô ráo", WeatherType.CLOUDY)
            }
        }

        // 1. Khi lượng mưa thực tế = 0.0mm (<= 0.05mm)
        if (precipitation <= 0.05) {
            if (base.type == WeatherType.THUNDERSTORM) {
                return if (isDay && (temperature >= 30.0 || feelsLike >= 34.0)) {
                    WeatherCondition("Trời nắng, mây đối lưu", WeatherType.PARTLY_CLOUDY)
                } else {
                    WeatherCondition(
                        if (isDay) "Nhiều mây, có thể có dông quanh vùng" else "Nhiều mây, âm u",
                        WeatherType.CLOUDY
                    )
                }
            }
            if (base.type == WeatherType.DRIZZLE || base.type == WeatherType.RAIN) {
                return when {
                    isDay && (temperature >= 32.0 || feelsLike >= 36.0) ->
                        WeatherCondition("Trời nắng, mây thay đổi", WeatherType.PARTLY_CLOUDY)
                    isDay && (temperature >= 27.0 || feelsLike >= 30.0) ->
                        WeatherCondition("Nắng xen mây", WeatherType.PARTLY_CLOUDY)
                    temperature >= 23.0 ->
                        WeatherCondition(
                            if (isDay) "Nhiều mây, có lúc hửng nắng" else "Trời nhiều mây",
                            WeatherType.PARTLY_CLOUDY
                        )
                    else ->
                        WeatherCondition("Nhiều mây, âm u", WeatherType.CLOUDY)
                }
            }
        }

        // 2. Khi lượng mưa chỉ ở mức vi lượng (0.06 - 0.25mm)
        if (precipitation <= 0.25) {
            if (isRainCode && isDay) {
                return when {
                    temperature >= 32.0 || feelsLike >= 36.0 ->
                        WeatherCondition("Trời nắng, mây thay đổi", WeatherType.PARTLY_CLOUDY)
                    cloudCover <= 50.0 ->
                        WeatherCondition("Nắng xen mây", WeatherType.PARTLY_CLOUDY)
                    else ->
                        WeatherCondition("Trời nhiều mây, không mưa", WeatherType.CLOUDY)
                }
            }
            if (base.type == WeatherType.RAIN || base.type == WeatherType.THUNDERSTORM) {
                return WeatherCondition(
                    if (temperature >= 24.0) "Mưa nhỏ rải rác" else "Mưa phùn nhẹ",
                    WeatherType.DRIZZLE
                )
            }
        }

        // 3. Khi lượng mưa thực tế nhỏ (< 1.5mm) nhưng mã WMO báo mưa rào vừa đến to
        if (precipitation < 1.5 && isModerateOrHeavyRainCode(weatherCode)) {
            return if (precipitation < 0.6) {
                WeatherCondition("Mưa nhỏ rải rác", WeatherType.DRIZZLE)
            } else {
                WeatherCondition("Mưa nhẹ", WeatherType.RAIN)
            }
        }

        // 4. Trời ấm/nóng (>= 25°C) có mưa nhỏ thì không gọi là "Mưa phùn nhẹ"
        if (base.type == WeatherType.DRIZZLE && temperature >= 25.0) {
            return WeatherCondition("Mưa nhỏ rải rác", WeatherType.DRIZZLE)
        }

        // 5. Trời quang đãng nhưng nhiệt độ ban ngày rất nóng
        if (base.type == WeatherType.CLEAR && isDay && (temperature >= 34.0 || feelsLike >= 38.0)) {
            return WeatherCondition("Trời nắng nóng", WeatherType.CLEAR)
        }

        return base
    }

    val effectivePrecipitationMm: Double
        get() {
            if (precipitation <= 0.05) return 0.0
            val condType = condition.type
            if (precipitation <= 0.25 && !isRainType(condType)) {
                return 0.0
            }
            return kotlin.math.round(precipitation * 10.0) / 10.0
        }

    val windDirectionText: String
        get() {
            val index = (((windDirection + 22.5) % 360) / 45).toInt()
            return WIND_DIRECTIONS[((index % 8) + 8) % 8]
        }
}

@Immutable
data class HourlyForecast(
    val timeString: String,
    val hourLabel: String,
    val temperature: Double,
    val weatherCode: Int,
    val precipitationProbability: Int,
    val humidity: Int,
    val windSpeed: Double,
    val isDay: Boolean = true,
    val precipitationMm: Double? = null,
    val sourceCondition: WeatherCondition? = null
) {
    @Transient
    private var _cachedCondition: WeatherCondition? = null

    val condition: WeatherCondition
        get() {
            _cachedCondition?.let { return it }
            val computed = computeCondition()
            _cachedCondition = computed
            return computed
        }

    private fun computeCondition(): WeatherCondition {
        val base = sourceCondition ?: WeatherCondition.fromWmoCode(weatherCode)
        val precip = precipitationMm ?: 0.0
        val isHeavyRainCode = isHeavyRainOrStormCode(weatherCode)

        // 0. Nếu có dữ liệu lượng mưa = 0.0mm (<= 0.05mm)
        if (precipitationMm != null && precip <= 0.05 &&
            (base.type == WeatherType.DRIZZLE || base.type == WeatherType.RAIN)
        ) {
            return when {
                temperature >= 28.0 -> {
                    if (precipitationProbability in 30..100) {
                        WeatherCondition(
                            if (isDay) "Nắng xen mây, có thể có mưa nhẹ" else "Có mây, khả năng mưa thấp",
                            WeatherType.PARTLY_CLOUDY
                        )
                    } else {
                        WeatherCondition(
                            if (isDay) "Trời nắng, có mây" else "Trời quang, có mây",
                            WeatherType.PARTLY_CLOUDY
                        )
                    }
                }
                temperature >= 23.0 -> {
                    WeatherCondition(
                        if (isDay) "Nhiều mây, có lúc hửng nắng" else "Có mây",
                        WeatherType.PARTLY_CLOUDY
                    )
                }
                else -> WeatherCondition("Nhiều mây, âm u", WeatherType.CLOUDY)
            }
        }

        // 1. Khi có lượng mưa thực tế rất nhỏ (<= 0.15mm) và không phải mã mưa to/dông bão
        if (precipitationMm != null && precip <= 0.15 && !isHeavyRainCode &&
            (base.type == WeatherType.DRIZZLE || base.type == WeatherType.RAIN)
        ) {
            return when {
                temperature >= 28.0 -> {
                    if (precipitationProbability in 25..100) {
                        WeatherCondition(
                            if (isDay) "Nắng xen mây, có thể có mưa nhẹ" else "Có mây, khả năng mưa thấp",
                            WeatherType.PARTLY_CLOUDY
                        )
                    } else {
                        WeatherCondition(
                            if (isDay) "Trời nắng, có mây" else "Trời quang, có mây",
                            WeatherType.PARTLY_CLOUDY
                        )
                    }
                }
                temperature >= 23.0 -> {
                    WeatherCondition(
                        if (isDay) "Nhiều mây, có lúc hửng nắng" else "Có mây",
                        WeatherType.PARTLY_CLOUDY
                    )
                }
                else -> WeatherCondition("Nhiều mây, âm u", WeatherType.CLOUDY)
            }
        }

        // 2. Nếu nhiệt độ cao (>= 28°C) hoặc xác suất mưa thấp (<= 35%), mà lượng mưa thực tế <= 0.25mm
        if ((base.type == WeatherType.DRIZZLE || (base.type == WeatherType.RAIN && precip <= 0.25 && !isHeavyRainCode)) &&
            precip <= 0.25 &&
            (temperature >= 28.0 || precipitationProbability in 0..35)
        ) {
            return if (precipitationProbability >= 25) {
                WeatherCondition(
                    if (isDay) "Nắng xen mây, có thể có mưa nhẹ" else "Có mây, khả năng mưa thấp",
                    WeatherType.PARTLY_CLOUDY
                )
            } else {
                WeatherCondition(
                    if (isDay) "Trời nắng, có mây" else "Trời quang, có mây",
                    WeatherType.PARTLY_CLOUDY
                )
            }
        }

        // 3. Nếu mã WMO là mưa rào vừa đến to nhưng lượng mưa dự báo thực tế nhỏ (< 1.2mm)
        if (precipitationMm != null && precip < 1.2 && isModerateOrHeavyRainCode(weatherCode)) {
            return if (precip <= 0.35) {
                WeatherCondition("Mưa nhỏ rải rác", WeatherType.DRIZZLE)
            } else {
                WeatherCondition("Mưa nhẹ", WeatherType.RAIN)
            }
        }

        // 4. Khi trời ấm/nóng (>= 25°C) và thực sự có mưa nhỏ
        if (base.type == WeatherType.DRIZZLE && temperature >= 25.0) {
            return WeatherCondition("Mưa nhỏ rải rác", WeatherType.DRIZZLE)
        }

        return base
    }

    val rainProbabilityText: String
        get() = if (precipitationProbability in 0..100) "$precipitationProbability%" else "—"
}

@Immutable
data class DailyForecast(
    val dateString: String,
    val dayOfWeek: String,
    val maxTemp: Double,
    val minTemp: Double,
    val weatherCode: Int,
    val precipitationProbability: Int,
    val sunrise: String,
    val sunset: String,
    val uvIndexMax: Double,
    val hourly24h: List<HourlyForecast> = emptyList(),
    val sourceName: String? = null,
    val precipitationSum: Double? = null
) {
    @Transient
    private var _cachedCondition: WeatherCondition? = null

    val rainProbabilityText: String
        get() = if (precipitationProbability in 0..100) "$precipitationProbability%" else "—"

    val condition: WeatherCondition
        get() {
            _cachedCondition?.let { return it }
            val computed = computeCondition()
            _cachedCondition = computed
            return computed
        }

    private fun computeCondition(): WeatherCondition {
        if (hourly24h.isNotEmpty()) {
            var hasAnyDayHour = false
            for (h in hourly24h) {
                if (h.isDay) {
                    hasAnyDayHour = true
                    break
                }
            }

            var totalRainCalc = 0.0
            var rainHours = 0
            var dayRainHours = 0
            var thunderHours = 0
            var dayHourCount = 0
            var clearDayHours = 0
            var partlyCloudyDayHours = 0
            var heavyRainHours = 0

            for (h in hourly24h) {
                val precip = h.precipitationMm ?: 0.0
                totalRainCalc += precip
                val type = h.condition.type
                val isDaySlot = !hasAnyDayHour || h.isDay
                val isRealRain = isRainType(type) &&
                    (precip >= 0.25 || (h.precipitationMm == null && h.precipitationProbability >= 45))

                if (isRealRain) rainHours++
                if (type == WeatherType.THUNDERSTORM && (precip >= 0.4 || h.precipitationProbability >= 40)) {
                    thunderHours++
                }
                if (precip >= 4.0 || (isModerateOrHeavyRainCode(h.weatherCode) && (h.precipitationMm == null || precip >= 2.0))) {
                    heavyRainHours++
                }
                if (isDaySlot) {
                    dayHourCount++
                    if (isRealRain) dayRainHours++
                    if (type == WeatherType.CLEAR) clearDayHours++
                    else if (type == WeatherType.PARTLY_CLOUDY) partlyCloudyDayHours++
                }
            }

            val totalRainMm = precipitationSum ?: totalRainCalc
            val sunnyOrPartlyDayHours = clearDayHours + partlyCloudyDayHours

            // 1. Có dông bão thực sự trong ngày
            if (thunderHours >= 2 || (thunderHours >= 1 && totalRainMm >= 2.5)) {
                return if (sunnyOrPartlyDayHours >= dayHourCount / 2 && dayRainHours <= 2) {
                    WeatherCondition("Ngày nắng, chiều tối có dông", WeatherType.THUNDERSTORM)
                } else {
                    WeatherCondition("Mưa rào và dông", WeatherType.THUNDERSTORM)
                }
            }

            // 2. Ngày khô ráo / nắng / có mây
            if (totalRainMm < 1.2 && rainHours <= 2) {
                return when {
                    maxTemp >= 35.0 && (uvIndexMax >= 6.5 || sunnyOrPartlyDayHours >= dayHourCount / 2) -> {
                        WeatherCondition("Nắng nóng gay gắt", WeatherType.CLEAR)
                    }
                    maxTemp >= 32.0 && (uvIndexMax >= 6.0 || sunnyOrPartlyDayHours >= dayHourCount / 2) -> {
                        if (clearDayHours >= dayHourCount / 2) {
                            WeatherCondition("Trời nắng nóng", WeatherType.CLEAR)
                        } else {
                            WeatherCondition("Trời nắng, mây thay đổi", WeatherType.PARTLY_CLOUDY)
                        }
                    }
                    maxTemp >= 28.0 && (uvIndexMax >= 5.0 || sunnyOrPartlyDayHours >= dayHourCount / 2) -> {
                        if (clearDayHours >= dayHourCount * 0.6) {
                            WeatherCondition("Trời nắng đẹp", WeatherType.CLEAR)
                        } else {
                            WeatherCondition("Nắng xen mây", WeatherType.PARTLY_CLOUDY)
                        }
                    }
                    clearDayHours >= dayHourCount / 2 -> {
                        WeatherCondition("Trời quang đãng", WeatherType.CLEAR)
                    }
                    sunnyOrPartlyDayHours >= dayHourCount / 2 -> {
                        WeatherCondition("Mây rải rác, hửng nắng", WeatherType.PARTLY_CLOUDY)
                    }
                    else -> {
                        WeatherCondition("Nhiều mây", WeatherType.CLOUDY)
                    }
                }
            }

            // 3. Ban ngày chủ yếu nắng ráo nhưng có mưa rào ngắn vài giờ
            if (sunnyOrPartlyDayHours >= (dayHourCount * 0.55).toInt() && rainHours in 1..4 && totalRainMm < 8.0) {
                return if (dayRainHours <= 1) {
                    WeatherCondition("Ngày nắng, tối có lúc mưa rào", WeatherType.PARTLY_CLOUDY)
                } else {
                    WeatherCondition("Nắng gián đoạn, có lúc mưa rào", WeatherType.DRIZZLE)
                }
            }

            // 4. Ngày có mưa nhiều giờ hoặc lượng mưa đáng kể
            if (totalRainMm >= 15.0 || heavyRainHours >= 2) {
                return WeatherCondition("Mưa rào vừa đến to", WeatherType.RAIN)
            }
            if (maxTemp >= 25.0) {
                return if (totalRainMm >= 4.0 || rainHours >= 5) {
                    WeatherCondition("Có mưa rào rải rác", WeatherType.RAIN)
                } else {
                    WeatherCondition("Có lúc mưa nhỏ", WeatherType.DRIZZLE)
                }
            }
            val raw = WeatherCondition.fromWmoCode(weatherCode)
            return if (isRainType(raw.type)) {
                raw
            } else {
                WeatherCondition("Có mưa nhỏ", WeatherType.DRIZZLE)
            }
        }

        // Fallback khi nguồn dữ liệu không có danh sách giờ cho ngày đó
        val rawCondition = WeatherCondition.fromWmoCode(weatherCode)
        val sumMm = precipitationSum
        val isLightOrDrizzle = rawCondition.type == WeatherType.DRIZZLE ||
            (rawCondition.type == WeatherType.RAIN && !isModerateOrHeavyRainCode(weatherCode))

        if (sumMm != null && sumMm <= 0.1 && isRainType(rawCondition.type)) {
            return if (maxTemp >= 30.0) {
                WeatherCondition("Trời nắng, mây thay đổi", WeatherType.PARTLY_CLOUDY)
            } else {
                WeatherCondition("Mây rải rác", WeatherType.PARTLY_CLOUDY)
            }
        }

        if (isLightOrDrizzle) {
            val isDryBySum = sumMm != null && sumMm < 1.0
            val isLowProbWarm = precipitationProbability in 0..40 && maxTemp >= 28.0
            val isHotHighUv = maxTemp >= 30.0 && uvIndexMax >= 6.5 && (sumMm == null || sumMm < 2.5)
            if (isDryBySum || isLowProbWarm || isHotHighUv) {
                return if (maxTemp >= 32.0 && uvIndexMax >= 6.5) {
                    WeatherCondition("Trời nắng, mây thay đổi", WeatherType.PARTLY_CLOUDY)
                } else {
                    WeatherCondition("Nắng xen mây", WeatherType.PARTLY_CLOUDY)
                }
            }
            if (rawCondition.type == WeatherType.DRIZZLE && maxTemp >= 25.0) {
                return WeatherCondition("Có lúc mưa nhỏ", WeatherType.DRIZZLE)
            }
        }

        if (rawCondition.type == WeatherType.CLEAR) {
            if (precipitationProbability >= 60 && (sumMm == null || sumMm >= 2.0)) {
                return WeatherCondition("Nắng gián đoạn, có lúc mưa rào", WeatherType.DRIZZLE)
            }
            if (precipitationProbability in 40..59 && (sumMm == null || sumMm >= 1.0)) {
                return WeatherCondition("Nắng xen mây, có thể có mưa", WeatherType.PARTLY_CLOUDY)
            }
            if (maxTemp >= 33.0) {
                return WeatherCondition("Trời nắng nóng", WeatherType.CLEAR)
            }
        }

        return rawCondition
    }
}

@Immutable
data class AirQuality(
    val pm25: Double,
    val pm10: Double,
    val aqiIndex: Int,
    val aqiScale: String? = null
) {
    val statusText: String
        get() = when {
            pm25 <= 12.0 -> "Tuyệt vời"
            pm25 <= 35.4 -> "Tốt"
            pm25 <= 55.4 -> "Trung bình"
            pm25 <= 150.4 -> "Kém"
            else -> "Nguy hại"
        }
}

@Immutable
data class WeatherData(
    val location: CityLocation,
    val current: CurrentWeather,
    val hourly24h: List<HourlyForecast>,
    val daily7Days: List<DailyForecast>,
    val airQuality: AirQuality?,
    val lastUpdated: String,
    val forecastModel: WeatherForecastModel = WeatherForecastModel.BEST_MATCH,
    val isOffline: Boolean = false,
    val providerName: String = "Không rõ nguồn"
) {
    val maxTemp24h: Double
        get() = hourly24h.maxOfOrNull { it.temperature } ?: current.temperature

    val minTemp24h: Double
        get() = hourly24h.minOfOrNull { it.temperature } ?: current.temperature
}
