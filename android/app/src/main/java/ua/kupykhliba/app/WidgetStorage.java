package ua.kupykhliba.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

public final class WidgetStorage {
    private static final String PREFS_NAME = "kupykhliba_widget_prefs";
    private static final String KEY_OPACITY = "opacity";
    private static final String KEY_FONT_SIZE_SP = "fontSizeSp";
    private static final String KEY_THEME = "theme";
    private static final String KEY_PINNED_LIST_ID = "pinnedListId";
    private static final String KEY_SHOW_COMPLETED = "showCompleted";
    private static final String KEY_DROPDOWN_OPEN = "dropdownOpen";
    private static final String KEY_PENDING_OPEN_ADD = "pendingOpenAdd";
    private static final String KEY_PENDING_OPEN_WIDGET_SETTINGS = "pendingOpenWidgetSettings";
    private static final String KEY_ACTIVE_LIST_ID = "activeListId";
    private static final String KEY_LISTS_JSON = "listsJson";
    private static final String KEY_ITEMS_JSON = "itemsJson";
    private static final String KEY_CATEGORIES_JSON = "categoriesJson";
    private static final String KEY_PENDING_TOGGLES_JSON = "pendingTogglesJson";
    private static final String KEY_LAST_SYNCED_AT = "lastSyncedAt";
    private static final String KEY_SYNCING_NOW = "syncingNow";
    private static final String KEY_SYNC_EPOCH = "syncEpoch";
    private static final String KEY_LAST_LIST_FP = "lastListFingerprint";
    private static final String KEY_LAST_DROPDOWN_FP = "lastDropdownFingerprint";
    private static final String KEY_LAST_THEME_FP = "lastThemeFingerprint";
    private static final String KEY_LAST_STATS_FP = "lastStatsFingerprint";

    private static final String KEY_AUTH_API_KEY = "authApiKey";
    private static final String KEY_AUTH_PROJECT_ID = "authProjectId";
    private static final String KEY_AUTH_DATABASE_ID = "authDatabaseId";
    private static final String KEY_AUTH_REFRESH_TOKEN = "authRefreshToken";
    private static final String KEY_AUTH_UID = "authUid";
    private static final String KEY_AUTH_ID_TOKEN = "authIdToken";
    private static final String KEY_AUTH_ID_TOKEN_EXPIRES_AT = "authIdTokenExpiresAt";

    private WidgetStorage() {}

    public static synchronized long getSyncEpoch(Context context) {
        return prefs(context).getLong(KEY_SYNC_EPOCH, 0L);
    }

    public static class WidgetSettings {
        public final int opacity;
        public final int fontSizeSp;
        public final String theme;
        public final String pinnedListId;
        public final boolean showCompleted;

        public WidgetSettings(
            int opacity,
            int fontSizeSp,
            String theme,
            String pinnedListId,
            boolean showCompleted
        ) {
            this.opacity = Math.max(0, Math.min(100, opacity));
            this.fontSizeSp = Math.max(11, Math.min(24, fontSizeSp));
            this.theme = "dark".equals(theme) ? "dark" : "light";
            this.pinnedListId =
                (pinnedListId != null && !pinnedListId.isEmpty()) ? pinnedListId : "ACTIVE";
            this.showCompleted = showCompleted;
        }
    }

    public static class WidgetListEntry {
        public final String id;
        public final String title;

        public WidgetListEntry(String id, String title) {
            this.id = id;
            this.title = title;
        }
    }

    public static class WidgetItemEntry {
        public final String id;
        public final String listId;
        public final String name;
        public final String quantity;
        public final String categoryKey;
        public final String categoryLabel;
        public final int dotColor;
        public final boolean completed;
        public final int categoryOrder;
        public final long updatedAt;

        public WidgetItemEntry(
            String id,
            String listId,
            String name,
            String quantity,
            String categoryKey,
            String categoryLabel,
            int dotColor,
            boolean completed,
            int categoryOrder,
            long updatedAt
        ) {
            this.id = id;
            this.listId = listId;
            this.name = name;
            this.quantity = quantity;
            this.categoryKey = categoryKey;
            this.categoryLabel = categoryLabel;
            this.dotColor = dotColor;
            this.completed = completed;
            this.categoryOrder = categoryOrder;
            this.updatedAt = updatedAt;
        }
    }

    public static class CategoryStyle {
        public final String label;
        public final String colorHex;
        public final int order;

        public CategoryStyle(String label, String colorHex, int order) {
            this.label = label;
            this.colorHex = colorHex;
            this.order = order;
        }
    }

