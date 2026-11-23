import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SiteLayout } from './components/site-layout'
import { EventDetailPage } from './pages/event-detail-page'
import { EventsPage } from './pages/events-page'
import { HomePage } from './pages/home-page'
import { CheckoutPage } from './pages/checkout-page'
import { OrderStatusPage } from './pages/order-status-page'
import { LoginPage } from './pages/login-page'
import { RegisterPage } from './pages/register-page'
import { VerifyEmailPage } from './pages/verify-email-page'
import { AdminCheckoutPricingPage } from './pages/admin-checkout-pricing-page'
import { AuthProvider } from './features/auth/auth-context'
import './App.css'
import './styles/brand.css'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<HomePage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:slug" element={<EventDetailPage />} />
            <Route path="/checkout/:slug" element={<CheckoutPage />} />
            <Route path="/orders/:orderCode" element={<OrderStatusPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/admin/checkout-pricing" element={<AdminCheckoutPricingPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
