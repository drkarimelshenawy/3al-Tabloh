package com.altabloh.app;

import android.service.notification.NotificationListenerService;

/**
 * Optional Android media-session access token.
 * The user must explicitly enable notification access in Android Settings.
 * This service intentionally processes no notifications, logs no content,
 * and sends no notification or playback metadata to a server.
 */
public final class TablohMediaListenerService extends NotificationListenerService {
    // No notification callbacks: the class is only passed as a ComponentName
    // to MediaSessionManager.getActiveSessions after user authorization.
}
