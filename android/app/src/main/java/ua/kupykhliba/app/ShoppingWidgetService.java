package ua.kupykhliba.app;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StrikethroughSpan;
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

        private String groupKeyFor(WidgetStorage.WidgetItemEntry entry) {
            if (entry.completed) {
                return "__completed__";
            }
            return (entry.categoryKey != null && !entry.categoryKey.isEmpty())
                ? entry.categoryKey
                : ("ord_" + entry.categoryOrder);
        }

        private int selectFrameDrawable(
            boolean isDone,
            boolean isDark,
            boolean isFirstInGroup,
            boolean isLastInGroup
        ) {
            if (isDone) {
                if (isFirstInGroup && isLastInGroup) {
                    return isDark
                        ? R.drawable.widget_group_done_single_dark
                        : R.drawable.widget_group_done_single_light;
                }
                if (isFirstInGroup) {
                    return isDark
                        ? R.drawable.widget_group_done_top_dark
                        : R.drawable.widget_group_done_top_light;
                }
                if (isLastInGroup) {
                    return isDark
                        ? R.drawable.widget_group_done_bottom_dark
                        : R.drawable.widget_group_done_bottom_light;
                }
                return isDark
                    ? R.drawable.widget_group_done_middle_dark
                    : R.drawable.widget_group_done_middle_light;
            } else {
                if (isFirstInGroup && isLastInGroup) {
                    return isDark
                        ? R.drawable.widget_group_single_dark
                        : R.drawable.widget_group_single_light;
                }
                if (isFirstInGroup) {
                    return isDark
                        ? R.drawable.widget_group_top_dark
                        : R.drawable.widget_group_top_light;
                }
                if (isLastInGroup) {
                    return isDark
                        ? R.drawable.widget_group_bottom_dark
                        : R.drawable.widget_group_bottom_light;
                }
                return isDark
                    ? R.drawable.widget_group_middle_dark
                    : R.drawable.widget_group_middle_light;
            }
        }

        @Override
        public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= items.size()) {
                return null;
            }
            WidgetStorage.WidgetItemEntry entry = items.get(position);
            boolean isDark = "dark".equals(settings.theme);

            String curGroup = groupKeyFor(entry);
            String prevGroup = position > 0 ? groupKeyFor(items.get(position - 1)) : null;
            String nextGroup = position + 1 < items.size() ? groupKeyFor(items.get(position + 1)) : null;

            boolean isFirstInGroup = !curGroup.equals(prevGroup);
            boolean isLastInGroup = !curGroup.equals(nextGroup);

            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.shopping_widget_item);

            float density = context.getResources().getDisplayMetrics().density;
            int topGapPx = (position > 0 && isFirstInGroup) ? Math.round(6f * density) : 0;
            row.setViewPadding(R.id.widget_item_outer, 0, topGapPx, 0, 0);

            int frameDrawable = selectFrameDrawable(
                entry.completed,
                isDark,
                isFirstInGroup,
                isLastInGroup
            );
            row.setInt(R.id.widget_item_box, "setBackgroundResource", frameDrawable);

            if (isFirstInGroup) {
                row.setViewVisibility(R.id.widget_section_header, View.VISIBLE);
                row.setViewVisibility(R.id.widget_item_divider, View.GONE);
                if (entry.completed) {
                    row.setViewVisibility(R.id.widget_section_dot, View.GONE);
                    row.setTextViewText(R.id.widget_section_title, "Куплено");
                    row.setTextColor(
                        R.id.widget_section_title,
                        isDark ? Color.parseColor("#A8A29E") : Color.parseColor("#78716C")
                    );
                } else {
                    row.setViewVisibility(R.id.widget_section_dot, View.VISIBLE);
                    row.setInt(R.id.widget_section_dot, "setColorFilter", entry.dotColor);
                    String label = (entry.categoryLabel != null && !entry.categoryLabel.isEmpty())
                        ? entry.categoryLabel
                        : "Інше";
                    row.setTextViewText(R.id.widget_section_title, label);
                    row.setTextColor(
                        R.id.widget_section_title,
                        isDark ? Color.parseColor("#A8A29E") : Color.parseColor("#78716C")
                    );
                }
            } else {
                row.setViewVisibility(R.id.widget_section_header, View.GONE);
                row.setViewVisibility(R.id.widget_item_divider, View.VISIBLE);
                row.setInt(
                    R.id.widget_item_divider,
                    "setBackgroundColor",
                    isDark ? Color.parseColor("#1FFFFFFF") : Color.parseColor("#1A78716C")
                );
            }

            if (entry.completed) {
                row.setImageViewResource(R.id.widget_item_check, R.drawable.widget_checkbox_checked);

                SpannableString struckName = new SpannableString(entry.name);
                struckName.setSpan(
                    new StrikethroughSpan(),
                    0,
                    struckName.length(),
                    Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
                );
                row.setTextViewText(R.id.widget_item_name, struckName);
                row.setTextColor(
                    R.id.widget_item_name,
                    isDark ? Color.parseColor("#A8A29E") : Color.parseColor("#78716C")
                );
                row.setInt(
                    R.id.widget_item_dot,
                    "setColorFilter",
                    Color.parseColor("#A8A29E")
                );
            } else {
                row.setImageViewResource(R.id.widget_item_check, R.drawable.widget_checkbox);
                row.setTextViewText(R.id.widget_item_name, entry.name);
                row.setTextColor(
                    R.id.widget_item_name,
                    isDark ? Color.parseColor("#F5F5F4") : Color.parseColor("#1C1917")
                );
                row.setInt(R.id.widget_item_dot, "setColorFilter", entry.dotColor);
            }

            row.setTextViewTextSize(
                R.id.widget_item_name,
                TypedValue.COMPLEX_UNIT_SP,
                settings.fontSizeSp
            );

            if (entry.quantity != null && !entry.quantity.trim().isEmpty()) {
                row.setViewVisibility(R.id.widget_item_qty, View.VISIBLE);
                if (entry.completed) {
                    SpannableString struckQty = new SpannableString(entry.quantity);
                    struckQty.setSpan(
                        new StrikethroughSpan(),
                        0,
                        struckQty.length(),
                        Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
                    );
                    row.setTextViewText(R.id.widget_item_qty, struckQty);
                    row.setTextColor(
                        R.id.widget_item_qty,
                        isDark ? Color.parseColor("#A8A29E") : Color.parseColor("#78716C")
                    );
                } else {
                    row.setTextViewText(R.id.widget_item_qty, entry.quantity);
                    row.setTextColor(
                        R.id.widget_item_qty,
                        isDark ? Color.parseColor("#D6D3D1") : Color.parseColor("#57534E")
                    );
                }
                row.setTextViewTextSize(
                    R.id.widget_item_qty,
                    TypedValue.COMPLEX_UNIT_SP,
                    Math.max(10f, settings.fontSizeSp - 2f)
                );
            } else {
                row.setViewVisibility(R.id.widget_item_qty, View.GONE);
            }

            Intent fillIntent = new Intent();
            fillIntent.putExtra(ShoppingWidgetProvider.EXTRA_ITEM_ID, entry.id);
            row.setOnClickFillInIntent(R.id.widget_item_row, fillIntent);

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
            if (position >= 0 && position < items.size()) {
                String id = items.get(position).id;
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
