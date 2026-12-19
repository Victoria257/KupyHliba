package ua.kupykhliba.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void syncWidgetData(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }
        String activeListId = call.getString("activeListId", "ALL");
        JSArray lists = call.getArray("lists", new JSArray());
        JSArray items = call.getArray("items", new JSArray());
        JSArray categories = call.getArray("categories", new JSArray());

        JSObject authConfig = call.getObject("authConfig", null);
        if (authConfig != null) {
            String apiKey = authConfig.getString("apiKey", "");
            String projectId = authConfig.getString("projectId", "");
            String databaseId = authConfig.getString("databaseId", "");
            String refreshToken = authConfig.getString("refreshToken", "");
            String uid = authConfig.getString("uid", "");
            String idToken = authConfig.getString("idToken", "");
            long idTokenExpiresAt = 0L;
            if (authConfig.has("idTokenExpiresAt")) {
                idTokenExpiresAt = authConfig.optLong("idTokenExpiresAt", 0L);
            }
            if ((refreshToken != null && !refreshToken.isEmpty()) || (idToken != null && !idToken.isEmpty())) {
                WidgetStorage.saveAuthConfig(
                    context,
                    apiKey,
                    projectId,
                    databaseId,
                    refreshToken,
                    uid,
                    idToken,
                    idTokenExpiresAt
                );
            } else {
                WidgetStorage.clearAuthConfig(context);
            }
        } else if (call.hasOption("authConfig")) {
            WidgetStorage.clearAuthConfig(context);
        }

        boolean authOnly = Boolean.TRUE.equals(call.getBoolean("authOnly", false));
        if (!authOnly) {
            WidgetStorage.saveData(
                context,
                activeListId,
                lists != null ? lists.toString() : "[]",
                items != null ? items.toString() : "[]",
                categories != null ? categories.toString() : "[]"
            );
            WidgetStorage.refreshAllWidgets(context);
        }
        call.resolve();
    }

    @PluginMethod
    public void updateWidgetSettings(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }
        WidgetStorage.WidgetSettings existing = WidgetStorage.getSettings(context);
        int opacity = call.getInt("opacity", existing.opacity);
        int fontSizeSp = call.getInt("fontSizeSp", existing.fontSizeSp);
        String theme = call.getString("theme", existing.theme);
        String pinnedListId = call.getString("pinnedListId", existing.pinnedListId);
        Boolean showCompletedVal = call.getBoolean("showCompleted", existing.showCompleted);
        boolean showCompleted = showCompletedVal != null ? showCompletedVal : existing.showCompleted;

        WidgetStorage.saveSettings(
            context,
            opacity,
            fontSizeSp,
            theme,
            pinnedListId,
            showCompleted
        );
        WidgetStorage.refreshAllWidgets(context);
        call.resolve();
    }

    @PluginMethod
    public void getWidgetSettings(PluginCall call) {
        Context context = getContext();
        WidgetStorage.WidgetSettings current = context != null
            ? WidgetStorage.getSettings(context)
            : new WidgetStorage.WidgetSettings(92, 15, "light", "ACTIVE", true);

        JSObject ret = new JSObject();
        ret.put("opacity", current.opacity);
        ret.put("fontSizeSp", current.fontSizeSp);
        ret.put("theme", current.theme);
        ret.put("pinnedListId", current.pinnedListId);
        ret.put("showCompleted", current.showCompleted);
        call.resolve(ret);
    }

    @PluginMethod
    public void consumePendingToggles(PluginCall call) {
        Context context = getContext();
        JSONArray toggles = context != null
            ? WidgetStorage.peekPendingToggles(context)
            : new JSONArray();
        boolean openAddProduct = context != null && WidgetStorage.consumePendingOpenAdd(context);
        boolean openWidgetSettings =
            context != null && WidgetStorage.consumePendingOpenWidgetSettings(context);

        JSObject ret = new JSObject();
        ret.put("toggles", toggles);
        ret.put("openAddProduct", openAddProduct);
        ret.put("openWidgetSettings", openWidgetSettings);
        call.resolve(ret);
    }

    @PluginMethod
    public void ackPendingToggles(PluginCall call) {
        Context context = getContext();
        if (context != null) {
            JSArray acks = call.getArray("acks", new JSArray());
            WidgetStorage.ackPendingToggles(context, acks);
        }
        call.resolve();
    }

    @PluginMethod
    public void shareText(PluginCall call) {
        String title = call.getString("title", "Поділитись списком");
        String text = call.getString("text", "");
        if (text == null || text.isEmpty()) {
            call.reject("Text is empty");
            return;
        }
        Intent sendIntent = new Intent(Intent.ACTION_SEND);
        sendIntent.setType("text/plain");
        if (title != null && !title.isEmpty()) {
            sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
        }
        sendIntent.putExtra(Intent.EXTRA_TEXT, text);

        Intent chooser = Intent.createChooser(sendIntent, title != null && !title.isEmpty() ? title : "Поділитись списком");
        Activity activity = getActivity();
        Context context = getContext();
        if (activity != null) {
            activity.startActivity(chooser);
            call.resolve();
        } else if (context != null) {
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(chooser);
            call.resolve();
        } else {
            call.reject("Context unavailable");
        }
    }
}
