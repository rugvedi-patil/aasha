package com.aasha.buddy;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Typeface;
import android.os.Build;
import android.app.AlertDialog;
import android.content.res.ColorStateList;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.telephony.SmsManager;
import android.telephony.SubscriptionManager;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.UUID;

public final class MainActivity extends Activity {
    private static final int SOS_PERMISSIONS = 1;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Button send;
    private Button manage;
    private Button test;
    private Button permissionsButton;
    private boolean testMessage;
    private BroadcastReceiver receiptReceiver;
    private Runnable receiptTimeout;
    private int confirmed;
    private int failed;
    private int pending;
    private boolean includedLocation;
    private TextView status;
    private TextView summary;
    private CancellationSignal locationRequest;
    private Runnable locationTimeout;
    private boolean sending;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(24), dp(24), dp(24), dp(24));
        page.setBackgroundColor(0xfffaf7fd);
        scroll.addView(page);
        scroll.setOnApplyWindowInsetsListener((view, insets) -> {
            var bars = insets.getInsets(WindowInsets.Type.systemBars());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(scroll);

        TextView title = new TextView(this);
        title.setText("Buddy SOS");
        title.setTextSize(32);
        title.setTypeface(null, Typeface.BOLD);
        page.addView(title);
        summary = new TextView(this);
        page.addView(summary);
        TextView description = new TextView(this);
        description.setText("Send an SMS to each saved contact. Your location is included when available.");
        description.setPadding(0, dp(12), 0, dp(16));
        page.addView(description);
        send = new Button(this);
        send.setText("Send SOS");
        send.setTextColor(0xffffffff);
        send.setBackgroundTintList(ColorStateList.valueOf(0xffa92234));
        send.setMinHeight(dp(64));
        send.setOnClickListener(view -> startSos(false));
        page.addView(send);
        manage = new Button(this);
        manage.setText("Manage contacts");
        manage.setOnClickListener(view -> editContacts());
        page.addView(manage);
        LinearLayout setup = new LinearLayout(this);
        setup.setOrientation(LinearLayout.VERTICAL);
        setup.setVisibility(android.view.View.GONE);
        Button showSetup = new Button(this);
        showSetup.setText("Setup and testing");
        showSetup.setOnClickListener(view -> {
            boolean opening = setup.getVisibility() == android.view.View.GONE;
            setup.setVisibility(opening ? android.view.View.VISIBLE : android.view.View.GONE);
            showSetup.setText(opening ? "Hide setup and testing" : "Setup and testing");
        });
        page.addView(showSetup);
        page.addView(setup);
        permissionsButton = new Button(this);
        permissionsButton.setText("Set up SMS and location");
        permissionsButton.setOnClickListener(view -> requestPermissions(new String[] {
                Manifest.permission.SEND_SMS,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.ACCESS_FINE_LOCATION}, SOS_PERMISSIONS + 1));
        setup.addView(permissionsButton);
        test = new Button(this);
        test.setText("Send test SMS");
        test.setOnClickListener(view -> new AlertDialog.Builder(this)
                .setTitle("Send a real test SMS?")
                .setMessage("Each saved contact will receive a message clearly marked as a test. It can include your location.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Send test", (dialog, which) -> startSos(true))
                .show());
        setup.addView(test);
        status = new TextView(this);
        status.setAccessibilityLiveRegion(TextView.ACCESSIBILITY_LIVE_REGION_POLITE);
        status.setPadding(0, dp(16), 0, 0);
        page.addView(status);
        refresh();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private String savedContacts() {
        return getPreferences(MODE_PRIVATE).getString("contacts", "");
    }

    private void refresh() {
        int count = savedContacts().isEmpty() ? 0 : savedContacts().split("\n").length;
        summary.setText(count == 0 ? "Add an emergency contact to get started." :
                count + (count == 1 ? " emergency contact saved" : " emergency contacts saved"));
        send.setEnabled(count > 0 && !sending);
        test.setEnabled(count > 0 && !sending);
        manage.setEnabled(!sending);
        permissionsButton.setEnabled(!sending);
        permissionsButton.setVisibility(has(Manifest.permission.SEND_SMS)
                && has(Manifest.permission.ACCESS_COARSE_LOCATION)
                ? android.view.View.GONE : android.view.View.VISIBLE);
    }

    private void editContacts() {
        if (sending) return;
        EditText input = new EditText(this);
        input.setMinLines(3);
        input.setHint("+91…");
        input.setText(savedContacts());
        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle("Emergency contacts")
                .setMessage("Enter up to five phone numbers with country codes, one per line.")
                .setView(input)
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Save", null)
                .create();
        dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view -> {
            var contacts = new LinkedHashSet<String>();
            for (String line : input.getText().toString().split("\n")) {
                String number = line.replaceAll("[\\s()-]", "");
                if (number.isEmpty()) continue;
                if (!number.matches("\\+[1-9][0-9]{7,14}")) {
                    input.setError("Use a valid number with a country code.");
                    return;
                }
                contacts.add(number);
            }
            if (contacts.size() > 5) {
                input.setError("Save up to five numbers.");
                return;
            }
            getPreferences(MODE_PRIVATE).edit().putString("contacts", String.join("\n", contacts)).apply();
            refresh();
            dialog.dismiss();
        });
    }

    private boolean has(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void startSos(boolean isTest) {
        if (sending || savedContacts().isEmpty()) return;
        testMessage = isTest;
        sending = true;
        refresh();
        if (has(Manifest.permission.SEND_SMS)) {
            locateAndSend();
        } else {
            requestPermissions(new String[] {Manifest.permission.SEND_SMS,
                    Manifest.permission.ACCESS_COARSE_LOCATION,
                    Manifest.permission.ACCESS_FINE_LOCATION}, SOS_PERMISSIONS);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == SOS_PERMISSIONS + 1) {
            refresh();
            status.setText(!has(Manifest.permission.SEND_SMS)
                    ? "SMS permission is required. You can enable it in Android app settings."
                    : has(Manifest.permission.ACCESS_COARSE_LOCATION)
                    ? "SMS and location permissions enabled."
                    : "SMS enabled. Texts can go out without a map link.");
            return;
        }
        if (code != SOS_PERMISSIONS || !sending) return;
        if (has(Manifest.permission.SEND_SMS)) {
            locateAndSend();
        } else {
            status.setText("SOS was not sent. Allow SMS permission to send alerts.");
            sending = false;
            refresh();
        }
    }

    private void locateAndSend() {
        LocationManager manager = getSystemService(LocationManager.class);
        String provider = null;
        try {
            if (has(Manifest.permission.ACCESS_COARSE_LOCATION)
                    && manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                provider = LocationManager.NETWORK_PROVIDER;
            }
            if (has(Manifest.permission.ACCESS_FINE_LOCATION)
                    && manager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                provider = LocationManager.GPS_PROVIDER;
            }
            if (provider != null) {
                status.setText("Getting your location…");
                locationRequest = new CancellationSignal();
                locationTimeout = () -> sendTexts(null);
                handler.postDelayed(locationTimeout, 6000);
                manager.getCurrentLocation(provider, locationRequest, getMainExecutor(), this::sendTexts);
                return;
            }
        } catch (SecurityException | IllegalArgumentException unavailable) {
            // Send the SOS even if location becomes unavailable.
        }
        sendTexts(null);
    }

    private void cancelLocation() {
        if (locationTimeout != null) handler.removeCallbacks(locationTimeout);
        if (locationRequest != null) locationRequest.cancel();
    }

    private void sendTexts(Location location) {
        if (!sending) return;
        cancelLocation();
        String message = testMessage ? "Aasha test message. No emergency." : "SOS emergency. I need help.";
        includedLocation = location != null;
        if (includedLocation) {
            message += String.format(Locale.ROOT, " https://maps.google.com/?q=%.5f,%.5f",
                    location.getLatitude(), location.getLongitude());
        }
        String[] contacts = savedContacts().split("\n");
        int subscription = SubscriptionManager.getDefaultSmsSubscriptionId();
        if (!SubscriptionManager.isValidSubscriptionId(subscription)) {
            status.setText("No texts sent. Choose a default SMS SIM in Android settings.");
            sending = false;
            refresh();
            return;
        }
        SmsManager sms = getSystemService(SmsManager.class).createForSubscriptionId(subscription);
        confirmed = 0;
        failed = 0;
        pending = contacts.length;
        status.setText("Sending texts…");
        String action = getPackageName() + ".SMS_SENT." + UUID.randomUUID();
        receiptReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                recordReceipt(getResultCode() == Activity.RESULT_OK);
            }
        };
        IntentFilter filter = new IntentFilter(action);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(receiptReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(receiptReceiver, filter);
        }
        receiptTimeout = this::finishSend;
        handler.postDelayed(receiptTimeout, 20000);
        for (int index = 0; index < contacts.length; index++) {
            Intent callback = new Intent(action).setPackage(getPackageName());
            PendingIntent receipt = PendingIntent.getBroadcast(this, index, callback,
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_ONE_SHOT);
            try {
                sms.sendTextMessage(contacts[index], null, message, receipt, null);
            } catch (SecurityException | IllegalArgumentException | UnsupportedOperationException failure) {
                receipt.cancel();
                recordReceipt(false);
            }
        }
    }

    private void recordReceipt(boolean success) {
        if (success) confirmed++;
        else failed++;
        pending--;
        if (pending == 0) finishSend();
    }

    private void finishSend() {
        stopReceipts();
        String result = confirmed + " sent · " + failed + " failed · " + pending + " unknown";
        status.setText(result + (includedLocation ? "\nMap link included." : "\nNo map link available.")
                + "\nRecipient delivery is unconfirmed.");
        sending = false;
        refresh();
    }

    private void stopReceipts() {
        if (receiptTimeout != null) handler.removeCallbacks(receiptTimeout);
        if (receiptReceiver != null) {
            unregisterReceiver(receiptReceiver);
            receiptReceiver = null;
        }
    }

    @Override
    protected void onDestroy() {
        sending = false;
        cancelLocation();
        stopReceipts();
        super.onDestroy();
    }
}
