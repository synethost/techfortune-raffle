import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { ActionBar, ButtonLink } from '../components/Button';
import { forgetPurchase, getPurchase, pendingPurchase, type Purchase as PurchaseResult } from '../data/payments';
import { useRaffle } from '../data/raffles';
import { Success } from './Purchase';

const POLL_MS = 3000;
// MTN gives up on an unanswered prompt after about 7 minutes; stop asking a little after that.
const GIVE_UP_MS = 8 * 60 * 1000;

/**
 * Where the website sends a payer back after a hosted payment page (the Paystack fallback):
 * /PaymentSuccess?payment_id=…. Checks the payment and shows the ticket numbers once they exist.
 */
export function PaymentReturn() {
    const [params] = useSearchParams();
    const paymentId = params.get('payment_id') ?? '';
    // Read once: the saved order is removed from storage when the payment settles, but this page still needs it.
    const [saved] = useState(() => (paymentId ? pendingPurchase(paymentId) : null));
    const raffle = useRaffle(saved?.raffleId);
    const [purchase, setPurchase] = useState<PurchaseResult | null>(null);
    const [gaveUp, setGaveUp] = useState(false);

    useEffect(() => {
        if (!saved) return;
        let stopped = false;
        const started = Date.now();
        const check = () =>
            getPurchase(saved.paymentId, saved.phone)
                .then((next) => {
                    if (stopped) return;
                    setPurchase(next);
                    if (next.status !== 'pending') {
                        stopped = true;
                        forgetPurchase();
                    }
                })
                .catch(() => undefined);
        check();
        const timer = setInterval(() => {
            if (stopped) return clearInterval(timer);
            if (Date.now() - started > GIVE_UP_MS) {
                stopped = true;
                setGaveUp(true);
                return clearInterval(timer);
            }
            check();
        }, POLL_MS);
        return () => {
            stopped = true;
            clearInterval(timer);
        };
    }, [saved]);

    if (!saved) {
        return (
            <Message title='Thanks for paying'>
                We couldn't find this order on this device. If the payment went through, your ticket numbers come to your phone by SMS.
            </Message>
        );
    }

    if (purchase?.status === 'paid') {
        const draw = raffle.status === 'ready' ? raffle.data : null;
        if (draw) return <Success raffle={draw} purchase={purchase} quantity={saved.quantity} />;
        return (
            <Message title="You're in!">
                Your ticket numbers: {(purchase.tickets ?? []).join(', ') || 'on their way by SMS'}.
            </Message>
        );
    }

    if (purchase?.status === 'failed') {
        return (
            <Message title="The payment didn't go through" retryTo={`/raffles/${saved.raffleId}/buy`}>
                {purchase.message ?? "You weren't charged. Try again."}
            </Message>
        );
    }

    return (
        <Message title={gaveUp ? 'Still waiting for the payment' : 'Checking your payment…'}>
            {gaveUp
                ? "We haven't had word from the payment provider yet. If you paid, your ticket numbers come to your phone by SMS."
                : (purchase?.message ?? 'This takes a few seconds. Keep this page open.')}
        </Message>
    );
}

function Message({ title, retryTo, children }: { title: string; retryTo?: string; children: React.ReactNode }) {
    return (
        <>
            <AppHeader back={{ to: '/', label: 'All draws' }} />
            <main className='mx-auto max-w-md px-4 pb-32 pt-8'>
                <h1 className='text-title font-bold'>{title}</h1>
                <p className='mt-2 text-body font-medium' role='status'>
                    {children}
                </p>
            </main>
            <ActionBar>
                <ButtonLink to={retryTo ?? '/'} variant='secondary'>
                    {retryTo ? 'Try again' : 'See all draws'}
                </ButtonLink>
            </ActionBar>
        </>
    );
}
