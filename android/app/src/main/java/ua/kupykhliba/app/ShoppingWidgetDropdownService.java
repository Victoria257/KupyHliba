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

public class ShoppingWidgetDropdownService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new DropdownRemoteViewsFactory(getApplicationContext());
    }

    private static class DropdownRemoteViewsFactory implements RemoteViewsFactory {
        private final Context context;
        private final List<WidgetStorage.WidgetListEntry> options = new ArrayList<>();
        private WidgetStorage.WidgetSettings settings;

        DropdownRemoteViewsFactory(Context context) {
            this.context = context;
            this.settings = WidgetStorage.getSettings(context);
        }

        @Override
        public void onCreate() {
            onDataSetChanged();
        }

        @Override
        public void onDataSetChanged() {
            settings = WidgetStorage.getSettings(context);
            options.clear();
            options.add(new WidgetStorage.WidgetListEntry("ACTIVE", "Поточний відкритий список"));
            options.add(new WidgetStorage.WidgetListEntry("ALL", "Загальний список"));
            options.addAll(WidgetStorage.getLists(context));
        }

        @Override
        public void onDestroy() {
            options.clear();
        }

        @Override
        public int getCount() {
            return options.size();
        }

        @Override
        public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= options.size()) {
                return null;
            }
            WidgetStorage.WidgetListEntry entry = options.get(position);
            boolean isDark = "dark".equals(settings.theme);
            boolean isSelected = entry.id.equals(settings.pinnedListId);

            RemoteViews row = new RemoteViews(
                context.getPackageName(),
                R.layout.shopping_widget_dropdown_item
            );
            row.setTextViewText(R.id.widget_dropdown_label, entry.title);
            row.setTextViewTextSize(
                R.id.widget_dropdown_label,
                TypedValue.COMPLEX_UNIT_SP,
                Math.max(12f, Math.min(18f, settings.fontSizeSp - 1f))
            );

            if (isSelected) {
                row.setTextColor(
                    R.id.widget_dropdown_label,
                    isDark ? Color.parseColor("#FBBF24") : Color.parseColor("#B45309")
                );
                row.setViewVisibility(R.id.widget_dropdown_check, View.VISIBLE);
                row.setInt(
                    R.id.widget_dropdown_row,
                    "setBackgroundColor",
                    isDark ? Color.parseColor("#33F59E0B") : Color.parseColor("#24F59E0B")
                );
            } else {
                row.setTextColor(
                    R.id.widget_dropdown_label,
                    isDark ? Color.parseColor("#F5F5F4") : Color.parseColor("#1C1917")
                );
                row.setViewVisibility(R.id.widget_dropdown_check, View.INVISIBLE);
                row.setInt(R.id.widget_dropdown_row, "setBackgroundColor", Color.TRANSPARENT);
            }

            Intent fillIntent = new Intent();
            fillIntent.putExtra(ShoppingWidgetProvider.EXTRA_LIST_ID, entry.id);
            row.setOnClickFillInIntent(R.id.widget_dropdown_row, fillIntent);

            return row;
        }

        @Override
        public RemoteViews getLoadingView() {
            return new RemoteViews(
                context.getPackageName(),
                R.layout.shopping_widget_item_loading
            );
        }

        @Override
        public int getViewTypeCount() {
            return 1;
        }

        @Override
        public long getItemId(int position) {
            if (position >= 0 && position < options.size()) {
                String id = options.get(position).id;
                if (id != null) {
                    long hash = 0xcbf29ce484222325L;
                    for (int i = 0; i < id.length(); i++) {
                        hash ^= id.charAt(i);
                        hash *= 0x100000001b3L;
                    }
                    return hash;
                }
            }
            return position;
        }

        @Override
        public boolean hasStableIds() {
            return true;
        }
    }
}
