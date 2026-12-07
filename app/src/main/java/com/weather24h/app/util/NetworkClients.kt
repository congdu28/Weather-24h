package com.weather24h.app.util

import android.app.ActivityManager
import android.content.Context
import com.google.gson.Gson
import okhttp3.OkHttpClient
import java.util.concurrent.TimeUnit

/**
 * Dùng chung duy nhất 1 ConnectionPool + Dispatcher của OkHttpClient và 1 instance Gson
 * cho toàn bộ ứng dụng, giúp giảm RAM, luồng nền và thời gian khởi động trên máy cấu hình thấp.
 */
object SharedClients {
    val gson: Gson by lazy { Gson() }

    val baseHttpClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .writeTimeout(15, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .build()
    }

    fun httpClient(
        connectTimeoutSec: Long = 15,
        readTimeoutSec: Long = 15,
        writeTimeoutSec: Long = 15
    ): OkHttpClient {
        if (connectTimeoutSec == 15L && readTimeoutSec == 15L && writeTimeoutSec == 15L) {
            return baseHttpClient
        }
        return baseHttpClient.newBuilder()
            .connectTimeout(connectTimeoutSec, TimeUnit.SECONDS)
            .readTimeout(readTimeoutSec, TimeUnit.SECONDS)
            .writeTimeout(writeTimeoutSec, TimeUnit.SECONDS)
            .build()
    }
}

/**
 * Nhận diện thiết bị cấu hình thấp (RAM <= 4GB, Android Go/lowRamDevice hoặc <= 4 nhân CPU)
 * để tự động tinh gọn hiệu ứng nền ở chế độ BALANCED, đảm bảo cuộn mượt 60 FPS.
 */
object DevicePerformanceHelper {
    @Volatile
    private var cachedIsLowEnd: Boolean? = null

    fun isLowEndDevice(context: Context): Boolean {
        cachedIsLowEnd?.let { return it }
        val result = try {
            val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
            if (am?.isLowRamDevice == true) {
                true
            } else {
                val memInfo = ActivityManager.MemoryInfo()
                am?.getMemoryInfo(memInfo)
                val lowMem = memInfo.totalMem in 1L..4_500_000_000L
                val lowCpu = Runtime.getRuntime().availableProcessors() <= 4
                lowMem || lowCpu
            }
        } catch (_: Exception) {
            false
        }
        cachedIsLowEnd = result
        return result
    }
}
