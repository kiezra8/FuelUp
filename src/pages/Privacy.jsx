import { Link } from 'react-router-dom'
import { CONTACT_EMAIL, POLICY_DATE } from '../seo-pages'

/** Public privacy policy (required by Google Play; linked from the store listing, sign-in and account pages). */
export default function Privacy() {
  return (
    <div className="page legal">
      <h1 className="page-title">Privacy Policy</h1>
      <p className="muted small">Last updated: {POLICY_DATE}</p>

      <p>
        This policy explains what information the Fuel Up app and website (fuelupp.app) collect, why, and the choices you have.
        Fuel Up lets you order fuel delivery in Kampala, track deliveries live, chat with support, and use free GPS directions and live location sharing.
      </p>

      <h2>Information we collect</h2>
      <ul>
        <li><b>Account details:</b> your name, e-mail address, password (stored encrypted by our database provider) and phone number.</li>
        <li><b>Precise location:</b> when you place an order we save the delivery pin you choose. While you use Directions or share your live location, your device location is used to show your position and route. Fuel Agents share their location while they have an active delivery so customers can track it. We do not collect location in the background when the app is closed.</li>
        <li><b>Orders:</b> what you order, the quantity, the delivery address or landmark, vehicle details you enter, the payment method you choose and the order status. We do not collect or store card or Mobile Money numbers.</li>
        <li><b>Messages:</b> chat messages you send to and receive from Fuel Up support.</li>
        <li><b>Fuel Agent applications:</b> the details you submit when applying to become a Fuel Agent.</li>
        <li><b>Technical data:</b> basic data your browser or device sends when using any website (such as IP address and device type), used for security and to keep the service working.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To deliver your fuel: show your order and location to the assigned Fuel Agent and our team, and contact you about the delivery.</li>
        <li>To show live tracking, directions and live locations you choose to share.</li>
        <li>To answer your messages and send notifications about your orders and chats.</li>
        <li>To keep accounts secure and prevent misuse.</li>
      </ul>
      <p>We do not sell your personal information and we do not show ads.</p>

      <h2>Who we share it with</h2>
      <ul>
        <li><b>Fuel Agents and Fuel Up staff</b> see the order details and location needed to make your delivery.</li>
        <li><b>People you choose:</b> live location is shared only with contacts you accept.</li>
        <li><b>Service providers</b> that run the app for us: Supabase (database, sign-in and file storage), Cloudflare (website hosting), and OpenStreetMap services (map tiles, place search and routing), which receive the map area, search text or coordinates needed to answer each request.</li>
        <li>Authorities, if the law requires it.</li>
      </ul>

      <h2>Keeping and deleting your data</h2>
      <p>
        We keep your information while your account is open. You can delete your account and its data at any time — see{' '}
        <Link to="/delete-account">Delete your account</Link>. Deleting your account permanently removes your profile, orders, messages, shared locations and agent applications.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>You can turn off location and notification permissions in your device or browser settings. Some features (placing a pin by GPS, live tracking, alerts) will not work without them; you can still drop a pin by hand.</li>
        <li>You can edit your name and phone number on the Account page.</li>
      </ul>

      <h2>Children</h2>
      <p>Fuel Up is not intended for children under 13, and we do not knowingly collect their information.</p>

      <h2>Security</h2>
      <p>Data is sent over encrypted connections (HTTPS) and access to it is restricted by account, so customers only see their own orders and messages.</p>

      <h2>Changes</h2>
      <p>If we change this policy we will update the date above and, for important changes, tell you in the app.</p>

      <h2>Contact</h2>
      <p>
        Questions about your privacy? Message us in the app's <Link to="/chat">Chat</Link>
        {CONTACT_EMAIL ? (
          <>
            {' '}or e-mail <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </>
        ) : null}
        .
      </p>
    </div>
  )
}