    public static class ProgressStats {
        public final int completedCount;
        public final int totalCount;
        public final int activeCount;
        public final int percent;

        public ProgressStats(int completedCount, int totalCount) {
            this.completedCount = completedCount;
            this.totalCount = totalCount;
            this.activeCount = Math.max(0, totalCount - completedCount);
            this.percent = totalCount > 0 ? Math.round((completedCount * 100f) / totalCount) : 0;
        }
    }

    public static class AuthConfig {
        public final String apiKey;
        public final String projectId;
        public final String databaseId;
        public final String refreshToken;
        public final String uid;
        public final String cachedIdToken;
        public final long cachedIdTokenExpiresAt;

        public AuthConfig(
            String apiKey,
            String projectId,
            String databaseId,
            String refreshToken,
            String uid,
            String cachedIdToken,
            long cachedIdTokenExpiresAt
        ) {
            this.apiKey = apiKey;
            this.projectId = projectId;
            this.databaseId = databaseId;
            this.refreshToken = refreshToken;
            this.uid = uid;
            this.cachedIdToken = cachedIdToken;
            this.cachedIdTokenExpiresAt = cachedIdTokenExpiresAt;
        }

        public boolean isValid() {
            return (
                apiKey != null && !apiKey.isEmpty() &&
                projectId != null && !projectId.isEmpty() &&
                databaseId != null && !databaseId.isEmpty() &&
                (
                    (refreshToken != null && !refreshToken.isEmpty()) ||
                    (cachedIdToken != null && !cachedIdToken.isEmpty())
                )
            );
        }
    }

    public static class PendingToggle {
        public final String id;
        public final String listId;
        public final boolean inSub;
        public final boolean completed;
        public final long updatedAt;
        public final boolean syncedToCloud;

        public PendingToggle(
            String id,
            String listId,
            boolean inSub,
            boolean completed,
            long updatedAt,
            boolean syncedToCloud
        ) {
            this.id = id;
            this.listId = listId;
            this.inSub = inSub;
            this.completed = completed;
            this.updatedAt = updatedAt;
            this.syncedToCloud = syncedToCloud;
        }
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static WidgetSettings getSettings(Context context) {
        SharedPreferences sp = prefs(context);
        int opacity = sp.getInt(KEY_OPACITY, 92);
        int fontSizeSp = sp.getInt(KEY_FONT_SIZE_SP, 15);
        String theme = sp.getString(KEY_THEME, "light");
        String pinnedListId = sp.getString(KEY_PINNED_LIST_ID, "ACTIVE");
        boolean showCompleted = sp.getBoolean(KEY_SHOW_COMPLETED, true);
        return new WidgetSettings(opacity, fontSizeSp, theme, pinnedListId, showCompleted);
    }

    public static void saveSettings(
        Context context,
        int opacity,
        int fontSizeSp,
        String theme,
        String pinnedListId,
        boolean showCompleted
    ) {
        WidgetSettings safe = new WidgetSettings(
            opacity,
            fontSizeSp,
            theme,
            pinnedListId,
            showCompleted
        );
        prefs(context)
            .edit()
            .putInt(KEY_OPACITY, safe.opacity)
            .putInt(KEY_FONT_SIZE_SP, safe.fontSizeSp)
            .putString(KEY_THEME, safe.theme)
            .putString(KEY_PINNED_LIST_ID, safe.pinnedListId)
            .putBoolean(KEY_SHOW_COMPLETED, safe.showCompleted)
            .apply();
    }

    public static void saveAuthConfig(
        Context context,
        String apiKey,
        String projectId,
        String databaseId,
        String refreshToken,
        String uid,
        String idToken,
        long idTokenExpiresAt
    ) {
        SharedPreferences sp = prefs(context);
        String oldUid = sp.getString(KEY_AUTH_UID, "");
        String oldRefresh = sp.getString(KEY_AUTH_REFRESH_TOKEN, "");
        SharedPreferences.Editor ed = sp.edit()
            .putString(KEY_AUTH_API_KEY, apiKey != null ? apiKey : "")
            .putString(KEY_AUTH_PROJECT_ID, projectId != null ? projectId : "")
            .putString(KEY_AUTH_DATABASE_ID, databaseId != null ? databaseId : "")
            .putString(KEY_AUTH_UID, uid != null ? uid : "");

        if (refreshToken != null && !refreshToken.isEmpty()) {
            ed.putString(KEY_AUTH_REFRESH_TOKEN, refreshToken);
        }

        if (idToken != null && !idToken.isEmpty()) {
            long effectiveExp = idTokenExpiresAt > 0L
                ? idTokenExpiresAt
                : (System.currentTimeMillis() + 50L * 60L * 1000L);
            ed.putString(KEY_AUTH_ID_TOKEN, idToken)
              .putLong(KEY_AUTH_ID_TOKEN_EXPIRES_AT, effectiveExp);
        } else if (!oldUid.equals(uid) || (refreshToken != null && !oldRefresh.equals(refreshToken))) {
            ed.remove(KEY_AUTH_ID_TOKEN).remove(KEY_AUTH_ID_TOKEN_EXPIRES_AT);
        }
        ed.apply();
    }

