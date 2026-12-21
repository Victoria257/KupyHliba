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
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

public final class WidgetFirebaseSync {

    private WidgetFirebaseSync() {}

    public static void syncAllBlocking(Context context, boolean alsoPull) {
        WidgetStorage.AuthConfig auth = WidgetStorage.getAuthConfig(context);
        if (!auth.isValid()) {
            return;
        }

        pushPendingTogglesBlocking(context, auth);
        if (alsoPull && auth.uid != null && !auth.uid.isEmpty()) {
            pullCloudDataBlocking(context, WidgetStorage.getAuthConfig(context));
        }
    }

    public static boolean pushPendingTogglesBlocking(
        Context context,
        WidgetStorage.AuthConfig auth
    ) {
        List<WidgetStorage.PendingToggle> pending =
            WidgetStorage.getUnsyncedPendingToggles(context);
        if (pending.isEmpty()) {
            return true;
        }

        String idToken = getValidIdToken(context, auth, false);
        if (idToken == null || idToken.isEmpty()) {
            return false;
        }

        boolean allSynced = true;
        for (WidgetStorage.PendingToggle toggle : pending) {
            boolean ok = commitToggleWithRetry(context, auth, idToken, toggle);
            if (ok) {
                WidgetStorage.markToggleSyncedToCloud(context, toggle.id, toggle.updatedAt);
            } else {
                allSynced = false;
            }
        }
        return allSynced;
    }

