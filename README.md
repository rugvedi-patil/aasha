# Aasha · Digital Safety Companion

> OSINT-assisted investigation, evidence organization and emergency assistance.

[Portfolio case study](https://rugvedi-portfolio.vercel.app/projects/aasha)

## Overview
Aasha brings digital safety tools together in a browser dashboard and a native Android Buddy SOS prototype. The academic team project advanced to the final round after three selection rounds.

## Technology stack
| Layer | Technology |
|---|---|
| Web interface | HTML, CSS, JavaScript |
| Local server | Node.js 24 |
| Account storage | SQLite |
| Mobile | Android, Java, Gradle |
| Investigation | Breach lookup, reverse-image search, domain and link analysis |

## Architecture
```mermaid
flowchart TD
 A[User] --> B[Web dashboard]
 A --> C[Android Buddy]
 B --> D[Investigation tools]
 B --> E[Local account database]
 C --> F[Emergency SMS and location]
 C --> B
```

## Features
- Breach, photo and link investigation tools.
- Message review, incident evidence tools and safety guidance.
- Local account access.
- Native Buddy SOS and emergency contact setup.
- Fictional community reports and reviewer dashboard.
- Integration with the separate hosted Email Triage project.

## Run locally
Run `node web/server.mjs` from the repository with Node.js 24 and open http://127.0.0.1:3000/dashboard.html.

Open `android/` in Android Studio. For development browser tools and account access, run the Node server, connect a USB-debugging-enabled device, then run:
```sh
adb reverse tcp:3000 tcp:3000
```
Physical SMS testing requires a compatible phone and test contact. See [Android documentation](android/README.md).

## Repository structure
- `web/dist/` — web dashboards and investigation tools
- `web/server.mjs` — local service
- `android/` — native Android application

## Security and validation scope
Phone numbers are login identifiers, not verified identities. OTP, phone ownership verification and password recovery are not implemented. Community cases are fictional and stored on-device. External lookup results require corroboration. No Telegram integration, formal accuracy benchmark or emergency delivery guarantee is claimed. This is a development prototype, not a replacement for emergency services.

## Contribution
Academic team project; contributions included the OSINT dashboard and digital safety workflows.
