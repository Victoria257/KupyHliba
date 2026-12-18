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
    private TextView previewTitle;
    private TextView previewMeta;
    private TextView previewItem1;
    private TextView previewItem2;
    private View previewItem3Row;
    private TextView previewItem3;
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
        previewTitle = findViewById(R.id.config_preview_title);
        previewMeta = findViewById(R.id.config_preview_meta);
        previewItem1 = findViewById(R.id.config_preview_item_1);
        previewItem2 = findViewById(R.id.config_preview_item_2);
        previewItem3Row = findViewById(R.id.config_preview_item_3_row);
        previewItem3 = findViewById(R.id.config_preview_item_3);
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
            WidgetStorage.refreshAllWidgets(this);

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
        int mutedColor = isDark ? Color.parseColor("#A8A29E") : Color.parseColor("#78716C");

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(bgColor);
        cardBg.setCornerRadius(36f);
        cardBg.setStroke(2, Color.argb(Math.max(50, alpha / 3), 120, 113, 108));
        previewCard.setBackground(cardBg);

        previewTitle.setTextColor(textColor);
        previewTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, Math.min(24f, currentFontSp + 1f));
        previewMeta.setTextColor(isDark ? Color.parseColor("#4ADE80") : Color.parseColor("#15803D"));

        previewItem1.setTextColor(textColor);
        previewItem1.setTextSize(TypedValue.COMPLEX_UNIT_SP, currentFontSp);

        previewItem2.setTextColor(textColor);
        previewItem2.setTextSize(TypedValue.COMPLEX_UNIT_SP, currentFontSp);

        if (currentShowCompleted) {
            previewItem3Row.setVisibility(View.VISIBLE);
            previewItem3Row.setBackgroundColor(
                isDark ? Color.parseColor("#3357534E") : Color.parseColor("#2978716C")
            );
            SpannableString struck = new SpannableString("Молоко  1 л");
            struck.setSpan(
                new StrikethroughSpan(),
                0,
                struck.length(),
                Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
            );
            previewItem3.setText(struck);
            previewItem3.setTextColor(mutedColor);
            previewItem3.setTextSize(TypedValue.COMPLEX_UNIT_SP, currentFontSp);
        } else {
            previewItem3Row.setVisibility(View.GONE);
        }
    }
}