    public static boolean pullCloudDataBlocking(
        Context context,
        WidgetStorage.AuthConfig auth
    ) {
        if (!auth.isValid() || auth.uid == null || auth.uid.isEmpty()) {
            return false;
        }

        String idToken = getValidIdToken(context, auth, false);
        if (idToken == null || idToken.isEmpty()) {
            return false;
        }

        long startEpoch = WidgetStorage.getSyncEpoch(context);
        try {
            // 1. Fetch user's accessible lists
            JSONObject listsQuery = buildArrayContainsQuery("lists", "memberIds", auth.uid, 50);
            HttpResult listsRes = runQueryWithAuthRetry(context, auth, idToken, listsQuery);
            if (listsRes.statusCode < 200 || listsRes.statusCode >= 300) {
                return false;
            }
            if (listsRes.usedToken != null && !listsRes.usedToken.isEmpty()) {
                idToken = listsRes.usedToken;
            }

            JSONArray listsJson = new JSONArray();
            List<String> listIds = new ArrayList<>();
            Set<String> validListIdSet = new HashSet<>();

            JSONArray rawListsArr = new JSONArray(listsRes.body);
            for (int i = 0; i < rawListsArr.length(); i++) {
                JSONObject row = rawListsArr.optJSONObject(i);
                if (row == null) continue;
                JSONObject doc = row.optJSONObject("document");
                if (doc == null) continue;
                String id = extractDocId(doc.optString("name", ""));
                JSONObject fields = doc.optJSONObject("fields");
                if (id.isEmpty() || fields == null) continue;
                String title = getStringField(fields, "title", "Список");

                JSONObject listEntry = new JSONObject();
                listEntry.put("id", id);
                listEntry.put("title", title);
                listsJson.put(listEntry);
                listIds.add(id);
                validListIdSet.add(id);
            }

            Map<String, WidgetStorage.CategoryStyle> catMap =
                WidgetStorage.getCategoryStylesMap(context);
            Map<String, JSONObject> mergedItems = new LinkedHashMap<>();

            // 2. Fetch /lists/{listId}/items for every list using :runQuery (same RPC as Web SDK)
            int maxLists = Math.min(50, listIds.size());
            for (int i = 0; i < maxLists; i++) {
                String listId = listIds.get(i);
                JSONObject subQuery = buildCollectionQuery("items", 500);
                String runQueryEndpoint =
                    "https://firestore.googleapis.com/v1/projects/" + Uri.encode(auth.projectId) +
                    "/databases/" + Uri.encode(auth.databaseId) +
                    "/documents/lists/" + Uri.encode(listId) +
                    ":runQuery";

                HttpResult subRes = executePostWithAuthRetry(
                    context,
                    auth,
                    idToken,
                    runQueryEndpoint,
                    subQuery.toString()
                );
                if (subRes.usedToken != null && !subRes.usedToken.isEmpty()) {
                    idToken = subRes.usedToken;
                }

                if (subRes.statusCode >= 200 && subRes.statusCode < 300) {
                    if (!subRes.body.isEmpty()) {
                        JSONArray rawSubArr = new JSONArray(subRes.body);
                        for (int j = 0; j < rawSubArr.length(); j++) {
                            JSONObject row = rawSubArr.optJSONObject(j);
                            if (row == null) continue;
                            JSONObject doc = row.optJSONObject("document");
                            if (doc == null) continue;
                            JSONObject itemObj = parseItemDocument(doc, listId, true, catMap);
                            if (itemObj != null) {
                                mergedItems.put(itemObj.getString("id"), itemObj);
                            }
                        }
                    }
                    continue;
                }

                // Fallback to listDocuments GET only if :runQuery fails
                String getEndpoint =
                    "https://firestore.googleapis.com/v1/projects/" + Uri.encode(auth.projectId) +
                    "/databases/" + Uri.encode(auth.databaseId) +
                    "/documents/lists/" + Uri.encode(listId) +
                    "/items?pageSize=300";
                HttpResult getRes = executeGetWithAuthRetry(context, auth, idToken, getEndpoint);
                if (getRes.usedToken != null && !getRes.usedToken.isEmpty()) {
                    idToken = getRes.usedToken;
                }
                if (getRes.statusCode < 200 || getRes.statusCode >= 300) {
                    // Never overwrite widget cache with incomplete / legacy-only data if a list subcollection failed
                    return false;
                }
                if (!getRes.body.isEmpty()) {
                    JSONObject subJson = new JSONObject(getRes.body);
                    JSONArray docsArr = subJson.optJSONArray("documents");
                    if (docsArr != null) {
                        for (int j = 0; j < docsArr.length(); j++) {
                            JSONObject doc = docsArr.optJSONObject(j);
                            JSONObject itemObj = parseItemDocument(doc, listId, true, catMap);
                            if (itemObj != null) {
                                mergedItems.put(itemObj.getString("id"), itemObj);
                            }
                        }
                    }
                }
            }

            // 3. Fetch legacy top-level /items for backward compatibility
            JSONObject legacyQuery = buildArrayContainsQuery("items", "memberIds", auth.uid, 200);
            HttpResult legacyRes = runQueryWithAuthRetry(context, auth, idToken, legacyQuery);
            if (legacyRes.statusCode >= 200 && legacyRes.statusCode < 300 && !legacyRes.body.isEmpty()) {
                JSONArray rawLegacyArr = new JSONArray(legacyRes.body);
                for (int i = 0; i < rawLegacyArr.length(); i++) {
                    JSONObject row = rawLegacyArr.optJSONObject(i);
                    if (row == null) continue;
                    JSONObject doc = row.optJSONObject("document");
                    if (doc == null) continue;
                    JSONObject itemObj = parseItemDocument(doc, "", false, catMap);
                    if (itemObj != null) {
                        String id = itemObj.getString("id");
                        String listId = itemObj.getString("listId");
                        if (validListIdSet.contains(listId) && !mergedItems.containsKey(id)) {
                            mergedItems.put(id, itemObj);
                        }
                    }
                }
            }

            // 4. Sort active items by category order, and completed items newest-first
            List<JSONObject> itemList = new ArrayList<>(mergedItems.values());
            Collections.sort(itemList, new Comparator<JSONObject>() {
                @Override
                public int compare(JSONObject a, JSONObject b) {
                    boolean aDone = a.optBoolean("completed", false);
                    boolean bDone = b.optBoolean("completed", false);
                    if (aDone != bDone) {
                        return Boolean.compare(aDone, bDone);
                    }
                    if (aDone) {
                        int tsCmp = Long.compare(
                            b.optLong("updatedAt", 0L),
                            a.optLong("updatedAt", 0L)
                        );
                        if (tsCmp != 0) return tsCmp;
                    }
                    return Integer.compare(
                        a.optInt("categoryOrder", Integer.MAX_VALUE),
                        b.optInt("categoryOrder", Integer.MAX_VALUE)
                    );
                }
            });

            JSONArray finalItemsJson = new JSONArray();
            int limit = Math.min(500, itemList.size());
            for (int i = 0; i < limit; i++) {
                finalItemsJson.put(itemList.get(i));
            }

            WidgetStorage.saveSyncedCloudData(
                context,
                listsJson.toString(),
                finalItemsJson.toString(),
                startEpoch
            );
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static JSONObject parseItemDocument(
        JSONObject doc,
        String fallbackListId,
        boolean inSub,
        Map<String, WidgetStorage.CategoryStyle> catMap
    ) {
        if (doc == null) return null;
        String id = extractDocId(doc.optString("name", ""));
        JSONObject fields = doc.optJSONObject("fields");
        if (id.isEmpty() || fields == null) return null;

        String name = getStringField(fields, "name", "");
        if (name.isEmpty()) return null;

        String listId = getStringField(fields, "listId", fallbackListId);
        String quantity = getStringField(fields, "quantity", "");
        String category = getStringField(fields, "category", "food");
        boolean completed = getBoolField(fields, "completed", false);

        long updatedAt = getTimestampFieldMs(fields, "updatedAt");
        if (updatedAt <= 0L) {
            updatedAt = parseIsoTimestampMs(doc.optString("updateTime", ""));
        }
        if (updatedAt <= 0L) {
            updatedAt = getTimestampFieldMs(fields, "createdAt");
        }

        WidgetStorage.CategoryStyle style = catMap.get(category);
        String colorHex = style != null ? style.colorHex : "#F59E0B";
        int order = style != null ? style.order : Integer.MAX_VALUE;
        String categoryLabel = (style != null && style.label != null && !style.label.isEmpty())
            ? style.label
            : WidgetStorage.getDefaultCategoryLabel(category);

        try {
            JSONObject item = new JSONObject();
            item.put("id", id);
            item.put("listId", listId);
            item.put("name", name);
            item.put("quantity", quantity);
            item.put("completed", completed);
            item.put("categoryKey", category);
            item.put("categoryLabel", categoryLabel);
            item.put("categoryColor", colorHex);
            item.put("categoryOrder", order);
            item.put("updatedAt", updatedAt);
            item.put("inSub", inSub);
            return item;
        } catch (Exception e) {
            return null;
        }
    }

    private static JSONObject buildArrayContainsQuery(
        String collectionId,
        String fieldPath,
        String uid,
        int limit
    ) throws Exception {
        JSONObject fieldRef = new JSONObject();
        fieldRef.put("fieldPath", fieldPath);

        JSONObject valueObj = new JSONObject();
        valueObj.put("stringValue", uid);

        JSONObject fieldFilter = new JSONObject();
        fieldFilter.put("field", fieldRef);
        fieldFilter.put("op", "ARRAY_CONTAINS");
        fieldFilter.put("value", valueObj);

        JSONObject whereObj = new JSONObject();
        whereObj.put("fieldFilter", fieldFilter);

        JSONObject fromObj = new JSONObject();
        fromObj.put("collectionId", collectionId);
        JSONArray fromArr = new JSONArray();
        fromArr.put(fromObj);

        JSONObject structuredQuery = new JSONObject();
        structuredQuery.put("from", fromArr);
        structuredQuery.put("where", whereObj);
        structuredQuery.put("limit", limit);

        JSONObject body = new JSONObject();
        body.put("structuredQuery", structuredQuery);
        return body;
    }

    private static JSONObject buildCollectionQuery(String collectionId, int limit) throws Exception {
        JSONObject fromObj = new JSONObject();
        fromObj.put("collectionId", collectionId);
        JSONArray fromArr = new JSONArray();
        fromArr.put(fromObj);

        JSONObject structuredQuery = new JSONObject();
        structuredQuery.put("from", fromArr);
        structuredQuery.put("limit", limit);

        JSONObject body = new JSONObject();
        body.put("structuredQuery", structuredQuery);
        return body;
    }

    private static HttpResult runQueryWithAuthRetry(
        Context context,
        WidgetStorage.AuthConfig auth,
        String idToken,
        JSONObject body
    ) {
        String endpoint =
            "https://firestore.googleapis.com/v1/projects/" + Uri.encode(auth.projectId) +
            "/databases/" + Uri.encode(auth.databaseId) +
            "/documents:runQuery";
        return executePostWithAuthRetry(context, auth, idToken, endpoint, body.toString());
    }

    private static boolean commitToggleWithRetry(
        Context context,
        WidgetStorage.AuthConfig auth,
        String idToken,
        WidgetStorage.PendingToggle toggle
    ) {
        HttpResult res = commitToggleOnce(auth, idToken, toggle, toggle.inSub);
        if (res.statusCode == 401) {
            WidgetStorage.clearCachedIdToken(context);
            String refreshedToken = getValidIdToken(context, WidgetStorage.getAuthConfig(context), true);
            if (refreshedToken != null && !refreshedToken.isEmpty()) {
                idToken = refreshedToken;
                res = commitToggleOnce(auth, idToken, toggle, toggle.inSub);
            }
        }

        if (res.statusCode >= 200 && res.statusCode < 300) {
            return true;
        }

        // Try fallback between subcollection and top-level /items/{id}
        if (res.statusCode == 400 || res.statusCode == 404 || res.statusCode == 403) {
            HttpResult fallback = commitToggleOnce(auth, idToken, toggle, !toggle.inSub);
            return fallback.statusCode >= 200 && fallback.statusCode < 300;
        }
        return false;
    }

    private static HttpResult commitToggleOnce(
        WidgetStorage.AuthConfig auth,
        String idToken,
        WidgetStorage.PendingToggle toggle,
        boolean useSubcollection
    ) {
        if (useSubcollection && (toggle.listId == null || toggle.listId.isEmpty())) {
            return new HttpResult(400, "", idToken);
        }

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

            return executeHttp("POST", endpoint, idToken, body.toString());
        } catch (Exception e) {
            return new HttpResult(-1, "", idToken);
        }
    }

    private static HttpResult executePostWithAuthRetry(
        Context context,
        WidgetStorage.AuthConfig auth,
        String idToken,
        String endpoint,
        String body
    ) {
        HttpResult res = executeHttp("POST", endpoint, idToken, body);
        if (res.statusCode == 401) {
            WidgetStorage.clearCachedIdToken(context);
            String refreshed = getValidIdToken(context, WidgetStorage.getAuthConfig(context), true);
            if (refreshed != null && !refreshed.isEmpty()) {
                return executeHttp("POST", endpoint, refreshed, body);
            }
        }
        return res;
    }

    private static HttpResult executeGetWithAuthRetry(
        Context context,
        WidgetStorage.AuthConfig auth,
        String idToken,
        String endpoint
    ) {
        HttpResult res = executeHttp("GET", endpoint, idToken, null);
        if (res.statusCode == 401) {
            WidgetStorage.clearCachedIdToken(context);
            String refreshed = getValidIdToken(context, WidgetStorage.getAuthConfig(context), true);
            if (refreshed != null && !refreshed.isEmpty()) {
                return executeHttp("GET", endpoint, refreshed, null);
            }
        }
        return res;
    }

    private static HttpResult executeHttp(
        String method,
        String endpoint,
        String idToken,
        String jsonBody
    ) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(endpoint);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod(method);
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setRequestProperty("Authorization", "Bearer " + idToken);

            if (jsonBody != null) {
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                byte[] bytes = jsonBody.getBytes(StandardCharsets.UTF_8);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(bytes);
                }
            }

