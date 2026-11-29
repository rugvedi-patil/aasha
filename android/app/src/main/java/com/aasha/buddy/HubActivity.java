package com.aasha.buddy;

import android.app.Activity;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.app.AlertDialog;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public final class HubActivity extends Activity {
    private static final int INK = 0xff251d35;
    private static final int MUTED = 0xff625972;
    private static final int PURPLE = 0xff563b88;
    private static final int BACKGROUND = 0xfff8f5fc;
    private static final int WHITE = 0xffffffff;

    private record Scenario(String id, String title, String report, String nextStep) {}

    private static final Scenario[] SCENARIOS = {
        new Scenario("impersonation", "Profile impersonation",
                "A fictional account copied a student's name and photo, then contacted classmates.",
                "Preserve screenshots and the profile URL, then report the profile through the platform."),
        new Scenario("payment", "Fake payment request",
                "A fictional message claims an urgent fee is due and links to an unfamiliar site.",
                "Open the service through its known website or app and verify the request there.")
    };

    private LinearLayout page;
    private String screen = "home";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        show(state == null ? "home" : state.getString("screen", "home"));
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        state.putString("screen", screen);
        super.onSaveInstanceState(state);
    }

    private void show(String destination) {
        screen = destination;
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(BACKGROUND);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(22), dp(24), dp(22), dp(24));
        scroll.addView(page);
        scroll.setOnApplyWindowInsetsListener((view, insets) -> {
            var bars = insets.getInsets(WindowInsets.Type.systemBars());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(scroll);
        if (!"home".equals(screen)) button(page, "Back to dashboard", PURPLE, () -> show("home"));

        switch (screen) {
            case "community" -> community();
            case "reviewer" -> reviewer();
            case "tips" -> tips();
            default -> home();
        }
    }

    private void home() {
        text(page, "Aasha", 34, INK, true);
        text(page, "Digital safety tools", 16, MUTED, false);
        LinearLayout sos = card(page);
        text(sos, "Buddy SOS", 23, INK, true);
        text(sos, "Reach your saved emergency contacts by text.", 16, MUTED, false);
        button(sos, "Open Buddy SOS", 0xffa92234,
                () -> startActivity(new Intent(this, MainActivity.class)));
        text(page, "Investigation tools", 20, INK, true);
        text(page, "Browser tools use the local Aasha server. See the project README for setup.", 15, MUTED, false);
        webEntry("Link analyzer", "Inspect the structure of a copied URL.", "link-analyzer.html");
        webEntry("Website breach history", "Look up a domain in the public breach catalog.", "breach.html");
        webEntry("Email triage", "Inspect a saved email in the companion tool.", "email");
        webEntry("Harassment message review", "Review phrases in a message you paste.", "message-review.html");
        webEntry("Image search and evidence", "Open TinEye or record an image fingerprint.", "photo-scan.html");
        webEntry("Incident documentation", "Write and export notes and evidence.", "report.html");
        webEntry("Phone-number signup and login", "Create an account or sign in with your phone number and password.", "account.html");
        text(page, "Practice and guidance", 20, INK, true);
        entry("Community reports", "Read fictional reports and add them to the practice queue.", "community");
        entry("Reviewer dashboard", "Review the practice queue and record a decision.", "reviewer");
        entry("Digital safety tips", "Practical steps for safer accounts and messages.", "tips");
    }

    private void webEntry(String title, String description, String route) {
        LinearLayout section = card(page);
        text(section, title, 20, INK, true);
        text(section, description, 15, MUTED, false);
        button(section, "Open in browser", PURPLE, () -> openTool(route));
    }

    private void openTool(String route) {
        String url = "email".equals(route) ? "https://email-triage-kappa.vercel.app/"
                : "http://127.0.0.1:3000/" + route;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (ActivityNotFoundException unavailable) {
            new AlertDialog.Builder(this).setMessage("Install a browser to open this tool.")
                    .setPositiveButton("OK", null).show();
        }
    }

    private void entry(String title, String description, String destination) {
        LinearLayout section = card(page);
        text(section, title, 20, INK, true);
        text(section, description, 15, MUTED, false);
        button(section, "Open " + title.toLowerCase(java.util.Locale.ROOT), PURPLE, () -> show(destination));
    }

    private String stateOf(Scenario example) {
        return getPreferences(MODE_PRIVATE).getString(example.id(), "Available");
    }

    private void update(Scenario example, String value) {
        getPreferences(MODE_PRIVATE).edit().putString(example.id(), value).apply();
        show(screen);
    }

    private void community() {
        text(page, "Community reports", 30, INK, true);
        text(page, "Fictional cases for practice. Queue changes stay on this device.", 16, MUTED, false);
        for (Scenario example : SCENARIOS) {
            LinearLayout section = card(page);
            text(section, example.title(), 20, INK, true);
            text(section, example.report(), 16, MUTED, false);
            String status = stateOf(example);
            text(section, status, 14, PURPLE, true);
            if ("Available".equals(status)) {
                button(section, "Add to practice queue", PURPLE, () -> update(example, "Awaiting review"));
            }
        }
        button(page, "Open reviewer dashboard", PURPLE, () -> show("reviewer"));
    }

    private void reviewer() {
        text(page, "Reviewer dashboard", 30, INK, true);
        text(page, "Practice queue on this device. Decisions are visible in Community reports.", 16, MUTED, false);
        boolean empty = true;
        for (Scenario example : SCENARIOS) {
            String status = stateOf(example);
            if ("Available".equals(status)) continue;
            empty = false;
            LinearLayout section = card(page);
            text(section, example.title(), 20, INK, true);
            text(section, example.report(), 16, MUTED, false);
            text(section, status, 14, PURPLE, true);
            text(section, example.nextStep(), 16, INK, false);
            if ("Awaiting review".equals(status)) {
                button(section, "Mark reviewed", PURPLE, () -> update(example, "Reviewed"));
            } else {
                button(section, "Reopen for review", PURPLE, () -> update(example, "Awaiting review"));
            }
        }
        if (empty) text(page, "No cases in the queue yet. Add one from Community reports.", 16, MUTED, false);
        button(page, "Open community reports", PURPLE, () -> show("community"));
    }

    private void tips() {
        text(page, "Digital safety tips", 30, INK, true);
        tip("Protect your accounts", "Use a unique password for each account, enable multifactor authentication, and keep one-time codes private.");
        tip("Verify unexpected messages", "Contact the person through a number you already know, or open the service directly in its app or website.");
        tip("Preserve evidence", "If you can do so safely, save screenshots, dates, and profile links before blocking or reporting.");
    }

    private void tip(String title, String description) {
        LinearLayout section = card(page);
        text(section, title, 20, INK, true);
        text(section, description, 16, MUTED, false);
    }

    private LinearLayout card(LinearLayout parent) {
        LinearLayout section = new LinearLayout(this);
        section.setOrientation(LinearLayout.VERTICAL);
        section.setPadding(dp(16), dp(16), dp(16), dp(12));
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(WHITE);
        shape.setCornerRadius(dp(18));
        shape.setStroke(dp(1), 0xffe5ddef);
        section.setBackground(shape);
        var params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(14);
        parent.addView(section, params);
        return section;
    }

    private void text(LinearLayout parent, String value, int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        if (bold) view.setTypeface(null, Typeface.BOLD);
        view.setPadding(0, 0, 0, dp(6));
        parent.addView(view);
    }

    private void button(LinearLayout parent, String title, int color, Runnable action) {
        Button button = new Button(this);
        button.setText(title);
        button.setAllCaps(false);
        button.setTextColor(WHITE);
        button.setBackgroundTintList(ColorStateList.valueOf(color));
        button.setMinHeight(dp(48));
        button.setOnClickListener(view -> action.run());
        parent.addView(button);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
