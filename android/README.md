# Aasha Buddy SOS for Android

Open this folder in Android Studio using JDK 17 and Gradle 8.9 with Android SDK 35.
Run it on a physical Android 12 or newer device with an active SIM and a default
SMS subscription. On the first SOS tap Android requests SMS and location permissions.
Use Manage contacts to set up your own second number or a consenting test contact.
Tapping Send SOS sends an actual SMS to each saved contact. Leave mobile data off
but keep the cellular radio on to test the GPS and SMS flow. A six-second timeout
allows sending without coordinates. Submission to Android does not confirm delivery.

This Android app stores contacts on the device and runs independently of the
website and its login. The SMS carrier may apply standard messaging charges.

Use **Send test SMS** to check the same path with a clearly labelled message.
The status separates Android send confirmations, failures, and missing callbacks.
Check the receiving phone for delivery. Contacts and permissions can be set up
before a real alert. If you switch or close the app while waiting for location,
keep it open until the send attempt completes.

The dashboard opens separate Buddy SOS, Community reports, Reviewer dashboard,
and Digital safety tips screens. The two reporting screens use fictional cases.
Add a case in Community reports, open Reviewer dashboard, mark it reviewed,
then return to Community reports to see the new status. The queue persists on
the device. It has no shared backend, reviewer accounts, or reporting authority.
