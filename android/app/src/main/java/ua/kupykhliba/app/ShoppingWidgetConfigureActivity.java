package ua.kupykhliba.app;

import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StrikethroughSpan;
import android.util.TypedValue;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.SeekBar;
import android.widget.Spinner;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.appcompat.widget.SwitchCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import java.util.ArrayList;
import java.util.List;

public class ShoppingWidgetConfigureActivity extends AppCompatActivity {
    private int appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
    private int currentOpacity = 85;
    private int currentFontSp = 15;
    private String currentTheme = "light";
    private boolean currentShowCompleted = true;
    private final List<String> listOptionIds = new ArrayList<>();
    private final List<String> listOptionLabels = new ArrayList<>();

    private LinearLayout previewCard;
    private LinearLayout previewSection1;
    private TextView previewTitle;
    private TextView previewSubtitle;
    private TextView previewMeta;
    private TextView previewSec1Label;
    private TextView previewItem1;
    private TextView previewQty1;
    private TextView previewItem2;
    private TextView previewQty2;
    private View previewItem3Row;
    private TextView previewDoneLabel;
    private TextView previewItem3;
    private TextView previewQty3;
    private TextView opacityLabel;
    private TextView fontLabel;

    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle savedInstanceState) {
        getDelegate().setLocalNightMode(AppCompatDelegate.MODE_NIGHT_NO);
        super.onCreate(savedInstanceState);
        setResult(RESULT_CANCELED);
        setContentView(R.layout.widget_configure);

        getWindow().setStatusBarColor(Color.parseColor("#FAFAF9"));
        getWindow().setNavigationBarColor(Color.parseColor("#FAFAF9"));
        WindowInsetsControllerCompat insetsController =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (insetsController != null) {
            insetsController.setAppearanceLightStatusBars(true);
            insetsController.setAppearanceLightNavigationBars(true);
        }

        View rootView = ((ViewGroup) findViewById(android.R.id.content)).getChildAt(0);
        if (rootView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, insets) -> {
                Insets sys = insets.getInsets(WindowInsetsCompat.Type.systemBars());
                v.setPadding(sys.left, sys.top, sys.right, sys.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }

        Intent intent = getIntent();
        if (intent != null && intent.getExtras() != null) {
            appWidgetId = intent.getExtras().getInt(
                AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID
            );
        }

        WidgetStorage.WidgetSettings saved = WidgetStorage.getSettings(this);
        currentOpacity = saved.opacity;
        currentFontSp = saved.fontSizeSp;
        currentTheme = saved.theme;
        currentShowCompleted = saved.showCompleted;

        previewCard = findViewById(R.id.config_preview_card);
        previewSection1 = findViewById(R.id.config_preview_section_1);
        previewTitle = findViewById(R.id.config_preview_title);
        previewSubtitle = findViewById(R.id.config_preview_subtitle);
        previewMeta = findViewById(R.id.config_preview_meta);
        previewSec1Label = findViewById(R.id.config_preview_sec1_label);
        previewItem1 = findViewById(R.id.config_preview_item_1);
        previewQty1 = findViewById(R.id.config_preview_qty_1);
        previewItem2 = findViewById(R.id.config_preview_item_2);
        previewQty2 = findViewById(R.id.config_preview_qty_2);
        previewItem3Row = findViewById(R.id.config_preview_item_3_row);
        previewDoneLabel = findViewById(R.id.config_preview_done_label);
        previewItem3 = findViewById(R.id.config_preview_item_3);
        previewQty3 = findViewById(R.id.config_preview_qty_3);
        opacityLabel = findViewById(R.id.config_opacity_value);
        fontLabel = findViewById(R.id.config_font_value);

        SeekBar opacitySeek = findViewById(R.id.config_opacity_seek);
        SeekBar fontSeek = findViewById(R.id.config_font_seek);
        RadioGroup themeGroup = findViewById(R.id.config_theme_group);
        RadioButton lightBtn = findViewById(R.id.config_theme_light);
        RadioButton darkBtn = findViewById(R.id.config_theme_dark);
        SwitchCompat showCompletedSwitch = findViewById(R.id.config_show_completed_switch);
        Spinner listSpinner = findViewById(R.id.config_list_spinner);
        Button cancelBtn = findViewById(R.id.config_cancel_btn);
        Button saveBtn = findViewById(R.id.config_save_btn);

        opacitySeek.setProgress(currentOpacity);
        fontSeek.setProgress(currentFontSp - 11);
        if ("dark".equals(currentTheme)) {
            darkBtn.setChecked(true);
        } else {
            lightBtn.setChecked(true);
        }
        showCompletedSwitch.setChecked(currentShowCompleted);

        listOptionIds.add("ACTIVE");
        listOptionLabels.add("Поточний відкритий список");
        listOptionIds.add("ALL");
        listOptionLabels.add("Загальний список");
        for (WidgetStorage.WidgetListEntry entry : WidgetStorage.getLists(this)) {
            listOptionIds.add(entry.id);
            listOptionLabels.add(entry.title);
        }

        ArrayAdapter<String> spinnerAdapter = new ArrayAdapter<>(
            this,
            R.layout.widget_spinner_item,
            listOptionLabels
        );
        spinnerAdapter.setDropDownViewResource(R.layout.widget_spinner_dropdown_item);
        listSpinner.setAdapter(spinnerAdapter);
        int selectedIdx = listOptionIds.indexOf(saved.pinnedListId);
        if (selectedIdx >= 0) {
            listSpinner.setSelection(selectedIdx);
        }

        updatePreview();

        opacitySeek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                currentOpacity = progress;
                updatePreview();
            }

            @Override
            public void onStartTrackingTouch(SeekBar seekBar) {}

            @Override
            public void onStopTrackingTouch(SeekBar seekBar) {}
        });

        fontSeek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                currentFontSp = 11 + progress;
                updatePreview();
            }

            @Override
            public void onStartTrackingTouch(SeekBar seekBar) {}

            @Override
            public void onStopTrackingTouch(SeekBar seekBar) {}
        });

        themeGroup.setOnCheckedChangeListener((group, checkedId) -> {
            currentTheme = (checkedId == R.id.config_theme_dark) ? "dark" : "light";
            updatePreview();
        });

        showCompletedSwitch.setOnCheckedChangeListener((buttonView, isChecked) -> {
            currentShowCompleted = isChecked;
            updatePreview();
        });

        cancelBtn.setOnClickListener(v -> finish());

        saveBtn.setOnClickListener(v -> {
            int pos = listSpinner.getSelectedItemPosition();
            String chosenListId =
                (pos >= 0 && pos < listOptionIds.size()) ? listOptionIds.get(pos) : "ACTIVE";
            WidgetStorage.saveSettings(
                this,
                currentOpacity,
                currentFontSp,
                currentTheme,
                chosenListId,
                currentShowCompleted
            );
            WidgetStorage.fullBindAllWidgets(this);

            if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                Intent resultValue = new Intent();
                resultValue.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
                setResult(RESULT_OK, resultValue);
            } else {
                setResult(RESULT_OK);
            }
            finish();
        });
    }

    private void updatePreview() {
        opacityLabel.setText(currentOpacity + "%");
        fontLabel.setText(currentFontSp + " sp");

        boolean isDark = "dark".equals(currentTheme);
        int alpha = Math.round((currentOpacity / 100f) * 255f);
        int bgColor = isDark
            ? Color.argb(alpha, 28, 25, 23)
            : Color.argb(alpha, 252, 251, 248);
        int textColor = isDark ? Color.parseColor("#F5F5F4") : Color.parseColor("#1C1917");
        int qtyColor = isDark ? Color.parseColor("#D6D3D1") : Color.parseColor("#57534E");
        int mutedColor = isDark ? Color.parseColor("#A8A29E") : Color.parseColor("#78716C");

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(bgColor);
        cardBg.setCornerRadius(36f);
        cardBg.setStroke(2, Color.argb(Math.max(50, alpha / 3), 120, 113, 108));
        previewCard.setBackground(cardBg);

        previewSection1.setBackgroundResource(
            isDark ? R.drawable.widget_group_single_dark : R.drawable.widget_group_single_light
        );

        previewTitle.setTextColor(textColor);
        previewTitle.setTextSize(
            TypedValue.COMPLEX_UNIT_SP,
            Math.max(14f, Math.min(20f, currentFontSp + 1f))
        );
        previewSubtitle.setTextColor(mutedColor);
        previewMeta.setTextColor(isDark ? Color.parseColor("#4ADE80") : Color.parseColor("#15803D"));
        previewSec1Label.setTextColor(mutedColor);

        float qtySp = Math.max(10f, currentFontSp - 2f);
        previewItem1.setTextColor(textColor);
        previewItem1.setTextSize(TypedValue.COMPLEX_UNIT_SP, currentFontSp);
        previewQty1.setTextColor(qtyColor);
        previewQty1.setTextSize(TypedValue.COMPLEX_UNIT_SP, qtySp);

        previewItem2.setTextColor(textColor);
        previewItem2.setTextSize(TypedValue.COMPLEX_UNIT_SP, currentFontSp);
        previewQty2.setTextColor(qtyColor);
        previewQty2.setTextSize(TypedValue.COMPLEX_UNIT_SP, qtySp);

        if (currentShowCompleted) {
            previewItem3Row.setVisibility(View.VISIBLE);
            previewItem3Row.setBackgroundResource(
                isDark
                    ? R.drawable.widget_group_done_single_dark
                    : R.drawable.widget_group_done_single_light
            );
            previewDoneLabel.setTextColor(mutedColor);

            SpannableString struck = new SpannableString("Молоко");
            struck.setSpan(
                new StrikethroughSpan(),
                0,
                struck.length(),
                Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
            );
            previewItem3.setText(struck);
            previewItem3.setTextColor(mutedColor);
            previewItem3.setTextSize(TypedValue.COMPLEX_UNIT_SP, currentFontSp);

            SpannableString struckQty = new SpannableString("1 л");
            struckQty.setSpan(
                new StrikethroughSpan(),
                0,
                struckQty.length(),
                Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
            );
            previewQty3.setText(struckQty);
            previewQty3.setTextColor(mutedColor);
            previewQty3.setTextSize(TypedValue.COMPLEX_UNIT_SP, qtySp);
        } else {
            previewItem3Row.setVisibility(View.GONE);
        }
    }
}
