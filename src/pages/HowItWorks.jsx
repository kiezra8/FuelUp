import { Link } from 'react-router-dom'
import { FAQ } from '../seo-pages'

const STEPS = [
  ['⛽', 'Choose your fuel', 'Pick what needs fuel — car, motorcycle, home, generator or other — then petrol, diesel, kerosene or cooking gas, and how much.'],
  ['📍', 'Drop your pin', 'Your GPS finds where you are. You can also tap the map or drag the pin, and add a landmark so the agent finds you easily.'],
  ['🏍️', 'A Fuel Agent is assigned', 'Our team assigns a nearby Fuel Agent to your order and you get a notification straight away.'],
  ['🗺️', 'Track it live', 'Watch your agent move on the map in real time until they arrive. Chat with support any time.'],
  ['✅', 'Pay on delivery', 'Pay with cash, Mobile Money or card when your fuel arrives.'],
]

/** Public page: the ordering steps and frequently asked questions. */
export default function HowItWorks() {
  return (
    <div className="page">
      <h1 className="page-title">How Fuel Up works</h1>
      <p className="muted">Fuel delivered to you in Kampala, in five simple steps.</p>

      <ol className="how-steps">
        {STEPS.map(([icon, title, text]) => (
          <li key={title} className="card">
            <span className="how-icon" aria-hidden="true">{icon}</span>
            <div>
              <h2>{title}</h2>
              <p className="muted">{text}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="btn-row">
        <Link to="/orders?tab=new" className="btn primary">Order fuel</Link>
        <Link to="/fuel-prices" className="btn">See fuel prices</Link>
      </div>

      <h2 className="section-title">Frequently asked questions</h2>
      <div className="faq">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card">
            <summary>{q}</summary>
            <p className="muted">{a}</p>
          </details>
        ))}
      </div>
      <p className="muted small center">
        <Link to="/privacy">Privacy Policy</Link> · <Link to="/delete-account">Delete account</Link>
      </p>
    </div>
  )
}
