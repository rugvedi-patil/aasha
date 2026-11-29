# Aasha · Digital Safety Companion

Aasha combines browser-based investigation tools with a native Android Buddy SOS flow.

## Run the web dashboard

Run `node web/server.mjs` from this repository with Node.js 24, then open
[the local dashboard](http://127.0.0.1:3000/dashboard.html).

Phone-number signup uses a password and a local SQLite account database. The
phone number is a login ID. Phone ownership verification, OTP, and password
recovery are not implemented. This server is configured for local development.

## Run the Android dashboard

Open `android/` in Android Studio. For browser tools and account access, keep
the Node server running, connect the test device with USB debugging enabled,
and run `adb reverse tcp:3000 tcp:3000` on the development machine. Android
opens those tools in the device browser. This connection is for development.
Email Triage opens the separate hosted companion project.

Buddy SOS, its contact setup, the fictional Community Reports and Reviewer
Dashboard, and Digital Safety Tips run natively. Physical SMS testing requires
a compatible Android phone and a test contact. No Telegram integration is included.

The community review workflow uses fictional cases stored on the device.
