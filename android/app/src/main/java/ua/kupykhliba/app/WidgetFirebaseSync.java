package ua.kupykhliba.app;

import android.content.Context;
import android.net.Uri;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

public final class WidgetFirebaseSync {
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private WidgetFirebaseSync() {}

    public static void syncPendingTogglesAsync(Context context) {
        final Context appCtx = context.getApplicationContext();
        EXECUTOR.execute(() -> syncPendingTogglesBlocking(appCtx));
    }

    public static void syncPendingTogglesBlocking(Context context) {
        WidgetStorage.AuthConfig auth = WidgetStorage.getAuthConfig(context);
        if (!auth.isValid()) {
            return;
        }

        List<WidgetStorage.PendingToggle> pending = WidgetStorage.getUnsyncedPendingToggles(context);
        if (pending.isEmpty()) {
            return;
        }

        String idToken = getValidIdToken(context, auth, false);
        if (idToken == null || idToken.isEmpty()) {
            return;
        }

        for (WidgetStorage.PendingToggle toggle : pending) {
            boolean ok = commitToggleWithRetry(context, auth, idToken, toggle);
            if (ok) {
                WidgetStorage.markToggleSyncedToCloud(context, toggle.id, toggle.updatedAt);
            }
        }
    }

    private static boolean commitToggleWithRetry(
        Context context,
        WidgetStorage.AuthConfig auth,
        String idToken,
        WidgetStorage.PendingToggle toggle
    ) {
        int code = commitToggleOnce(auth, idToken, toggle, toggle.inSub);
        if (code == 401) {
            WidgetStorage.clearCachedIdToken(context);
            String refreshedToken = getValidIdToken(context, WidgetStorage.getAuthConfig(context), true);
            if (refreshedToken != null && !refreshedToken.isEmpty()) {
                idToken = refreshedToken;
                code = commitToggleOnce(auth, idToken, toggle, toggle.inSub);
            }
        }

        if (code >= 200 && code < 300) {
            return true;
        }

        // If subcollection path was not found (legacy item fallback), try top-level items/{id}
        if ((code == 400 || code == 404) && toggle.inSub) {
            int fallbackCode = commitToggleOnce(auth, idToken, toggle, false);
            return fallbackCode >= 200 && fallbackCode < 300;
        }
        return false;
    }

    private static int commitToggleOnce(
        WidgetStorage.AuthConfig auth,
        String idToken,
        WidgetStorage.PendingToggle toggle,
        boolean useSubcollection
    ) {
        if (useSubcollection && (toggle.listId == null || toggle.listId.isEmpty())) {
            return 400;
        }

        HttpURLConnection conn = null;
        try {
            String docPath;
            if (useSubcollection) {
                docPath =
                    "projects/" + auth.projectId +
                    "/databases/" + auth.databaseId +
                    "/documents/lists/" + Uri.encode(toggle.listId) +
                    "/items/" + Uri.encode(toggle.id);
            } else {
                docPath =
                    "projects/" + auth.projectId +
                    "/databases/" + auth.databaseId +
                    "/documents/items/" + Uri.encode(toggle.id);
            }

            String endpoint =
                "https://firestore.googleapis.com/v1/projects/" + Uri.encode(auth.projectId) +
                "/databases/" + Uri.encode(auth.databaseId) +
                "/documents:commit";

            JSONObject completedValue = new JSONObject();
            completedValue.put("booleanValue", toggle.completed);

            JSONObject fields = new JSONObject();
            fields.put("completed", completedValue);

            JSONObject updateObj = new JSONObject();
            updateObj.put("name", docPath);
            updateObj.put("fields", fields);

            JSONArray fieldPaths = new JSONArray();
            fieldPaths.put("completed");
            JSONObject updateMask = new JSONObject();
            updateMask.put("fieldPaths", fieldPaths);

            JSONObject serverTimeTransform = new JSONObject();
            serverTimeTransform.put("fieldPath", "updatedAt");
            serverTimeTransform.put("setToServerValue", "REQUEST_TIME");
            JSONArray updateTransforms = new JSONArray();
            updateTransforms.put(serverTimeTransform);

            JSONObject currentDoc = new JSONObject();
            currentDoc.put("exists", true);

            JSONObject writeObj = new JSONObject();
            writeObj.put("update", updateObj);
            writeObj.put("updateMask", updateMask);
            writeObj.put("updateTransforms", updateTransforms);
            writeObj.put("currentDocument", currentDoc);

            JSONArray writes = new JSONArray();
            writes.put(writeObj);

            JSONObject body = new JSONObject();
            body.put("writes", writes);

            URL url = new URL(endpoint);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Authorization", "Bearer " + idToken);
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");

            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(bytes);
            }

            return conn.getResponseCode();
        } catch (Exception e) {
            return -1;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private static String getValidIdToken(
        Context context,
        WidgetStorage.AuthConfig auth,
        boolean forceRefresh
    ) {
        long now = System.currentTimeMillis();
        if (
            !forceRefresh &&
            auth.cachedIdToken != null &&
            !auth.cachedIdToken.isEmpty() &&
            auth.cachedIdTokenExpiresAt > now + 60000L
        ) {
            return auth.cachedIdToken;
        }

        HttpURLConnection conn = null;
        try {
            String endpoint =
                "https://securetoken.googleapis.com/v1/token?key=" +
                URLEncoder.encode(auth.apiKey, "UTF-8");
            String form =
                "grant_type=refresh_token&refresh_token=" +
                URLEncoder.encode(auth.refreshToken, "UTF-8");

            URL url = new URL(endpoint);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");

            byte[] bytes = form.getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(bytes);
            }

            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                return null;
            }

            String respText = readAll(conn.getInputStream());
            JSONObject json = new JSONObject(respText);
            String idToken = json.optString("id_token", "");
            long expiresInSec = json.optLong("expires_in", 3600L);
            if (idToken.isEmpty()) {
                return null;
            }

            WidgetStorage.saveCachedIdToken(context, idToken, now + (expiresInSec * 1000L));
            return idToken;
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private static String readAll(InputStream is) {
        if (is == null) return "";
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line);
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }
}
