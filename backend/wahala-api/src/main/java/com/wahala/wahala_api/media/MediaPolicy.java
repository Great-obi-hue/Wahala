package com.wahala.wahala_api.media;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

/** Rules for photos, videos and voice notes attached to stories and messages. */
@Component
public class MediaPolicy {

    public static final Set<String> TYPES = Set.of("IMAGE", "VIDEO", "AUDIO");
    public static final int MAX_VIDEO_SECONDS = 60;
    public static final int MAX_AUDIO_SECONDS = 60;

    private final String cloudName;
    private final boolean videoEnabled;

    public MediaPolicy(@Value("${wahala.cloudinary.cloud-name:}") String cloudName,
                       @Value("${wahala.media.video-enabled:false}") boolean videoEnabled) {
        this.cloudName = cloudName;
        this.videoEnabled = videoEnabled;
    }

    public boolean videoEnabled() {
        return videoEnabled;
    }

    /** Throws 400 unless the url/type/duration combination is acceptable. */
    public void validate(String url, String type, Integer seconds) {
        if (url == null || url.isBlank()) {
            if (type != null && !type.isBlank()) bad("mediaType given without mediaUrl");
            return;
        }
        if (type == null || !TYPES.contains(type.toUpperCase())) bad("mediaType must be one of " + TYPES);
        requireAllowedUrl(url);
        String t = type.toUpperCase();
        if (t.equals("VIDEO") && !videoEnabled) bad("Video is not available yet. Photos and voice notes only for now.");
        if (t.equals("VIDEO") && seconds != null && seconds > MAX_VIDEO_SECONDS) {
            bad("Videos can be at most " + MAX_VIDEO_SECONDS + " seconds");
        }
        if (t.equals("AUDIO") && seconds != null && seconds > MAX_AUDIO_SECONDS) {
            bad("Voice notes can be at most " + MAX_AUDIO_SECONDS + " seconds");
        }
    }

    /** Only our own Cloudinary account may be linked, so nobody can hotlink random (or harmful) files. */
    public void requireAllowedUrl(String url) {
        if (!url.startsWith("https://")) bad("Media links must be https");
        if (!cloudName.isBlank() && !url.startsWith("https://res.cloudinary.com/" + cloudName + "/")) {
            bad("Media must be uploaded through Wahala");
        }
    }

    public String thumbnail(String url, String type) {
        if (url == null || type == null) return null;
        if (type.equals("IMAGE")) return url;
        if (type.equals("VIDEO") && url.contains("/video/upload/")) {
            String t = url.replace("/video/upload/", "/video/upload/so_0,w_640,c_limit/");
            int dot = t.lastIndexOf('.');
            return dot > t.lastIndexOf('/') ? t.substring(0, dot) + ".jpg" : t + ".jpg";
        }
        return null;
    }

    private static void bad(String msg) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
    }
}
