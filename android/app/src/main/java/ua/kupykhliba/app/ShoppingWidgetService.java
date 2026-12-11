package ua.kupykhliba.app;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;

public class ShoppingWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new ShoppingWidgetRemoteViewsFactory(getApplicationContext());
    }

    private static class ShoppingWidgetRemoteViewsFactory implements RemoteViewsFactory {
        private final Context context;
        private List<WidgetStorage.WidgetItemEntry> items = new ArrayList<>();
        private WidgetStorage.WidgetSettings settings;

        ShoppingWidgetRemoteViewsFactory(Context context) {
            this.context = context;
            this.settings = WidgetStorage.getSettings(context);
        }

        @Override
        public void onCreate() {
            onDataSetChanged();
        }

        @Override
        public void onDataSetChanged() {
            items = WidgetStorage.getDisplayItems(context);
            settings = WidgetStorage.getSettings(context);
        }

        @Override
        public void onDestroy() {
            items.clear();
        }

        @Override
        public int getCount() {
            return items.size();
        }

        @Override
        public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= items.size()) {
                return null;
            }
            WidgetStorage.WidgetItemEntry entry = items.get(position);
            boolean isDark = "dark".equals(settings.theme);

            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.shopping_widget_item);
            row.setTextViewText(R.id.widget_item_name, entry.name);
            row.setTextColor(
                R.id.widget_item_name,
                isDark ? Color.parseColor("#F5F5F4") : Color.parseColor("#1C1917")
            );
            row.setTextViewTextSize(
                R.id.widget_item_name,
                TypedValue.COMPLEX_UNIT_SP,
                settings.fontSizeSp
            );

            if (entry.quantity != null && !entry.quantity.trim().isEmpty()) {
                row.setViewVisibility(R.id.widget_item_qty, View.VISIBLE);
                row.setTextViewText(R.id.widget_item_qty, entry.quantity);
                row.setTextColor(
                    R.id.widget_item_qty,
                    isDark ? Color.parseColor("#FBBF24") : Color.parseColor("#B45309")
                );
                row.setTextViewTextSize(
                    R.id.widget_item_qty,
                    TypedValue.COMPLEX_UNIT_SP,
                    Math.max(10f, settings.fontSizeSp - 2f)
                );
            } else {
                row.setViewVisibility(R.id.widget_item_qty, View.GONE);
            }

            row.setInt(R.id.widget_item_dot, "setColorFilter", entry.dotColor);

            Intent fillIntent = new Intent();
            fillIntent.putExtra(ShoppingWidgetProvider.EXTRA_ITEM_ID, entry.id);
            row.setOnClickFillInIntent(R.id.widget_item_row, fillIntent);

            return row;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 1;
        }

        @Override
        public long getItemId(int position) {
            if (position >= 0 && position < items.size()) {
                return items.get(position).id.hashCode();
            }
            return position;
        }

        @Override
        public boolean hasStableIds() {
            return true;
        }
    }
}
