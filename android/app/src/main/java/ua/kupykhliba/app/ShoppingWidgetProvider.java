package ua.kupykhliba.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class ShoppingWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_TOGGLE_ITEM = "ua.kupykhliba.app.WIDGET_TOGGLE_ITEM";
    public static final String ACTION_TOGGLE_DROPDOWN = "ua.kupykhliba.app.WIDGET_TOGGLE_DROPDOWN";
    public static final String ACTION_SELECT_LIST = "ua.kupykhliba.app.WIDGET_SELECT_LIST";
    public static final String ACTION_REFRESH = "ua.kupykhliba.app.WIDGET_REFRESH";
    public static final String EXTRA_ITEM_ID = "extra_item_id";
    public static final String EXTRA_LIST_ID = "extra_list_id";

    private static final ExecutorService SYNC_EXECUTOR = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        WidgetStorage.saveCurrentWidgetFingerprints(context);
        appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_list_view);
        appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_dropdown_list);

        final Context appCtx = context.getApplicationContext();
        final PendingResult pendingResult = goAsync();
        SYNC_EXECUTOR.execute(() -> {
            try {
                WidgetFirebaseSync.syncAllBlocking(appCtx, true);
                refreshWidgetsSmoothly(appCtx);
            } finally {
                pendingResult.finish();
            }
        });
    }

    @Override
    public void onAppWidgetOptionsChanged(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId,
        Bundle newOptions
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateAppWidget(context, appWidgetManager, appWidgetId);
        WidgetStorage.saveCurrentWidgetFingerprints(context);
        appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetId, R.id.widget_list_view);
        appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetId, R.id.widget_dropdown_list);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();

        if (ACTION_TOGGLE_ITEM.equals(action)) {
            String itemId = intent.getStringExtra(EXTRA_ITEM_ID);
            if (itemId != null && !itemId.isEmpty()) {
                WidgetStorage.toggleItemCompletedFromWidget(context, itemId);
                WidgetStorage.refreshAllWidgets(context);

                final Context appCtx = context.getApplicationContext();
                final PendingResult pendingResult = goAsync();
                SYNC_EXECUTOR.execute(() -> {
                    try {
                        WidgetFirebaseSync.syncAllBlocking(appCtx, true);
                        WidgetStorage.refreshAllWidgets(appCtx);
                    } finally {
                        pendingResult.finish();
                    }
                });
            }
        } else if (ACTION_REFRESH.equals(action)) {
            WidgetStorage.setSyncing(context, true);
            updateSyncLabelOnly(context);

            final Context appCtx = context.getApplicationContext();
            final PendingResult pendingResult = goAsync();
            final long startedAtMs = System.currentTimeMillis();
            SYNC_EXECUTOR.execute(() -> {
                try {
                    WidgetFirebaseSync.syncAllBlocking(appCtx, true);
                } finally {
                    long elapsedMs = System.currentTimeMillis() - startedAtMs;
                    if (elapsedMs < 550L) {
                        try {
                            Thread.sleep(550L - elapsedMs);
                        } catch (InterruptedException ignored) {
                            Thread.currentThread().interrupt();
                        }
                    }
                    WidgetStorage.setSyncing(appCtx, false);
                    refreshWidgetsSmoothly(appCtx);
                    pendingResult.finish();
                }
            });
        } else if (ACTION_TOGGLE_DROPDOWN.equals(action)) {
            boolean nextOpen = !WidgetStorage.isDropdownOpen(context);
            WidgetStorage.setDropdownOpen(context, nextOpen);
            refreshWidgetsSmoothly(context);
        } else if (ACTION_SELECT_LIST.equals(action)) {
            String listId = intent.getStringExtra(EXTRA_LIST_ID);
            if (listId != null && !listId.isEmpty()) {
                WidgetStorage.setPinnedListId(context, listId);
                refreshWidgetsSmoothly(context);

                final Context appCtx = context.getApplicationContext();
                final PendingResult pendingResult = goAsync();
                SYNC_EXECUTOR.execute(() -> {
                    try {
                        WidgetFirebaseSync.syncAllBlocking(appCtx, true);
                        refreshWidgetsSmoothly(appCtx);
                    } finally {
                        pendingResult.finish();
                    }
                });
            }
        }
    }

    public static void updateSyncLabelOnly(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName provider = new ComponentName(context, ShoppingWidgetProvider.class);
        int[] appWidgetIds = manager.getAppWidgetIds(provider);
        if (appWidgetIds == null || appWidgetIds.length == 0) return;

        WidgetStorage.WidgetSettings settings = WidgetStorage.getSettings(context);
        boolean isDark = "dark".equals(settings.theme);
        int secondaryText = isDark ? Color.parseColor("#A8A29E") : Color.parseColor("#78716C");
        boolean syncing = WidgetStorage.isSyncing(context);
        int refreshBg = isDark
            ? R.drawable.widget_action_btn_dark
            : R.drawable.widget_action_btn_light;

        RemoteViews partial = new RemoteViews(context.getPackageName(), R.layout.shopping_widget);
        partial.setTextViewText(
            R.id.widget_updated_at,
            WidgetStorage.getFormattedUpdatedLabel(context)
        );
        partial.setTextColor(R.id.widget_updated_at, secondaryText);
        partial.setInt(R.id.widget_refresh_spinner_wrap, "setBackgroundResource", refreshBg);
        partial.setViewVisibility(
            R.id.widget_refresh_btn,
            syncing ? View.GONE : View.VISIBLE
        );
        partial.setViewVisibility(
            R.id.widget_refresh_spinner_wrap,
            syncing ? View.VISIBLE : View.GONE
        );
        manager.partiallyUpdateAppWidget(appWidgetIds, partial);
    }

    public static void refreshWidgetsSmoothly(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName provider = new ComponentName(context, ShoppingWidgetProvider.class);
        int[] appWidgetIds = manager.getAppWidgetIds(provider);
        if (appWidgetIds == null || appWidgetIds.length == 0) return;

        boolean themeChanged = WidgetStorage.consumeThemeChanged(context);
        boolean statsChanged = WidgetStorage.consumeStatsChanged(context);
        boolean listChanged = WidgetStorage.consumeDisplayListChanged(context);
        boolean dropdownChanged = WidgetStorage.consumeDropdownChanged(context);

        WidgetStorage.WidgetSettings settings = WidgetStorage.getSettings(context);
        boolean isDark = "dark".equals(settings.theme);
        int secondaryText = isDark ? Color.parseColor("#A8A29E") : Color.parseColor("#78716C");
        boolean syncing = WidgetStorage.isSyncing(context);

        RemoteViews partial = new RemoteViews(context.getPackageName(), R.layout.shopping_widget);
        partial.setTextViewText(
            R.id.widget_updated_at,
            WidgetStorage.getFormattedUpdatedLabel(context)
        );
        partial.setTextColor(R.id.widget_updated_at, secondaryText);
        partial.setViewVisibility(
            R.id.widget_refresh_btn,
            syncing ? View.GONE : View.VISIBLE
        );
        partial.setViewVisibility(
            R.id.widget_refresh_spinner_wrap,
            syncing ? View.VISIBLE : View.GONE
        );

        if (themeChanged) {
            applyThemeChrome(context, partial);
        }
        if (statsChanged || themeChanged) {
            applyStatsAndHeader(context, partial);
        }

        manager.partiallyUpdateAppWidget(appWidgetIds, partial);

        if (listChanged) {
            manager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_list_view);
        }
        if (dropdownChanged) {
            manager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_dropdown_list);
        }
    }

    @SuppressWarnings("deprecation")
    private static void applyThemeChrome(Context context, RemoteViews views) {
        WidgetStorage.WidgetSettings settings = WidgetStorage.getSettings(context);

        boolean isDark = "dark".equals(settings.theme);
        int bgRes = isDark ? R.drawable.widget_bg_dark : R.drawable.widget_bg_light;
        int footerBgRes = isDark
            ? R.drawable.widget_footer_bg_dark
            : R.drawable.widget_footer_bg_light;
        int alpha255 = Math.round((settings.opacity / 100f) * 255f);

        views.setImageViewResource(R.id.widget_bg_image, bgRes);
        views.setInt(R.id.widget_bg_image, "setImageAlpha", alpha255);

        views.setImageViewResource(R.id.widget_footer_bg, footerBgRes);
        views.setInt(R.id.widget_footer_bg, "setImageAlpha", alpha255);

        int borderAlpha = settings.opacity == 0 ? 70 : Math.min(255, alpha255 + 45);
        views.setInt(R.id.widget_border_image, "setImageAlpha", borderAlpha);

        int primaryText = isDark ? Color.parseColor("#F5F5F4") : Color.parseColor("#1C1917");
        int secondaryText = isDark ? Color.parseColor("#A8A29E") : Color.parseColor("#78716C");
        int footerLinkColor = isDark ? Color.parseColor("#E7E5E4") : Color.parseColor("#44403C");

        views.setTextColor(R.id.widget_brand_title, primaryText);
        views.setTextViewTextSize(
            R.id.widget_brand_title,
            TypedValue.COMPLEX_UNIT_SP,
            Math.max(14f, Math.min(20f, settings.fontSizeSp + 1f))
        );
        views.setTextColor(R.id.widget_subtitle, secondaryText);
        views.setTextColor(R.id.widget_updated_at, secondaryText);

        views.setInt(
            R.id.widget_list_selector_btn,
            "setBackgroundResource",
            isDark ? R.drawable.widget_pill_bg_dark : R.drawable.widget_pill_bg_light
        );
        views.setInt(R.id.widget_list_icon, "setColorFilter", secondaryText);
        views.setTextColor(R.id.widget_title, primaryText);

        views.setInt(
            R.id.widget_settings_btn,
            "setBackgroundResource",
            isDark ? R.drawable.widget_action_btn_dark : R.drawable.widget_action_btn_light
        );
        views.setInt(
            R.id.widget_settings_btn,
            "setColorFilter",
            isDark ? Color.parseColor("#D6D3D1") : Color.parseColor("#57534E")
        );

        views.setTextColor(
            R.id.widget_progress_pct,
            isDark ? Color.parseColor("#4ADE80") : Color.parseColor("#15803D")
        );
        views.setTextColor(R.id.widget_progress_label, primaryText);

        views.setTextColor(R.id.widget_empty_view, secondaryText);
        views.setTextViewTextSize(
            R.id.widget_empty_view,
            TypedValue.COMPLEX_UNIT_SP,
            settings.fontSizeSp
        );

        int iconTint = isDark ? Color.parseColor("#D6D3D1") : Color.parseColor("#57534E");
        views.setTextColor(R.id.widget_all_lists_label, footerLinkColor);
        views.setInt(R.id.widget_folder_icon, "setColorFilter", footerLinkColor);
        views.setInt(R.id.widget_all_lists_arrow, "setColorFilter", footerLinkColor);
        views.setInt(
            R.id.widget_refresh_btn,
            "setBackgroundResource",
            isDark ? R.drawable.widget_action_btn_dark : R.drawable.widget_action_btn_light
        );
        views.setInt(
            R.id.widget_refresh_spinner_wrap,
            "setBackgroundResource",
            isDark ? R.drawable.widget_action_btn_dark : R.drawable.widget_action_btn_light
        );
        views.setInt(R.id.widget_refresh_btn, "setColorFilter", iconTint);

        views.setImageViewResource(
            R.id.widget_dropdown_bg,
            isDark ? R.drawable.widget_dropdown_bg_dark : R.drawable.widget_dropdown_bg_light
        );
    }

    @SuppressWarnings("deprecation")
    private static void applyStatsAndHeader(Context context, RemoteViews views) {
        WidgetStorage.WidgetSettings settings = WidgetStorage.getSettings(context);
        WidgetStorage.ProgressStats stats = WidgetStorage.getProgressStats(context);
        String listTitle = WidgetStorage.getDisplayTitle(context);
        boolean dropdownOpen = WidgetStorage.isDropdownOpen(context);
        boolean isDark = "dark".equals(settings.theme);

        views.setTextViewText(R.id.widget_title, listTitle);
        views.setImageViewResource(
            R.id.widget_dropdown_arrow,
            dropdownOpen ? R.drawable.widget_ic_chevron_up : R.drawable.widget_ic_chevron_down
        );
        int chevronTint = dropdownOpen
            ? Color.parseColor("#D97706")
            : (isDark ? Color.parseColor("#D6D3D1") : Color.parseColor("#57534E"));
        views.setInt(R.id.widget_dropdown_arrow, "setColorFilter", chevronTint);

        views.setProgressBar(R.id.widget_progress_ring, 100, stats.percent, false);
        views.setTextViewText(R.id.widget_progress_pct, stats.percent + "%");
        views.setTextViewText(
            R.id.widget_progress_label,
            stats.completedCount + " з " + stats.totalCount + " куплено"
        );
        views.setViewVisibility(
            R.id.widget_progress_check,
            stats.completedCount > 0 ? View.VISIBLE : View.GONE
        );

        views.setViewVisibility(
            R.id.widget_dropdown_panel,
            dropdownOpen ? View.VISIBLE : View.GONE
        );
    }

    @SuppressWarnings("deprecation")
    public static void updateAppWidget(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.shopping_widget);
        views.setTextViewText(
            R.id.widget_updated_at,
            WidgetStorage.getFormattedUpdatedLabel(context)
        );
        boolean syncing = WidgetStorage.isSyncing(context);
        views.setViewVisibility(
            R.id.widget_refresh_btn,
            syncing ? View.GONE : View.VISIBLE
        );
        views.setViewVisibility(
            R.id.widget_refresh_spinner_wrap,
            syncing ? View.VISIBLE : View.GONE
        );
        applyThemeChrome(context, views);
        applyStatsAndHeader(context, views);

        int immutableFlags =
            PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        // Open MainActivity when tapping app icon/brand, empty view, or "Усі списки ->"
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setAction("ua.kupykhliba.app.WIDGET_OPEN_APP");
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openAppPending = PendingIntent.getActivity(
            context,
            appWidgetId,
            launchIntent,
            immutableFlags
        );
        views.setOnClickPendingIntent(R.id.widget_app_icon_open, openAppPending);
        views.setOnClickPendingIntent(R.id.widget_empty_view, openAppPending);
        views.setOnClickPendingIntent(R.id.widget_all_lists_btn, openAppPending);

        // Open MainActivity directly into Add Product modal when tapping "+ Додати товар"
        Intent addIntent = new Intent(context, MainActivity.class);
        addIntent.setAction("ua.kupykhliba.app.WIDGET_OPEN_ADD");
        addIntent.putExtra("openAddProduct", true);
        addIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openAddPending = PendingIntent.getActivity(
            context,
            30000 + appWidgetId,
            addIntent,
            immutableFlags
        );
        views.setOnClickPendingIntent(R.id.widget_add_btn, openAddPending);

        // Toggle in-widget dropdown when tapping the list selector pill
        Intent dropdownToggleIntent = new Intent(context, ShoppingWidgetProvider.class);
        dropdownToggleIntent.setAction(ACTION_TOGGLE_DROPDOWN);
        PendingIntent dropdownTogglePending = PendingIntent.getBroadcast(
            context,
            40000 + appWidgetId,
            dropdownToggleIntent,
            immutableFlags
        );
        views.setOnClickPendingIntent(R.id.widget_list_selector_btn, dropdownTogglePending);

        // Refresh two-way sync from/to Firestore when tapping the refresh button
        Intent refreshIntent = new Intent(context, ShoppingWidgetProvider.class);
        refreshIntent.setAction(ACTION_REFRESH);
        PendingIntent refreshPending = PendingIntent.getBroadcast(
            context,
            60000 + appWidgetId,
            refreshIntent,
            immutableFlags
        );
        views.setOnClickPendingIntent(R.id.widget_refresh_btn, refreshPending);

        // Open MainActivity directly into unified Widget Settings when tapping settings gear icon
        Intent configIntent = new Intent(context, MainActivity.class);
        configIntent.setAction("ua.kupykhliba.app.WIDGET_OPEN_SETTINGS");
        configIntent.putExtra("openWidgetSettings", true);
        configIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent configPending = PendingIntent.getActivity(
            context,
            10000 + appWidgetId,
            configIntent,
            immutableFlags
        );
        views.setOnClickPendingIntent(R.id.widget_settings_btn, configPending);

        // Adapter for scrollable list of shopping items
        Intent serviceIntent = new Intent(context, ShoppingWidgetService.class);
        serviceIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        serviceIntent.setData(Uri.parse(serviceIntent.toUri(Intent.URI_INTENT_SCHEME)));
        views.setRemoteAdapter(R.id.widget_list_view, serviceIntent);
        views.setEmptyView(R.id.widget_list_view, R.id.widget_empty_view);

        int mutableFlags =
            PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);

        // Click template so tapping an item row toggles completed state and pushes to Firestore
        Intent toggleTemplateIntent = new Intent(context, ShoppingWidgetProvider.class);
        toggleTemplateIntent.setAction(ACTION_TOGGLE_ITEM);
        PendingIntent toggleTemplatePending = PendingIntent.getBroadcast(
            context,
            20000 + appWidgetId,
            toggleTemplateIntent,
            mutableFlags
        );
        views.setPendingIntentTemplate(R.id.widget_list_view, toggleTemplatePending);

        // Adapter + template for in-widget list selector dropdown
        Intent dropdownServiceIntent = new Intent(context, ShoppingWidgetDropdownService.class);
        dropdownServiceIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        dropdownServiceIntent.setData(
            Uri.parse(dropdownServiceIntent.toUri(Intent.URI_INTENT_SCHEME))
        );
        views.setRemoteAdapter(R.id.widget_dropdown_list, dropdownServiceIntent);

        Intent selectListTemplateIntent = new Intent(context, ShoppingWidgetProvider.class);
        selectListTemplateIntent.setAction(ACTION_SELECT_LIST);
        PendingIntent selectListTemplatePending = PendingIntent.getBroadcast(
            context,
            50000 + appWidgetId,
            selectListTemplateIntent,
            mutableFlags
        );
        views.setPendingIntentTemplate(R.id.widget_dropdown_list, selectListTemplatePending);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
