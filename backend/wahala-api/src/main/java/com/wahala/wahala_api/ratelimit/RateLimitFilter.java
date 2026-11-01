package com.wahala.wahala_api.ratelimit;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Stops floods from one source, in memory, no extra service needed (works on a single server).
 * Signed-in people are counted per account; everyone else per IP address.
 * IP limits are deliberately generous: many Nigerian phones share one IP address through their network.
 * Put Cloudflare in front too; this is the second line of defence.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final ConcurrentHashMap<String, long[]> windows = new ConcurrentHashMap<>();

    private final boolean enabled;
    private final int readsPerMinuteUser;
    private final int readsPerMinuteIp;
    private final int writesPerMinuteUser;
    private final int writesPerMinuteIp;

    public RateLimitFilter(@Value("${wahala.rate-limit.enabled:true}") boolean enabled,
                           @Value("${wahala.rate-limit.reads-per-minute-user:300}") int readsUser,
                           @Value("${wahala.rate-limit.reads-per-minute-ip:1200}") int readsIp,
                           @Value("${wahala.rate-limit.writes-per-minute-user:60}") int writesUser,
                           @Value("${wahala.rate-limit.writes-per-minute-ip:30}") int writesIp) {
        this.enabled = enabled;
        this.readsPerMinuteUser = readsUser;
        this.readsPerMinuteIp = readsIp;
        this.writesPerMinuteUser = writesUser;
        this.writesPerMinuteIp = writesIp;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !enabled || !request.getRequestURI().startsWith("/api/") || "OPTIONS".equals(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        boolean write = !"GET".equals(req.getMethod()) && !"HEAD".equals(req.getMethod());
        String who = identity(req);
        String key;
        int limit;
        if (who != null) {
            key = (write ? "uw:" : "ur:") + who;
            limit = write ? writesPerMinuteUser : readsPerMinuteUser;
        } else {
            key = (write ? "iw:" : "ir:") + clientIp(req);
            limit = write ? writesPerMinuteIp : readsPerMinuteIp;
        }
        if (!allow(key, limit)) {
            res.setStatus(429);
            res.setHeader("Retry-After", "30");
            res.setContentType("application/json");
            res.getWriter().write("{\"error\":\"Too many requests. Please slow down.\"}");
            return;
        }
        chain.doFilter(req, res);
    }

    private boolean allow(String key, int limit) {
        long minute = System.currentTimeMillis() / 60_000;
        if (windows.size() > 200_000) windows.entrySet().removeIf(e -> e.getValue()[0] != minute);
        long[] w = windows.compute(key, (k, old) -> {
            if (old == null || old[0] != minute) return new long[]{minute, 1};
            old[1]++;
            return old;
        });
        return w[1] <= limit;
    }

    /** The signed-in person (a token fingerprint, or the dev header), or null for anonymous requests. */
    private static String identity(HttpServletRequest req) {
        String dev = req.getHeader("X-User-Id");
        if (dev != null && !dev.isBlank()) return dev;
        String auth = req.getHeader("Authorization");
        if (auth != null && auth.length() > 40) {
            // the tail of a JWT is its signature: unique per token and cheap to use as a key
            return auth.substring(auth.length() - 32);
        }
        return null;
    }

    private static String clientIp(HttpServletRequest req) {
        String cf = req.getHeader("CF-Connecting-IP");
        if (cf != null && !cf.isBlank()) return cf.trim();
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) return xff.split(",")[0].trim();
        return req.getRemoteAddr();
    }
}
