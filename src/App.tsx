import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Draw } from './screens/Draw';
import { Home } from './screens/Home';
import { NotFound } from './screens/NotFound';
import { PaymentReturn } from './screens/PaymentReturn';
import { Purchase } from './screens/Purchase';
import { RaffleDetail } from './screens/RaffleDetail';

export function App() {
    return (
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
            <Routes>
                <Route path='/' element={<Home />} />
                <Route path='/raffles/:id' element={<RaffleDetail />} />
                <Route path='/raffles/:id/buy' element={<Purchase />} />
                <Route path='/raffles/:id/draw' element={<Draw />} />
                {/* Where the website sends payers back after a payment page (Paystack fallback): /PaymentSuccess?payment_id=… */}
                <Route path='/PaymentSuccess' element={<PaymentReturn />} />
                <Route path='*' element={<NotFound message="This page doesn't exist." />} />
            </Routes>
        </BrowserRouter>
    );
}
