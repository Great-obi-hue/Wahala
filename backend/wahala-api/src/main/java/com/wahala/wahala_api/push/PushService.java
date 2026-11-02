package com.wahala.wahala_api.push;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.MessagingErrorCode;
import com.google.firebase.messaging.WebpushConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Browser push through Firebase Cloud Messaging. Does nothing (and never fails a request) until
 * a Firebase service account is configured, so the app runs fine without it.
 */
@Service
public class PushService {

    private static final Logger log = LoggerFactory.getLogger(PushService.class);

    private final JdbcClient jdbc;
    private final String credentialsJson;
    private final String credentialsFile;
    private final ExecutorService pool = Executors.newFixedThreadPool(2);
    private boolean tried;
    private boolean ready;

    public PushService(JdbcClient jdbc,
                       @Value("${wahala.push.credentials-json:}") String credentialsJson,
                       @Value("${wahala.push.credentials-file:}") String credentialsFile) {
        this.jdbc = jdbc;
        this.credentialsJson = credentialsJson;
        this.credentialsFile = credentialsFile;
    }

    private synchronized boolean init() {
        if (tried) return ready;
        tried = true;
        try {
            GoogleCredentials creds;
            if (!credentialsJson.isBlank()) {
                creds = GoogleCredentials.fromStream(
                        new ByteArrayInputStream(credentialsJson.getBytes(StandardCharsets.UTF_8)));
            } else if (!credentialsFile.isBlank()) {
                try (InputStream in = new FileInputStream(credentialsFile)) {
                    creds = GoogleCredentials.fromStream(in);
                }
            } else {
                log.info("Push notifications are OFF (no Firebase service account configured).");
                return false;
            }
            if (FirebaseApp.getApps().isEmpty()) {
                FirebaseApp.initializeApp(FirebaseOptions.builder().setCredentials(creds).build());
            }
            ready = true;
            log.info("Push notifications are ON.");
        } catch (Exception e) {
            log.warn("Push notifications could not start: {}", e.getMessage());
        }
        return ready;
    }

    public void register(UUID userId, String token, String userAgent) {
        String ua = userAgent == null ? null : (userAgent.length() > 300 ? userAgent.substring(0, 300) : userAgent);
        jdbc.sql("INSERT INTO push_tokens (user_id, token, user_agent) VALUES (:u, :t, :ua) "
                        + "ON CONFLICT (token) DO UPDATE SET user_id = :u, last_seen_at = now()")
                .param("u", userId).param("t", token).param("ua", ua, java.sql.Types.VARCHAR).update();
    }

    public void unregister(UUID userId, String token) {
        jdbc.sql("DELETE FROM push_tokens WHERE user_id = :u AND token = :t")
                .param("u", userId).param("t", token).update();
    }

    /** Fire and forget: never slows down or breaks the request that caused it. */
    public void send(UUID userId, String title, String body, String path) {
        if (userId == null || !init()) return;
        pool.execute(() -> {
            try {
                sendNow(userId, title, body, path);
            } catch (Exception e) {
                log.warn("Push failed: {}", e.getMessage());
            }
        });
    }

    private void sendNow(UUID userId, String title, String body, String path) {
        List<String> tokens = jdbc.sql("SELECT token FROM push_tokens WHERE user_id = :u")
                .param("u", userId).query(String.class).list();
        for (String token : tokens) {
            Message m = Message.builder()
                    .setToken(token)
                    .putData("title", title)
                    .putData("body", body == null ? "" : body)
                    .putData("url", path == null ? "/" : path)
                    .setWebpushConfig(WebpushConfig.builder()
                            .putHeader("Urgency", "high")
                            .putHeader("TTL", "86400")
                            .build())
                    .build();
            try {
                FirebaseMessaging.getInstance().send(m);
            } catch (FirebaseMessagingException e) {
                if (e.getMessagingErrorCode() == MessagingErrorCode.UNREGISTERED) {
                    // the browser was uninstalled or the person revoked permission
                    jdbc.sql("DELETE FROM push_tokens WHERE token = :t").param("t", token).update();
                } else {
                    log.warn("Push to one device failed: {}", e.getMessage());
                }
            }
        }
    }
}
