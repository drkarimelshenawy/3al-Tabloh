package com.altabloh.app;

import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * One explicitly authorized notification listener shared by the existing
 * MediaSession access and optional Integration Lab. No notification callbacks,
 * collection, logging, storage or network transmission. The lab pulls a snapshot
 * only while open; unrelated notifications are discarded before reading extras.
 */
public final class TablohMediaListenerService extends NotificationListenerService {
    private static volatile TablohMediaListenerService connected;

    @Override public void onListenerConnected() {
        super.onListenerConnected();
        connected = this;
    }
    @Override public void onListenerDisconnected() {
        if (connected == this) connected = null;
        super.onListenerDisconnected();
    }
    @Override public void onDestroy() {
        if (connected == this) connected = null;
        super.onDestroy();
    }
    static StatusBarNotification[] activeForLab() {
        TablohMediaListenerService listener = connected;
        return listener == null ? null : listener.getActiveNotifications();
    }
}
