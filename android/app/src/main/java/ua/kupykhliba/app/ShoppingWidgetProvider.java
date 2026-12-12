package ua.kupykhliba.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

public class ShoppingWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_TOGGLE_ITEM = "ua.kupykhliba.app.WIDGET_TOGGLE_ITEM";
    public static final String ACTION_TOGGLE_DROPDOWN = "ua.kupykhliba.app.WIDGET_TOGGLE_DROPDOWN";
    public static final String ACTION_SELECT_LIST = "ua.kupykhliba.app.WIDGET_SELECT_LIST";
    public static final String EXTRA_ITEM_ID = "extra_item_id";
    public static final String EXTRA_LIST_ID = "extra_list_id";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_list_view);
        appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_dropdown_list);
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
            }
        } else if (ACTION_TOGGLE_DROPDOWN.equals(action)) {
            boolean nextOpen = !WidgetStorage.isDropdownOpen(context);
            WidgetStorage.setDropdownOpen(context, nextOpen);
            WidgetStorage.refreshAllWidgets(context);
        } else if (ACTION_SELECT_LIST.equals(action)) {
            String listId = intent.getStringExtra(EXTRA_LIST_ID);
            if (listId != null && !listId.isEmpty()) {
                WidgetStorage.setPinnedListId(context, listId);
                WidgetStorage.refreshAllWidgets(context);
            }
        }
    }

    @SuppressWarnings("deprecation")
    public static void updateAppWidget(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        WidgetStorage.WidgetSettings settings = WidgetStorage.getSettings(context);
        int activeCount = WidgetStorage.getActiveCount(context);
        String title = WidgetStorage.getDisplayTitle(context);
        boolean dropdownOpen = WidgetStorage.isDropdownOpen(context);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.shopping_widget);

        boolean isDark = "dark".equals(settings.theme);
        int bgRes = isDark ? R.drawable.widget_bg_dark : R.drawable.widget_bg_light;
        int alpha255 = Math.round((settings.opacity / 100f) * 255f);

        views.setImageViewResource(R.id.widget_bg_image, bgRes);
        views.setInt(R.id.widget_bg_image, "setImageAlpha", alpha255);

        int borderAlpha = settings.opacity == 0 ? 70 : Math.min(255, alpha255 + 45);
        views.setInt(R.id.widget_border_image, "setImageAlpha", borderAlpha);

        int titleColor = isDark ? Color.parseColor("#F5F5F4") : Color.parseColor("#1C1917");
        int emptyColor = isDark ? Color.parseColor("#D6D3D1") : Color.parseColor("#78716C");

        views.setTextViewText(R.id.widget_title, title);
        views.setTextColor(R.id.widget_title, titleColor);
        views.setTextViewTextSize(
            R.id.widget_title,
            TypedValue.COMPLEX_UNIT_SP,
            Math.min(24f, settings.fontSizeSp + 1f)
        );

        views.setTextViewText(R.id.widget_count_badge, String.valueOf(activeCount));
        views.setTextColor(R.id.widget_empty_view, emptyColor);
        views.setTextViewTextSize(
            R.id.widget_empty_view,
            TypedValue.COMPLEX_UNIT_SP,
            settings.fontSizeSp
        );

        views.setImageViewResource(
            R.id.widget_dropdown_arrow,
            dropdownOpen ? R.drawable.widget_ic_chevron_up : R.drawable.widget_ic_chevron_down
        );
        int chevronTint = dropdownOpen
            ? Color.parseColor("#F59E0B")
            : (isDark ? Color.parseColor("#D6D3D1") : Color.parseColor("#57534E"));
        views.setInt(R.id.widget_dropdown_arrow, "setColorFilter", chevronTint);

        int btnBgRes = isDark
            ? R.drawable.widget_action_btn_dark
            : R.drawable.widget_action_btn_light;
        views.setInt(R.id.widget_add_btn, "setBackgroundResource", btnBgRes);
        views.setInt(R.id.widget_settings_btn, "setBackgroundResource", btnBgRes);
        views.setInt(
            R.id.widget_settings_btn,
            "setColorFilter",
            isDark ? Color.parseColor("#D6D3D1") : Color.parseColor("#57534E")
        );

        views.setViewVisibility(
            R.id.widget_dropdown_panel,
            dropdownOpen ? View.VISIBLE : View.GONE
        );
        views.setImageViewResource(
            R.id.widget_dropdown_bg,
            isDark ? R.drawable.widget_dropdown_bg_dark : R.drawable.widget_dropdown_bg_light
        );

        int immutableFlags =
            PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        // Open MainActivity when tapping app icon or empty state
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

        // Open MainActivity directly into Add Product modal when tapping "+" button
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

        // Toggle in-widget dropdown when tapping the list title/chevron selector
        Intent dropdownToggleIntent = new Intent(context, ShoppingWidgetProvider.class);
        dropdownToggleIntent.setAction(ACTION_TOGGLE_DROPDOWN);
        PendingIntent dropdownTogglePending = PendingIntent.getBroadcast(
            context,
            40000 + appWidgetId,
            dropdownToggleIntent,
            immutableFlags
        );
        views.setOnClickPendingIntent(R.id.widget_list_selector_btn, dropdownTogglePending);

        // Open Configure Activity when tapping settings gear icon
        Intent configIntent = new Intent(context, ShoppingWidgetConfigureActivity.class);
        configIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        configIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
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

        // Click template so tapping an item row toggles completed state directly from the widget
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