    public static void clearAuthConfig(Context context) {
        prefs(context)
            .edit()
            .remove(KEY_AUTH_REFRESH_TOKEN)
            .remove(KEY_AUTH_UID)
            .remove(KEY_AUTH_ID_TOKEN)
            .remove(KEY_AUTH_ID_TOKEN_EXPIRES_AT)
            .apply();
    }

    public static AuthConfig getAuthConfig(Context context) {
        SharedPreferences sp = prefs(context);
        return new AuthConfig(
            sp.getString(KEY_AUTH_API_KEY, ""),
            sp.getString(KEY_AUTH_PROJECT_ID, ""),
            sp.getString(KEY_AUTH_DATABASE_ID, ""),
            sp.getString(KEY_AUTH_REFRESH_TOKEN, ""),
            sp.getString(KEY_AUTH_UID, ""),
            sp.getString(KEY_AUTH_ID_TOKEN, ""),
            sp.getLong(KEY_AUTH_ID_TOKEN_EXPIRES_AT, 0L)
        );
    }

    public static void saveCachedIdToken(
        Context context,
        String idToken,
        long expiresAtMs,
        String rotatedRefreshToken
    ) {
        SharedPreferences.Editor ed = prefs(context)
            .edit()
            .putString(KEY_AUTH_ID_TOKEN, idToken != null ? idToken : "")
            .putLong(KEY_AUTH_ID_TOKEN_EXPIRES_AT, expiresAtMs);
        if (rotatedRefreshToken != null && !rotatedRefreshToken.isEmpty()) {
            ed.putString(KEY_AUTH_REFRESH_TOKEN, rotatedRefreshToken);
        }
        ed.apply();
    }

    public static void clearCachedIdToken(Context context) {
        prefs(context)
            .edit()
            .remove(KEY_AUTH_ID_TOKEN)
            .remove(KEY_AUTH_ID_TOKEN_EXPIRES_AT)
            .apply();
    }

    public static boolean isSyncing(Context context) {
        return prefs(context).getBoolean(KEY_SYNCING_NOW, false);
    }

    public static void setSyncing(Context context, boolean syncing) {
        prefs(context).edit().putBoolean(KEY_SYNCING_NOW, syncing).apply();
    }

    public static void setPinnedListId(Context context, String pinnedListId) {
        String safeId = (pinnedListId != null && !pinnedListId.isEmpty()) ? pinnedListId : "ACTIVE";
        prefs(context)
            .edit()
            .putString(KEY_PINNED_LIST_ID, safeId)
            .putBoolean(KEY_DROPDOWN_OPEN, false)
            .apply();
    }

    public static boolean isDropdownOpen(Context context) {
        return prefs(context).getBoolean(KEY_DROPDOWN_OPEN, false);
    }

    public static void setDropdownOpen(Context context, boolean open) {
        prefs(context).edit().putBoolean(KEY_DROPDOWN_OPEN, open).apply();
    }

    public static void setPendingOpenAdd(Context context, boolean pending) {
        prefs(context).edit().putBoolean(KEY_PENDING_OPEN_ADD, pending).apply();
    }

    public static boolean consumePendingOpenAdd(Context context) {
        SharedPreferences sp = prefs(context);
        boolean pending = sp.getBoolean(KEY_PENDING_OPEN_ADD, false);
        if (pending) {
            sp.edit().putBoolean(KEY_PENDING_OPEN_ADD, false).apply();
        }
        return pending;
    }

    public static void setPendingOpenWidgetSettings(Context context, boolean pending) {
        prefs(context).edit().putBoolean(KEY_PENDING_OPEN_WIDGET_SETTINGS, pending).apply();
    }

    public static boolean consumePendingOpenWidgetSettings(Context context) {
        SharedPreferences sp = prefs(context);
        boolean pending = sp.getBoolean(KEY_PENDING_OPEN_WIDGET_SETTINGS, false);
        if (pending) {
            sp.edit().putBoolean(KEY_PENDING_OPEN_WIDGET_SETTINGS, false).apply();
        }
        return pending;
    }

