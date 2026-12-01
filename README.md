# Fuel Up ⛽

A PWA (React + Vite) where people order fuel for their car, motorcycle, home or generator, and track the delivery live on a map. It also includes free location sharing between contacts, an Instagram-style pink chat with the admin, an admin dashboard and a Fuel Agent (driver) dashboard.

## 1. Set up the database (one time)

1. Open https://supabase.com/dashboard/project/vvobiljgcmctlyaldjpl/sql/new
2. Paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   This creates all the tables, security rules, admin functions and realtime settings. You can safely run it again.
3. **Authentication → Providers → Email**: either turn **Confirm email** off (easiest), or keep it on and set up custom SMTP.
   Supabase's built-in mailer only sends a few e-mails per hour.
4. **Authentication → URL Configuration**: set **Site URL** to the address where the app is hosted (for example `http://localhost:5173` while testing), and add it under **Redirect URLs**.

## 2. Make yourself admin

1. Run the app, open **Sign in → Create account**, and register.
2. The schema makes **kisakyeisraelezra08@gmail.com** admin automatically. To add another admin, run:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
3. Sign out and back in. You'll get the **Admin Dashboard**, and **Chat** becomes your inbox.

## 3. Run

```bash
npm install
npm run dev          # http://localhost:5173
npm run dev:phone    # https on your Wi-Fi network, for testing GPS on a phone
npm run build        # production build in dist/ (deploy to Netlify, Vercel, etc.)
```

GPS only works on **https://** or **localhost**. With `dev:phone`, open the `https://192.168.x.x:5173` address on your phone and accept the certificate warning.

## How it works

| Who | What they can do |
|---|---|
| **Customer** | Order fuel with a pin from GPS (draggable), see pending and previous orders, track the agent live with route and ETA, cancel before the agent leaves, chat with the admin, share location with contacts |
| **Fuel Agent** | Signs in with the e-mail and password the admin created. Gets a loud alert when assigned a delivery, sees the map, route, customer and amount to collect, and taps *Start trip → Arrived → Delivered*. Their GPS streams to the customer automatically |
| **Admin** | Sees live orders on a map, assigns agents, cancels orders or marks them delivered. Creates agent logins (or approves applications from *Become a Fuel Agent*), resets passwords, removes agents, edits fuel prices, and has a **Customers** inbox and a **Fuel Agents** inbox |

- **Prices are calculated on the server** from the `fuel_prices` table, so a customer can't change what they pay.
- **Chat:** every message from a customer or agent goes to the admin team. Incoming messages play a loud ring, vibrate the phone and show a system notification. Turn notifications on in **Account → Enable notifications**.
- **Directions:** add someone by their Fuel Up account e-mail. Once they accept, you can see each other's live position (only while sharing is on), the distance and the drive time, and open turn-by-turn directions in Google Maps.
- Maps use OpenStreetMap, routes use OSRM and addresses use Nominatim. All are free and need no API key.

### Limits to know about
- Alerts work while the app is open, including in a background tab or a minimised installed PWA. Push alerts when the app is **fully closed** would need a Web Push server, such as a Supabase Edge Function with VAPID keys, which isn't included.
- Phones may pause GPS when the screen is off. Agents should keep the app open on screen during a delivery.
