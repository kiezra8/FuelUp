# Putting Fuel Up on Google Play

Fuel Up is already an installable web app (PWA) at **https://fuelupp.app**. To publish it on Google Play, you wrap it in a small Android app called a **Trusted Web Activity (TWA)**. The TWA opens fuelupp.app full-screen with no browser bar. It is still the same app, so when you deploy the website the Play app updates too, with no new upload needed.

## What's in this folder

| File | What it is |
|---|---|
| `listing.md` | App name, short and full description, category and contact details, ready to paste |
| `app-content.md` | Answers for Play Console "App content": Data safety, content rating, app access, ads and more |
| `graphics/` | Play icon (512), feature graphic (1024×500), phone and tablet screenshots |
| `android.json` | Your Android package name and signing fingerprints. Fill this in during step 4 |

The website side is already done:
- **Privacy policy:** https://fuelupp.app/privacy
- **Delete account page:** https://fuelupp.app/delete-account
- **In-app account deletion:** Account → Delete my account
- **Manifest:** icons, screenshots, shortcuts and theme colours
- **App-link file:** `/.well-known/assetlinks.json` is generated automatically once `android.json` has a fingerprint.

---

## Step 1 — Before you start

1. **Re-run `supabase/schema.sql`** in the Supabase SQL editor. It adds `delete_my_account`, which in-app account deletion needs.
2. **Set your support e-mail:** in `src/seo-pages.js`, set `CONTACT_EMAIL` (e.g. `support@fuelupp.app`). Then commit and deploy. It appears on the Privacy and Delete-account pages.
3. **Check the website:** make sure https://fuelupp.app opens and works on your phone.
4. **Create a test customer account** for Google's reviewers (see "App access" in `app-content.md`).

## Step 2 — Google Play developer account

1. Go to https://play.google.com/console and sign up. There is a one-time US$25 fee.
2. Choose **Personal** or **Organization**, and complete identity verification.
   - New **personal** accounts must run a **closed test with at least 12 testers for 14 days** before they can publish to Production. Plan for this.

## Step 3 — Build the Android app with PWABuilder (no coding)

1. Open https://www.pwabuilder.com and enter `https://fuelupp.app`. Click **Start**.
2. Click **Package for stores**, then **Android**, then **Generate package**. Open **All settings**:
   - **Package ID:** `com.fuelupp.myapp` (must match `android.json`; it can never change after you publish)
   - **App name:** `Fuel Up` · **Launcher name:** `Fuel Up`
   - **App version:** `1.0.0` · **Version code:** `1`
   - **Host:** `fuelupp.app` · **Start URL:** `/`
   - **Theme color:** `#ff6a00` · **Background color:** `#ffffff` · **Nav bar color:** `#ffffff`
   - **Display mode:** Standalone · **Orientation:** Portrait
   - **Notification delegation:** ON (chat and order alerts)
   - **Location delegation:** ON (GPS for orders, tracking and directions)
   - **Signing key:** *Create new*. Enter your name/organisation and a strong password you will keep.
3. Click **Download**. The zip contains:
   - `*.aab`: the file you upload to Google Play
   - `*.apk`: install this on your own phone to test
   - `signing.keystore` and `signing-key-info.txt`: **back these up somewhere safe** (e.g. two places). You need them for every future update.
   - `assetlinks.json`: contains the fingerprint of this key.

## Step 4 — Link the app to fuelupp.app (removes the browser bar)

There are two keys, and both fingerprints go in `play-store/android.json`:

1. **Your upload key:** copy the `sha256_cert_fingerprints` value from PWABuilder's `assetlinks.json`.
2. **Google's app-signing key:** after you create the app in Play Console (step 5), go to **Test and release → App integrity → App signing**. Copy the **SHA-256 certificate fingerprint** from the "App signing key certificate" section.

Then edit `play-store/android.json`:

```json
{
  "packageId": "com.fuelupp.myapp",
  "sha256CertFingerprints": [
    "AA:BB:...:FF (upload key from PWABuilder)",
    "11:22:...:99 (app signing key from Play Console)"
  ]
}
```

Commit and deploy. Then open https://fuelupp.app/.well-known/assetlinks.json in a browser; you should see both fingerprints.
If the app shows a browser address bar at the top, this file is missing or a fingerprint is wrong.

## Step 5 — Create the app in Play Console

1. **Create app** → name `Fuel Up` → App → Free → accept the declarations.
2. **Main store listing:** paste the text from `listing.md` and upload the files from `graphics/`.
3. **App content:** answer each section using `app-content.md`.
4. **Store settings:** set Category to **Auto & Vehicles** and add your contact e-mail and website.

## Step 6 — Test, then publish

1. **Test and release → Testing → Closed testing:** create a track and upload the `.aab`.
2. **Add testers:** add at least **12 testers** (their Gmail addresses or a Google Group) and share the opt-in link with them. They install and use the app for **14 days**.
3. **Apply for production:** go to **Dashboard → Apply for production**, then create a **Production** release with the same (or a newer) `.aab`, choose countries (e.g. Uganda), and submit for review.

## Updating later

- **Website changes** (new features, text, prices): deploy as usual. The Play app shows them immediately.
- **Android-only changes** (new name, icon, permissions): in PWABuilder, raise **Version code** by 1 and sign with the **same keystore**. Then upload the new `.aab` in Play Console.