    public static synchronized void saveData(
        Context context,
        String activeListId,
        String listsJson,
        String itemsJson,
        String categoriesJson
    ) {
        SharedPreferences sp = prefs(context);
        long nextEpoch = sp.getLong(KEY_SYNC_EPOCH, 0L) + 1L;
        String finalItemsJson = applyPendingOverrides(
            sp.getString(KEY_PENDING_TOGGLES_JSON, "[]"),
            itemsJson != null ? itemsJson : "[]",
            false
        );

        SharedPreferences.Editor ed = sp.edit()
            .putString(KEY_ACTIVE_LIST_ID, activeListId != null ? activeListId : "ALL")
            .putString(KEY_LISTS_JSON, listsJson != null ? listsJson : "[]")
            .putString(KEY_ITEMS_JSON, finalItemsJson)
            .putLong(KEY_LAST_SYNCED_AT, System.currentTimeMillis())
            .putLong(KEY_SYNC_EPOCH, nextEpoch);

        if (categoriesJson != null && !categoriesJson.isEmpty()) {
            ed.putString(KEY_CATEGORIES_JSON, categoriesJson);
        }
        ed.apply();
    }

    public static synchronized boolean saveSyncedCloudData(
        Context context,
        String listsJson,
        String itemsJson,
        long expectedEpoch
    ) {
        SharedPreferences sp = prefs(context);
        long currentEpoch = sp.getLong(KEY_SYNC_EPOCH, 0L);
        if (expectedEpoch >= 0L && currentEpoch != expectedEpoch) {
            return false;
        }
        String finalItemsJson = applyPendingOverrides(
            sp.getString(KEY_PENDING_TOGGLES_JSON, "[]"),
            itemsJson != null ? itemsJson : "[]",
            true
        );

        sp.edit()
            .putString(KEY_LISTS_JSON, listsJson != null ? listsJson : "[]")
            .putString(KEY_ITEMS_JSON, finalItemsJson)
            .putLong(KEY_LAST_SYNCED_AT, System.currentTimeMillis())
            .putLong(KEY_SYNC_EPOCH, currentEpoch + 1L)
            .apply();
        return true;
    }

    private static class PendingOverride {
        final boolean completed;
        final long updatedAt;
        final boolean syncedToCloud;

        PendingOverride(boolean completed, long updatedAt, boolean syncedToCloud) {
            this.completed = completed;
            this.updatedAt = updatedAt;
            this.syncedToCloud = syncedToCloud;
        }
    }

    private static String applyPendingOverrides(
        String rawPending,
        String baseItemsJson,
        boolean onlyUnsynced
    ) {
        try {
            JSONArray pendingArr = new JSONArray(rawPending);
            if (pendingArr.length() == 0) {
                return baseItemsJson;
            }
            Map<String, PendingOverride> overrideMap = new HashMap<>();
            for (int i = 0; i < pendingArr.length(); i++) {
                JSONObject tObj = pendingArr.optJSONObject(i);
                if (tObj == null) continue;
                boolean syncedToCloud = tObj.optBoolean("syncedToCloud", false);
                if (onlyUnsynced && syncedToCloud) {
                    continue;
                }
                String id = tObj.optString("id", "");
                if (!id.isEmpty() && tObj.has("completed")) {
                    overrideMap.put(
                        id,
                        new PendingOverride(
                            tObj.optBoolean("completed", false),
                            tObj.optLong("updatedAt", 0L),
                            syncedToCloud
                        )
                    );
                }
            }
            if (overrideMap.isEmpty()) {
                return baseItemsJson;
            }
            JSONArray incoming = new JSONArray(baseItemsJson);
            for (int i = 0; i < incoming.length(); i++) {
                JSONObject itemObj = incoming.optJSONObject(i);
                if (itemObj == null) continue;
                String itemId = itemObj.optString("id", "");
                PendingOverride pending = overrideMap.get(itemId);
                if (pending != null) {
                    long itemUpdatedAt = itemObj.optLong("updatedAt", 0L);
                    boolean shouldOverride = !pending.syncedToCloud
                        ? (itemUpdatedAt == 0L || pending.updatedAt >= itemUpdatedAt)
                        : (pending.updatedAt > itemUpdatedAt);
                    if (shouldOverride) {
                        itemObj.put("completed", pending.completed);
                        if (pending.updatedAt > 0L) {
                            itemObj.put("updatedAt", pending.updatedAt);
                        }
                    }
                }
            }
            return incoming.toString();
        } catch (Exception ignored) {
            return baseItemsJson;
        }
    }

