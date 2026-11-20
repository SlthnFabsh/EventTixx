import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SiteLayout } from './components/site-layout'
import { EventDetailPage } from './pages/event-detail-page'
import { EventsPage } from './pages/events-page'
import { HomePage } from './pages/home-page'
import { CheckoutPage } from './pages/checkout-page'
import { OrderStatusPage } from './pages/order-status-page'
import './App.css'
import './styles/brand.css'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:slug" element={<EventDetailPage />} />
          <Route path="/checkout/:slug" element={<CheckoutPage />} />
          <Route path="/orders/:orderCode" element={<OrderStatusPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
