import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { CONTACT_EMAIL } from '../seo-pages'

/** Public page explaining how to delete a Fuel Up account (Google Play requires a web link for this). */
export default function DeleteAccount() {
  const { user } = useAuth()
  return (
    <div className="page legal">
      <h1 className="page-title">Delete your Fuel Up account</h1>
      <p>You can delete your Fuel Up account and its data at any time, from the app or from this website.</p>

      <h2>How to delete it</h2>
      <ol>
        <li>{user ? 'Open your Account page.' : <><Link to="/signin?next=/account">Sign in</Link> with the account you want to delete.</>}</li>
        <li>Scroll down and tap <b>Delete my account</b>.</li>
        <li>Type <b>DELETE</b> to confirm. Your account is removed straight away.</li>
      </ol>
      {user && <Link to="/account" className="btn primary">Go to my Account</Link>}

      <h2>What is deleted</h2>
      <ul>
        <li>Your profile: name, e-mail, phone number and password</li>
        <li>All your orders and their delivery locations</li>
        <li>Your chat messages with Fuel Up support</li>
        <li>Your live location shares and saved live position</li>
        <li>Any Fuel Agent application sent with your e-mail</li>
      </ul>
      <p>Deletion is permanent and cannot be undone. We do not keep a copy of this data after your account is deleted.</p>

      <h2>Fuel Agents and help</h2>
      <p>
        Fuel Agent accounts are removed by the Fuel Up admin so that active deliveries are handed over safely. If you are a Fuel Agent, or you
        can no longer sign in, message us in <Link to="/chat">Chat</Link>
        {CONTACT_EMAIL ? (
          <>
            {' '}or e-mail <a href={`mailto:${CONTACT_EMAIL}?subject=Delete%20my%20Fuel%20Up%20account`}>{CONTACT_EMAIL}</a>
          </>
        ) : null}{' '}
        and we will delete your account within 7 days.
      </p>
      <p className="muted small">
        See our <Link to="/privacy">Privacy Policy</Link> for more about the data we keep.
      </p>
    </div>
  )
}