    public static Map<String, CategoryStyle> getCategoryStylesMap(Context context) {
        Map<String, CategoryStyle> map = new HashMap<>();
        String raw = prefs(context).getString(KEY_CATEGORIES_JSON, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                String key = obj.optString("key", "");
                if (key.isEmpty()) continue;
                String label = obj.optString("label", "");
                String color = obj.optString("color", "#F59E0B");
                int order = obj.optInt("order", i);
                map.put(key, new CategoryStyle(label, color, order));
            }
        } catch (Exception ignored) {
        }
        return map;
    }

    public static List<WidgetListEntry> getLists(Context context) {
        List<WidgetListEntry> result = new ArrayList<>();
        String raw = prefs(context).getString(KEY_LISTS_JSON, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                String id = obj.optString("id", "");
                String title = obj.optString("title", "");
                if (!id.isEmpty() && !title.isEmpty()) {
                    result.add(new WidgetListEntry(id, title));
                }
            }
        } catch (Exception ignored) {
        }
        return result;
    }

    private static String resolveEffectiveListId(Context context) {
        WidgetSettings settings = getSettings(context);
        if (!"ACTIVE".equals(settings.pinnedListId)) {
            return settings.pinnedListId;
        }
        String active = prefs(context).getString(KEY_ACTIVE_LIST_ID, "ALL");
        return (active != null && !active.isEmpty()) ? active : "ALL";
    }

    public static String getDisplayTitle(Context context) {
        String effectiveId = resolveEffectiveListId(context);
        if ("ALL".equals(effectiveId)) {
            return "Загальний список";
        }
        for (WidgetListEntry entry : getLists(context)) {
            if (effectiveId.equals(entry.id)) {
                return entry.title;
            }
        }
        return "Основний";
    }

    public static String getFormattedUpdatedLabel(Context context) {
        SharedPreferences sp = prefs(context);
        if (sp.getBoolean(KEY_SYNCING_NOW, false)) {
            return "Оновлення...";
        }
        long ts = sp.getLong(KEY_LAST_SYNCED_AT, 0L);
        String timeStr = ts > 0L
            ? new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date(ts))
            : "";
        if (!getUnsyncedPendingToggles(context).isEmpty()) {
            return timeStr.isEmpty() ? "Очікує мережі" : ("Не синхр. • " + timeStr);
        }
        return timeStr.isEmpty() ? "Сьогодні" : ("Оновлено " + timeStr);
    }

    public static List<WidgetItemEntry> getDisplayItems(Context context) {
        WidgetSettings settings = getSettings(context);
        List<WidgetItemEntry> activeItems = new ArrayList<>();
        List<WidgetItemEntry> completedItems = new ArrayList<>();
        String effectiveListId = resolveEffectiveListId(context);
        Map<String, CategoryStyle> catMap = getCategoryStylesMap(context);
        String raw = prefs(context).getString(KEY_ITEMS_JSON, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                String id = obj.optString("id", "");
                String listId = obj.optString("listId", "");
                String name = obj.optString("name", "");
                String quantity = obj.optString("quantity", "");
                String categoryKey = obj.optString("categoryKey", "");
                String categoryLabel = obj.optString("categoryLabel", "");
                String colorHex = obj.optString("categoryColor", "#F59E0B");
                boolean completed = obj.optBoolean("completed", false);
                int categoryOrder = obj.optInt("categoryOrder", Integer.MAX_VALUE);
                long updatedAt = obj.optLong("updatedAt", 0L);
                if (id.isEmpty() || name.isEmpty()) continue;
                if (!"ALL".equals(effectiveListId) && !effectiveListId.equals(listId)) {
                    continue;
                }
                if (completed && !settings.showCompleted) {
                    continue;
                }
                if (categoryKey.isEmpty()) {
                    categoryKey = "cat_ord_" + categoryOrder;
                }
                if (categoryLabel.isEmpty()) {
                    CategoryStyle style = catMap.get(categoryKey);
                    if (style != null && style.label != null && !style.label.isEmpty()) {
                        categoryLabel = style.label;
                    } else {
                        categoryLabel = getDefaultCategoryLabel(categoryKey);
                    }
                }
                int dotColor;
                try {
                    dotColor = Color.parseColor(colorHex);
                } catch (Exception e) {
                    dotColor = Color.parseColor("#F59E0B");
                }
                WidgetItemEntry entry = new WidgetItemEntry(
                    id,
                    listId,
                    name,
                    quantity,
                    categoryKey,
                    categoryLabel,
                    dotColor,
                    completed,
                    categoryOrder,
                    updatedAt
                );
                if (completed) {
                    completedItems.add(entry);
                } else {
                    activeItems.add(entry);
                }
            }
        } catch (Exception ignored) {
        }
        Comparator<WidgetItemEntry> byCategoryOrder =
            (a, b) -> Integer.compare(a.categoryOrder, b.categoryOrder);
        Comparator<WidgetItemEntry> byCompletedDesc = (a, b) -> {
            int tsCmp = Long.compare(b.updatedAt, a.updatedAt);
            if (tsCmp != 0) return tsCmp;
            return Integer.compare(a.categoryOrder, b.categoryOrder);
        };
        Collections.sort(activeItems, byCategoryOrder);
        Collections.sort(completedItems, byCompletedDesc);
        activeItems.addAll(completedItems);
        return activeItems;
    }

    public static String getDefaultCategoryLabel(String categoryKey) {
        if ("food".equals(categoryKey)) return "Продукти";
        if ("chemistry".equals(categoryKey)) return "Хімія";
        if ("clothes".equals(categoryKey)) return "Одяг";
        if ("home".equals(categoryKey)) return "Дім";
        if ("pharmacy".equals(categoryKey)) return "Аптека";
        if ("kids".equals(categoryKey)) return "Діти";
        if ("pets".equals(categoryKey)) return "Тварини";
        return "Інше";
    }

    public static ProgressStats getProgressStats(Context context) {
        int completedCount = 0;
        int totalCount = 0;
        String effectiveListId = resolveEffectiveListId(context);
        String raw = prefs(context).getString(KEY_ITEMS_JSON, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                String id = obj.optString("id", "");
                String listId = obj.optString("listId", "");
                boolean completed = obj.optBoolean("completed", false);
                if (id.isEmpty()) continue;
                if ("ALL".equals(effectiveListId) || effectiveListId.equals(listId)) {
                    totalCount++;
                    if (completed) {
                        completedCount++;
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return new ProgressStats(completedCount, totalCount);
    }

    public static int getActiveCount(Context context) {
        return getProgressStats(context).activeCount;
    }

    public static synchronized void toggleItemCompletedFromWidget(Context context, String itemId) {
        if (itemId == null || itemId.isEmpty()) return;
        SharedPreferences sp = prefs(context);
        String rawItems = sp.getString(KEY_ITEMS_JSON, "[]");
        JSONArray nextItems = new JSONArray();
        boolean nextCompletedState = true;
        String matchedListId = "";
        boolean matchedInSub = true;
        boolean found = false;
        long now = System.currentTimeMillis();

        try {
            JSONArray current = new JSONArray(rawItems);
            for (int i = 0; i < current.length(); i++) {
                JSONObject obj = current.optJSONObject(i);
                if (obj == null) continue;
                if (itemId.equals(obj.optString("id", ""))) {
                    nextCompletedState = !obj.optBoolean("completed", false);
                    matchedListId = obj.optString("listId", "");
                    matchedInSub = obj.optBoolean("inSub", true);
                    obj.put("completed", nextCompletedState);
                    obj.put("updatedAt", now);
                    found = true;
                }
                nextItems.put(obj);
            }
        } catch (Exception ignored) {
        }

        if (!found) {
            return;
        }

        String rawToggles = sp.getString(KEY_PENDING_TOGGLES_JSON, "[]");
        JSONArray nextToggles = new JSONArray();
        try {
            JSONArray existingToggles = new JSONArray(rawToggles);
            for (int i = 0; i < existingToggles.length(); i++) {
                JSONObject tObj = existingToggles.optJSONObject(i);
                if (tObj == null) continue;
                if (!itemId.equals(tObj.optString("id", ""))) {
                    nextToggles.put(tObj);
                }
            }
        } catch (Exception ignored) {
        }

        try {
            JSONObject toggleObj = new JSONObject();
            toggleObj.put("id", itemId);
            toggleObj.put("listId", matchedListId);
            toggleObj.put("inSub", matchedInSub);
            toggleObj.put("completed", nextCompletedState);
            toggleObj.put("updatedAt", now);
            toggleObj.put("syncedToCloud", false);
            nextToggles.put(toggleObj);
        } catch (Exception ignored) {
        }

        long nextEpoch = sp.getLong(KEY_SYNC_EPOCH, 0L) + 1L;
        sp.edit()
            .putString(KEY_ITEMS_JSON, nextItems.toString())
            .putString(KEY_PENDING_TOGGLES_JSON, nextToggles.toString())
            .putLong(KEY_LAST_SYNCED_AT, now)
            .putLong(KEY_SYNC_EPOCH, nextEpoch)
            .apply();
    }

    public static synchronized List<PendingToggle> getUnsyncedPendingToggles(Context context) {
        List<PendingToggle> result = new ArrayList<>();
        String raw = prefs(context).getString(KEY_PENDING_TOGGLES_JSON, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                if (obj.optBoolean("syncedToCloud", false)) continue;
                String id = obj.optString("id", "");
                String listId = obj.optString("listId", "");
                boolean inSub = obj.optBoolean("inSub", true);
                boolean completed = obj.optBoolean("completed", false);
                long updatedAt = obj.optLong("updatedAt", 0L);
                if (!id.isEmpty()) {
                    result.add(new PendingToggle(id, listId, inSub, completed, updatedAt, false));
                }
            }
        } catch (Exception ignored) {
        }
        return result;
    }

    public static synchronized void markToggleSyncedToCloud(
        Context context,
        String itemId,
        long syncedUpdatedAt
    ) {
        if (itemId == null || itemId.isEmpty()) return;
        SharedPreferences sp = prefs(context);
        String raw = sp.getString(KEY_PENDING_TOGGLES_JSON, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            boolean changed = false;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                if (
                    itemId.equals(obj.optString("id", "")) &&
                    obj.optLong("updatedAt", 0L) <= syncedUpdatedAt
                ) {
                    obj.put("syncedToCloud", true);
                    changed = true;
                }
            }
            if (changed) {
                sp.edit().putString(KEY_PENDING_TOGGLES_JSON, arr.toString()).apply();
            }
        } catch (Exception ignored) {
        }
    }

    public static synchronized JSONArray peekPendingToggles(Context context) {
        String raw = prefs(context).getString(KEY_PENDING_TOGGLES_JSON, "[]");
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public static synchronized void ackPendingToggles(Context context, JSONArray acks) {
        if (acks == null || acks.length() == 0) return;
        SharedPreferences sp = prefs(context);
        String raw = sp.getString(KEY_PENDING_TOGGLES_JSON, "[]");
        try {
            Map<String, Long> ackMap = new HashMap<>();
            for (int i = 0; i < acks.length(); i++) {
                JSONObject ack = acks.optJSONObject(i);
                if (ack == null) continue;
                String id = ack.optString("id", "");
                long updatedAt = ack.optLong("updatedAt", 0L);
                if (!id.isEmpty()) {
                    Long prev = ackMap.get(id);
                    if (prev == null || updatedAt > prev) {
                        ackMap.put(id, updatedAt);
                    }
                }
            }
            if (ackMap.isEmpty()) return;

            JSONArray arr = new JSONArray(raw);
            JSONArray remaining = new JSONArray();
            boolean changed = false;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                String id = obj.optString("id", "");
                long itemUpdatedAt = obj.optLong("updatedAt", 0L);
                Long ackTs = ackMap.get(id);
                if (ackTs != null && (ackTs == 0L || itemUpdatedAt <= ackTs)) {
                    changed = true;
                } else {
                    remaining.put(obj);
                }
            }
            if (changed) {
                sp.edit().putString(KEY_PENDING_TOGGLES_JSON, remaining.toString()).apply();
            }
        } catch (Exception ignored) {
        }
    }

    public static synchronized JSONArray consumePendingToggles(Context context) {
        SharedPreferences sp = prefs(context);
        String raw = sp.getString(KEY_PENDING_TOGGLES_JSON, "[]");
        sp.edit().putString(KEY_PENDING_TOGGLES_JSON, "[]").apply();
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] bytes = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                sb.append(Character.forDigit((b >> 4) & 0xF, 16));
                sb.append(Character.forDigit(b & 0xF, 16));
            }
            return sb.toString();
        } catch (Exception e) {
            return String.valueOf(input.hashCode());
        }
    }

    public static String computeDisplayListFingerprint(Context context) {
        WidgetSettings settings = getSettings(context);
        List<WidgetItemEntry> displayItems = getDisplayItems(context);
        StringBuilder sb = new StringBuilder();
        sb.append(settings.theme).append('|')
          .append(settings.fontSizeSp).append('|')
          .append(settings.showCompleted).append('|')
          .append(resolveEffectiveListId(context)).append('#');
        for (WidgetItemEntry it : displayItems) {
            sb.append(it.id).append(':')
              .append(it.name).append(':')
              .append(it.quantity).append(':')
              .append(it.completed ? '1' : '0').append(':')
              .append(it.categoryKey).append(':')
              .append(it.categoryLabel).append(':')
              .append(it.dotColor).append(':')
              .append(it.categoryOrder).append(';');
        }
        return sha256Hex(sb.toString());
    }

    public static String computeDropdownFingerprint(Context context) {
        WidgetSettings settings = getSettings(context);
        List<WidgetListEntry> lists = getLists(context);
        StringBuilder sb = new StringBuilder();
        sb.append(settings.theme).append('|')
          .append(settings.fontSizeSp).append('|')
          .append(settings.pinnedListId).append('#');
        for (WidgetListEntry l : lists) {
            sb.append(l.id).append(':').append(l.title).append(';');
        }
        return sha256Hex(sb.toString());
    }

    public static String computeThemeFingerprint(Context context) {
        WidgetSettings settings = getSettings(context);
        return settings.theme + "|" + settings.opacity + "|" + settings.fontSizeSp;
    }

    public static String computeStatsFingerprint(Context context) {
        WidgetSettings settings = getSettings(context);
        ProgressStats stats = getProgressStats(context);
        String title = getDisplayTitle(context);
        boolean dropdownOpen = isDropdownOpen(context);
        return sha256Hex(
            settings.theme + "|" +
            title + "|" +
            dropdownOpen + "|" +
            stats.completedCount + "|" +
            stats.totalCount + "|" +
            stats.percent
        );
    }

    public static synchronized void saveCurrentWidgetFingerprints(Context context) {
        String listFp = computeDisplayListFingerprint(context);
        String dropFp = computeDropdownFingerprint(context);
        String themeFp = computeThemeFingerprint(context);
        String statsFp = computeStatsFingerprint(context);
        prefs(context)
            .edit()
            .putString(KEY_LAST_LIST_FP, listFp)
            .putString(KEY_LAST_DROPDOWN_FP, dropFp)
            .putString(KEY_LAST_THEME_FP, themeFp)
            .putString(KEY_LAST_STATS_FP, statsFp)
            .apply();
    }

    public static synchronized boolean consumeDisplayListChanged(Context context) {
        SharedPreferences sp = prefs(context);
        String nextFp = computeDisplayListFingerprint(context);
        String prevFp = sp.getString(KEY_LAST_LIST_FP, "");
        if (nextFp.equals(prevFp)) {
            return false;
        }
        sp.edit().putString(KEY_LAST_LIST_FP, nextFp).apply();
        return true;
    }

    public static synchronized boolean consumeDropdownChanged(Context context) {
        SharedPreferences sp = prefs(context);
        String nextFp = computeDropdownFingerprint(context);
        String prevFp = sp.getString(KEY_LAST_DROPDOWN_FP, "");
        if (nextFp.equals(prevFp)) {
            return false;
        }
        sp.edit().putString(KEY_LAST_DROPDOWN_FP, nextFp).apply();
        return true;
    }

    public static synchronized boolean consumeThemeChanged(Context context) {
        SharedPreferences sp = prefs(context);
        String nextFp = computeThemeFingerprint(context);
        String prevFp = sp.getString(KEY_LAST_THEME_FP, "");
        if (nextFp.equals(prevFp)) {
            return false;
        }
        sp.edit().putString(KEY_LAST_THEME_FP, nextFp).apply();
        return true;
    }

    public static synchronized boolean consumeStatsChanged(Context context) {
        SharedPreferences sp = prefs(context);
        String nextFp = computeStatsFingerprint(context);
        String prevFp = sp.getString(KEY_LAST_STATS_FP, "");
        if (nextFp.equals(prevFp)) {
            return false;
        }
        sp.edit().putString(KEY_LAST_STATS_FP, nextFp).apply();
        return true;
    }

    public static void fullBindAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName provider = new ComponentName(context, ShoppingWidgetProvider.class);
        int[] appWidgetIds = manager.getAppWidgetIds(provider);
        if (appWidgetIds == null || appWidgetIds.length == 0) return;

        for (int appWidgetId : appWidgetIds) {
            ShoppingWidgetProvider.updateAppWidget(context, manager, appWidgetId);
        }
        saveCurrentWidgetFingerprints(context);
        manager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_list_view);
        manager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_dropdown_list);
    }

    public static void refreshAllWidgets(Context context) {
        ShoppingWidgetProvider.refreshWidgetsSmoothly(context);
    }
}
