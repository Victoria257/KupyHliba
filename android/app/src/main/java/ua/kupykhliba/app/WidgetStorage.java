package ua.kupykhliba.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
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
    private static final String KEY_ACTIVE_LIST_ID = "activeListId";
    private static final String KEY_LISTS_JSON = "listsJson";
    private static final String KEY_ITEMS_JSON = "itemsJson";
    private static final String KEY_PENDING_TOGGLES_JSON = "pendingTogglesJson";

    private WidgetStorage() {}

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
        public final int dotColor;
        public final boolean completed;
        public final int categoryOrder;

        public WidgetItemEntry(
            String id,
            String listId,
            String name,
            String quantity,
            int dotColor,
            boolean completed,
            int categoryOrder
        ) {
            this.id = id;
            this.listId = listId;
            this.name = name;
            this.quantity = quantity;
            this.dotColor = dotColor;
            this.completed = completed;
            this.categoryOrder = categoryOrder;
        }
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static WidgetSettings getSettings(Context context) {
        SharedPreferences sp = prefs(context);
        int opacity = sp.getInt(KEY_OPACITY, 85);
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

    public static void saveData(
        Context context,
        String activeListId,
        String listsJson,
        String itemsJson
    ) {
        prefs(context)
            .edit()
            .putString(KEY_ACTIVE_LIST_ID, activeListId != null ? activeListId : "ALL")
            .putString(KEY_LISTS_JSON, listsJson != null ? listsJson : "[]")
            .putString(KEY_ITEMS_JSON, itemsJson != null ? itemsJson : "[]")
            .apply();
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
        return "КупиХліба";
    }

    public static List<WidgetItemEntry> getDisplayItems(Context context) {
        WidgetSettings settings = getSettings(context);
        List<WidgetItemEntry> activeItems = new ArrayList<>();
        List<WidgetItemEntry> completedItems = new ArrayList<>();
        String effectiveListId = resolveEffectiveListId(context);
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
                String colorHex = obj.optString("categoryColor", "#F59E0B");
                boolean completed = obj.optBoolean("completed", false);
                int categoryOrder = obj.optInt("categoryOrder", Integer.MAX_VALUE);
                if (id.isEmpty() || name.isEmpty()) continue;
                if (!"ALL".equals(effectiveListId) && !effectiveListId.equals(listId)) {
                    continue;
                }
                if (completed && !settings.showCompleted) {
                    continue;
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
                    dotColor,
                    completed,
                    categoryOrder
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
        Collections.sort(activeItems, byCategoryOrder);
        Collections.sort(completedItems, byCategoryOrder);
        activeItems.addAll(completedItems);
        return activeItems;
    }

    public static int getActiveCount(Context context) {
        int count = 0;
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
                if (id.isEmpty() || completed) continue;
                if ("ALL".equals(effectiveListId) || effectiveListId.equals(listId)) {
                    count++;
                }
            }
        } catch (Exception ignored) {
        }
        return count;
    }

    public static void toggleItemCompletedFromWidget(Context context, String itemId) {
        if (itemId == null || itemId.isEmpty()) return;
        SharedPreferences sp = prefs(context);
        String rawItems = sp.getString(KEY_ITEMS_JSON, "[]");
        JSONArray nextItems = new JSONArray();
        boolean nextCompletedState = true;
        boolean found = false;

        try {
            JSONArray current = new JSONArray(rawItems);
            for (int i = 0; i < current.length(); i++) {
                JSONObject obj = current.optJSONObject(i);
                if (obj == null) continue;
                if (itemId.equals(obj.optString("id", ""))) {
                    nextCompletedState = !obj.optBoolean("completed", false);
                    obj.put("completed", nextCompletedState);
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
            toggleObj.put("completed", nextCompletedState);
            toggleObj.put("updatedAt", System.currentTimeMillis());
            nextToggles.put(toggleObj);
        } catch (Exception ignored) {
        }

        sp.edit()
            .putString(KEY_ITEMS_JSON, nextItems.toString())
            .putString(KEY_PENDING_TOGGLES_JSON, nextToggles.toString())
            .apply();
    }

    public static JSONArray consumePendingToggles(Context context) {
        SharedPreferences sp = prefs(context);
        String raw = sp.getString(KEY_PENDING_TOGGLES_JSON, "[]");
        sp.edit().putString(KEY_PENDING_TOGGLES_JSON, "[]").apply();
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public static void refreshAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName provider = new ComponentName(context, ShoppingWidgetProvider.class);
        int[] appWidgetIds = manager.getAppWidgetIds(provider);
        if (appWidgetIds == null || appWidgetIds.length == 0) return;

        for (int appWidgetId : appWidgetIds) {
            ShoppingWidgetProvider.updateAppWidget(context, manager, appWidgetId);
        }
        manager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_list_view);
        manager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_dropdown_list);
    }
}
