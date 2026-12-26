# Ridely: ride-hailing app (iOS)

## Backend (Supabase)
1. Create a free project at supabase.com.
2. SQL Editor → New query → paste all of `supabase-setup.sql` → Run.
3. Authentication → Sign In / Providers → Email: turn OFF "Confirm email" (people sign in with email + password). Before launch, add a custom email sender (SMTP) to turn verification and password reset on.
4. Put the Project URL and anon key in `config.js`.
5. Also run `supabase-drivers.sql` (driver applications, license and document photos).
6. Review applications in Table Editor → driver_applications and Storage → driver-docs. Approve drivers in Table Editor → profiles: set `driver_status` to `approved` (and `vehicle_class` to `xl` or `black` for those cars).
7. Change Ridely's cut or driver minimums any time in Table Editor → app_settings.


A rider app in white, black and yellow, built with Expo (React Native).
You can build it and upload it to the App Store **without a Mac**: Expo's cloud service (EAS) builds the iOS app for you.

## What's in it
- Phone sign-up (phone → 4-digit code → name)
- Full-screen map with your live location and nearby cars
- "Where to?" search using real addresses (Apple's geocoder, no API key needed)
- Ride options with upfront prices: **Ridely**, **Ridely XL**, **Ridely Black**
- Driver matching, a driver card (name, rating, car, plate), and the car moving on the map
- Trip in progress with a Safety button (call 911, share trip)
- Trip complete: fare, star rating and tip
- Menu: trip history, payment, help & safety, sign out, **delete account** (Apple requires this)

> **Demo mode:** drivers, payments and SMS codes are simulated (see `src/api.js`). The whole flow works so you can test and demo it. See "Before you launch for real" below.

---

## No computer? Build from your phone with Codemagic
Codemagic builds the app on its own Macs. You run it from a phone browser, and your iPhone tests it through TestFlight.
1. Put this project in a GitHub repository (free account at github.com).
2. **Apple setup** (developer.apple.com and appstoreconnect.apple.com in Safari):
   - Identifiers → **+** → App IDs → bundle ID `com.jabirahmed.ridely`.
   - App Store Connect → Apps → **+ New App** → choose that bundle ID.
   - Users and Access → Integrations → App Store Connect API → **+** → access "App Manager" → download the `.p8` key. Note the Key ID and Issuer ID.
3. **Codemagic** (codemagic.io): sign up with GitHub and add the Ridely repository.
   - Team settings → Team integrations → Developer Portal → add the `.p8` key and name it `Ridely ASC key`.
   - Team settings → codemagic.yaml settings → Code signing identities → iOS certificates → **Generate certificate** (Apple Distribution).
4. Open the app in Codemagic → **Start new build** → workflow **Ridely iOS release**.
5. When it finishes (about 15–25 min, plus Apple processing), install **TestFlight** from the App Store. Your build appears there and you can test it on your iPhone.
6. When you're ready, submit it for review in App Store Connect.

The steps in `codemagic.yaml` do the rest: install packages, generate the iOS project, sign it and upload it.

---

## 1. Set up (one time, on Windows or Mac)
1. Install **Node.js LTS** from nodejs.org.
2. Unzip this folder, open a terminal in it, and run:
   ```
   npm install
   npx expo install --fix
   ```
   (The second command matches all package versions to the current Expo SDK.)

## 2. Try it on your iPhone
1. Install **Expo Go** from the App Store.
2. Run `npx expo start` and scan the QR code with your iPhone camera.

## 3. Build and upload to App Store Connect
```
npm install -g eas-cli
eas login            # create a free Expo account at expo.dev if needed
eas build:configure
eas build -p ios --profile production
eas submit -p ios --latest
```
- During `eas build`, sign in with your **Apple Developer** account. EAS creates the certificates and provisioning profiles for you.
- `eas submit` uploads the build to App Store Connect. Then open appstoreconnect.apple.com to add screenshots, a description, a privacy policy URL, and submit for review.

## Customize
- **Name:** `app.json` → `name`, and `APP_NAME` in `src/theme.js`
- **Bundle ID:** `app.json` → `ios.bundleIdentifier` (must be unique; it's set to `com.jabirahmed.ridely`)
- **Colors:** `src/theme.js`
- **Prices:** `RIDE_TYPES` in `src/api.js` (base, per mile, per minute, minimum fare)
- **Icon / splash:** replace files in `assets/` (icon must be 1024×1024 PNG)

## Before you launch for real
Apple rejects apps that don't actually do what they show (Guideline 2.1), so before submitting for public release you need:
1. **Backend + accounts:** e.g. Supabase or Firebase for users, trips and real-time driver locations. Replace `findDriver`, `nearbyCars` and the trip simulation in `src/api.js` and `App.js`.
2. **Real SMS login:** Supabase Auth, Firebase Auth or Twilio Verify.
3. **Driver app:** a second app (or a driver mode) for drivers to go online, accept rides and share GPS.
4. **Payments:** Stripe (with Apple Pay). Real-world services like rides must use a processor like Stripe, not Apple in-app purchase.
5. **Real routes:** Google Directions or Mapbox for road routes and accurate ETAs.
6. **Legal:** a privacy policy URL, terms of service, commercial insurance, and a TNC (transportation network company) license from your city/state. Washington and Seattle have specific TNC rules.

You can publish a TestFlight build at any time to show investors, partners or drivers.
