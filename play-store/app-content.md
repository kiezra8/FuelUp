# Google Play "App content" answers

Play Console → **Policy and programs → App content**. These answers match what the app actually does today.
If you add features later (ads, analytics, payments inside the app), update them.

---

## Privacy policy

`https://fuelupp.app/privacy`

## Ads

**No**, the app does not contain ads.

## App access

**All or some functionality is restricted** (ordering, tracking and chat need an account).

Create a normal **customer** account for Google's reviewers, for example `playreview@…` with a password you choose. Then add it here:

- Name: `Customer test account`
- Username / e-mail: *(the test account e-mail)*
- Password: *(its password)*
- Instructions: `Sign in from the Sign in tab. Directions & Live Location work without signing in.`

## Content rating (IARC questionnaire)

- **Category:** All other app types (utility / productivity / communication / other)
- Violence, sexual content, language, drugs, gambling: **No** to all
- **Users can interact or exchange content:** **Yes**. Customers chat with Fuel Up support, and users can share their live location with contacts they accept.
- **Shares user's current physical location with other users:** **Yes**. This is optional live location sharing between accepted contacts, and agent location shown during deliveries.
- **Digital purchases:** **No**. Fuel is paid for on delivery, outside the app.

The expected rating is "Everyone" / PEGI 3, with the notes "Users Interact, Shares Location".

## Target audience and content

- **Target age group:** 18 and over. Ordering fuel is for adults.
- **Appeals to children:** No.

## News app

No.

## Government app

No.

## Financial features

None. Payment is made in person on delivery, and no card or Mobile Money details are entered in the app.

## Health

None.

## Data safety

**Does your app collect or share any of the required user data types?** Yes.

**Is all of the user data collected by your app encrypted in transit?** Yes (HTTPS).

**Do you provide a way for users to request that their data is deleted?** Yes.
- In the app: Account → Delete my account
- Web link: `https://fuelupp.app/delete-account`

**Data shared with third parties:** **None.** Google does not count service providers that process data for you (Supabase, Cloudflare, OpenStreetMap) or sharing the user starts themselves (live location with contacts) as "sharing".

### Data collected

| Data type | Collected | Required or optional | Purposes |
|---|---|---|---|
| **Location → Precise location** | Yes | Optional. Users can drop the pin by hand instead of using GPS. | App functionality |
| **Personal info → Name** | Yes | Required | App functionality, Account management |
| **Personal info → Email address** | Yes | Required | App functionality, Account management |
| **Personal info → Phone number** | Yes | Required to place an order | App functionality |
| **Personal info → Address** (delivery landmark typed by the user) | Yes | Optional | App functionality |
| **Financial info → Purchase history** (fuel orders) | Yes | Required to order | App functionality |
| **Messages → Other in-app messages** (support chat) | Yes | Optional | App functionality |

For every row, answer: **processed ephemerally: No**, and **collected, not shared**.

Not collected: approximate location (only precise is used), photos or videos (only the admin uploads site pictures), contacts, calendar, files, health, web browsing, device or other IDs, crash logs, diagnostics, app interactions or analytics. The app has no analytics or advertising SDKs.

## Permissions the Android app uses

The Android app is a Trusted Web Activity built with PWABuilder. It asks for:
- **Location while the app is in use (foreground only).** It is used to place the delivery pin, for directions, live sharing, and an agent's position during a delivery. There is **no background location**, so no background-location declaration is needed.
- **Notifications (Android 13+).** These are alerts for new chat messages and order updates.
- **Internet.**