            int code = conn.getResponseCode();
            String respBody = (code >= 200 && code < 300)
                ? readAll(conn.getInputStream())
                : "";
            return new HttpResult(code, respBody, idToken);
        } catch (Exception e) {
            return new HttpResult(-1, "", idToken);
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

        if (auth.refreshToken == null || auth.refreshToken.isEmpty()) {
            return (!forceRefresh && auth.cachedIdToken != null) ? auth.cachedIdToken : null;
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
            String nextRefresh = json.optString("refresh_token", "");
            long expiresInSec = json.optLong("expires_in", 3600L);
            if (idToken.isEmpty()) {
                return null;
            }

            WidgetStorage.saveCachedIdToken(
                context,
                idToken,
                now + (expiresInSec * 1000L),
                nextRefresh
            );
            return idToken;
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private static String extractDocId(String fullName) {
        if (fullName == null || fullName.isEmpty()) return "";
        int idx = fullName.lastIndexOf('/');
        return idx >= 0 ? fullName.substring(idx + 1) : fullName;
    }

    private static String getStringField(JSONObject fields, String key, String fallback) {
        JSONObject f = fields.optJSONObject(key);
        if (f == null) return fallback;
        return f.optString("stringValue", fallback);
    }

    private static boolean getBoolField(JSONObject fields, String key, boolean fallback) {
        JSONObject f = fields.optJSONObject(key);
        if (f == null) return fallback;
        return f.optBoolean("booleanValue", fallback);
    }

    private static long getTimestampFieldMs(JSONObject fields, String key) {
        JSONObject f = fields.optJSONObject(key);
        if (f == null) return 0L;
        String ts = f.optString("timestampValue", "");
        return parseIsoTimestampMs(ts);
    }

    private static long parseIsoTimestampMs(String iso) {
        if (iso == null || iso.isEmpty()) return 0L;
        try {
            String clean = iso.trim();
            int dotIdx = clean.indexOf('.');
            long millis = 0L;
            if (dotIdx >= 0) {
                int endFrac = dotIdx + 1;
                while (endFrac < clean.length() && Character.isDigit(clean.charAt(endFrac))) {
                    endFrac++;
                }
                String frac = clean.substring(dotIdx + 1, endFrac);
                if (!frac.isEmpty()) {
                    while (frac.length() < 3) {
                        frac = frac + "0";
                    }
                    millis = Long.parseLong(frac.substring(0, 3));
                }
                clean = clean.substring(0, dotIdx) + clean.substring(endFrac);
            }
            if (clean.endsWith("Z")) {
                clean = clean.substring(0, clean.length() - 1);
            } else if (clean.length() > 19) {
                clean = clean.substring(0, 19);
            }
            SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
            Date parsed = sdf.parse(clean);
            return parsed != null ? (parsed.getTime() + millis) : 0L;
        } catch (Exception e) {
            return 0L;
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

    private static class HttpResult {
        final int statusCode;
        final String body;
        final String usedToken;

        HttpResult(int statusCode, String body, String usedToken) {
            this.statusCode = statusCode;
            this.body = body;
            this.usedToken = usedToken;
        }
    }
}
