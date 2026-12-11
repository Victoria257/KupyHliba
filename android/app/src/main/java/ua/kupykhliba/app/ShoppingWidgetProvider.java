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
import android.widget.RemoteViews;
import java.util.List;

public class ShoppingWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_TOGGLE_ITEM = "ua.kupykhliba.app.WIDGET_TOGGLE_ITEM";
    public static final String EXTRA_ITEM_ID = "extra_item_id";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_list_view);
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
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && ACTION_TOGGLE_ITEM.equals(intent.getAction())) {
            String itemId = intent.getStringExtra(EXTRA_ITEM_ID);
            if (itemId != null && !itemId.isEmpty()) {
                WidgetStorage.markItemCompletedFromWidget(context, itemId);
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
        List<WidgetStorage.WidgetItemEntry> items = WidgetStorage.getDisplayItems(context);
        String title = WidgetStorage.getDisplayTitle(context);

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

        views.setTextViewText(R.id.widget_count_badge, String.valueOf(items.size()));
        views.setTextColor(R.id.widget_empty_view, emptyColor);
        views.setTextViewTextSize(
            R.id.widget_empty_view,
            TypedValue.COMPLEX_UNIT_SP,
            settings.fontSizeSp
        );

        // Open MainActivity when tapping widget header or empty area
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int immutableFlags =
            PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent openAppPending = PendingIntent.getActivity(
            context,
            appWidgetId,
            launchIntent,
            immutableFlags
        );
        views.setOnClickPendingIntent(R.id.widget_header_open, openAppPending);
        views.setOnClickPendingIntent(R.id.widget_empty_view, openAppPending);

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

        // Click template so tapping an item row marks it completed directly from the widget
        Intent toggleTemplateIntent = new Intent(context, ShoppingWidgetProvider.class);
        toggleTemplateIntent.setAction(ACTION_TOGGLE_ITEM);
        int mutableFlags =
            PendingIntent.FLAG_UPDATE_CURRENT |
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
        PendingIntent toggleTemplatePending = PendingIntent.getBroadcast(
            context,
            20000 + appWidgetId,
            toggleTemplateIntent,
            mutableFlags
        );
        views.setPendingIntentTemplate(R.id.widget_list_view, toggleTemplatePending);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
