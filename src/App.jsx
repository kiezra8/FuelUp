import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { RealtimeProvider } from './context/RealtimeContext'
import { LiveShareProvider } from './context/LiveShareContext'
import BottomNav from './components/BottomNav'
import Toaster from './components/Toaster'
import { useRouteSeo } from './lib/seo'
import AgentBroadcaster from './components/AgentBroadcaster'
import RequireAuth from './components/RequireAuth'
import Home from './pages/Home'
import Orders from './pages/Orders'
import Tracking from './pages/Tracking'
import Chat from './pages/Chat'
import SignIn from './pages/SignIn'
import Account from './pages/Account'
import Directions from './pages/Directions'
import AdminDashboard from './pages/AdminDashboard'
import AgentDashboard from './pages/AgentDashboard'
import BecomeAgent from './pages/BecomeAgent'
import FuelPrices from './pages/FuelPrices'
import HowItWorks from './pages/HowItWorks'
import Privacy from './pages/Privacy'
import DeleteAccount from './pages/DeleteAccount'

function Shell() {
  const location = useLocation()
  const { user, isAdmin } = useAuth()
  const fullChat = location.pathname === '/chat' && Boolean(user) && !isAdmin
  useRouteSeo(location.pathname)
  return (
    <div className={`app ${fullChat ? 'app-chat' : ''}`}>
      <main className="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/tracking" element={<Tracking />} />
          <Route path="/tracking/:id" element={<Tracking />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/become-agent" element={<BecomeAgent />} />
          <Route path="/fuel-prices" element={<FuelPrices />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/delete-account" element={<DeleteAccount />} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/directions" element={<Directions />} />
          <Route path="/admin" element={<RequireAuth role="admin"><AdminDashboard /></RequireAuth>} />
          <Route path="/agent" element={<RequireAuth role="agent"><AgentDashboard /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <BottomNav />
      <Toaster />
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <RealtimeProvider>
        <LiveShareProvider>
          <AgentBroadcaster />
          <Shell />
        </LiveShareProvider>
      </RealtimeProvider>
    </AuthProvider>
  )
}
