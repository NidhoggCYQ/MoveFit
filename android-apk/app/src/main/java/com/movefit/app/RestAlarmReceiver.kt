package com.movefit.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager

class RestAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
        val wakeLock = try {
            @Suppress("DEPRECATION")
            pm?.newWakeLock(
                PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP or PowerManager.ON_AFTER_RELEASE,
                "MoveFit:RestAlarmScreenWake"
            )?.apply { acquire(5000L) }
        } catch (_: Throwable) {
            try {
                pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "MoveFit:RestAlarmWakeLock")?.apply {
                    acquire(5000L)
                }
            } catch (_: Throwable) {
                null
            }
        }

        try {
            val title = intent.getStringExtra(RestAlarmHelper.EXTRA_TITLE) ?: "MoveFit · 组间休息结束"
            val content = intent.getStringExtra(RestAlarmHelper.EXTRA_CONTENT) ?: "时间到了，该继续下一组训练了！"
            RestAlarmHelper.showRestEndNotification(context, title, content)
            RestAlarmHelper.vibrateRestEnd(context)
        } finally {
            try {
                if (wakeLock?.isHeld == true) wakeLock.release()
            } catch (_: Throwable) {
            }
        }
    }
}
