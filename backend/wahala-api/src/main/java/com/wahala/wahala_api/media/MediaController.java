package com.wahala.wahala_api.media;

import com.wahala.wahala_api.auth.CurrentUser;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Photos and videos go from the user's phone straight to Cloudinary (never through our server).
 * This endpoint hands the browser a short-lived signed permission slip to do that.
 */
@RestController
@RequestMapping("/api/media")
public class MediaController {

    private final CurrentUser current;
    private final MediaPolicy policy;
    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;
    private final String uploadPreset;

    public MediaController(CurrentUser current, MediaPolicy policy,
                           @Value("${wahala.cloudinary.cloud-name:}") String cloudName,
                           @Value("${wahala.cloudinary.api-key:}") String apiKey,
                           @Value("${wahala.cloudinary.api-secret:}") String apiSecret,
                           @Value("${wahala.cloudinary.upload-preset:}") String uploadPreset) {
        this.current = current;
        this.policy = policy;
        this.cloudName = cloudName;
        this.apiKey = apiKey;
        this.apiSecret = apiSecret;
        this.uploadPreset = uploadPreset;
    }

    public record SignRequest(String kind) {}

    @PostMapping("/sign")
    public Map<String, Object> sign(@RequestBody SignRequest req) {
        current.require();
        if (cloudName.isBlank() || apiKey.isBlank() || apiSecret.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Media uploads are not configured yet");
        }
        String kind = req.kind() == null ? "image" : req.kind().toLowerCase();
        if (!kind.equals("image") && !kind.equals("video") && !kind.equals("audio")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "kind must be image, video or audio");
        }
        if (kind.equals("video") && !policy.videoEnabled()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Video is not available yet. Photos and voice notes only for now.");
        }
        // Cloudinary stores voice notes under the "video" resource type
        String resourceType = kind.equals("image") ? "image" : "video";
        String folder = "wahala/" + kind;
        long timestamp = System.currentTimeMillis() / 1000;

        // Cloudinary signature: sorted "k=v" pairs joined by &, secret appended, SHA-1, hex.
        StringBuilder toSign = new StringBuilder("folder=").append(folder).append("&timestamp=").append(timestamp);
        if (!uploadPreset.isBlank()) toSign.append("&upload_preset=").append(uploadPreset);
        String signature = sha1Hex(toSign + apiSecret);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("uploadUrl", "https://api.cloudinary.com/v1_1/" + cloudName + "/" + resourceType + "/upload");
        out.put("cloudName", cloudName);
        out.put("apiKey", apiKey);
        out.put("timestamp", timestamp);
        out.put("folder", folder);
        out.put("signature", signature);
        if (!uploadPreset.isBlank()) out.put("uploadPreset", uploadPreset);
        return out;
    }

    private static String sha1Hex(String s) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-1").digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : d) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
