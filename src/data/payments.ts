// Ticket payments go through the website's own initiatePayment (the same call its Buy button makes): it checks the
// draw, prices the tickets, and sends a mobile money prompt to the payer's phone. The app then asks
// raffleAppPurchaseStatus every few seconds until the payment is confirmed and the tickets exist.
import { callFunction, FUNCTIONS_URL } from './api';
import { formatCedis } from '../lib/format';

export interface Purchase {
    id: string;
    status: 'pending' | 'paid' | 'failed';
    /** Ticket numbers, once paid. */
    tickets?: string[];
    message?: string;
    /** What the payer is charged, in cedis (can be less than quantity × price, e.g. a first-time buyer discount). */
    amount?: number | null;
}

export interface PurchaseRequest {
    raffleId: string;
    quantity: number;
    name: string;
    /** 0XXXXXXXXX */
    phone: string;
}

interface InitiatePaymentResponse {
    success: boolean;
    payment_id?: string;
    provider?: string;
    amount?: number;
    /** Paystack fallback (when MojoPay can't start the prompt): a hosted payment page. */
    paymentUrl?: string;
}

const NOT_ON = "Ticket payments aren't switched on yet. Try again later.";

export async function startPurchase(purchase: PurchaseRequest): Promise<Purchase> {
    if (!FUNCTIONS_URL) throw new Error(NOT_ON);
    const result = await callFunction<InitiatePaymentResponse>('initiatePayment', {
        raffleId: purchase.raffleId,
        ticketQuantity: purchase.quantity,
        playerName: purchase.name,
        phoneNumber: purchase.phone,
        purchaseType: 'raffle',
        // The website sends payers who leave for a payment page back to `${frontendOrigin}/PaymentSuccess?payment_id=…`,
        // so give it the app's full address (on GitHub Pages that includes the /techfortune-raffle base path).
        frontendOrigin: appAddress(),
    });

    if (result.paymentUrl) {
        // MojoPay couldn't start the prompt and the website fell back to Paystack's payment page, as its own Buy button does.
        // Remember the order on this device so the PaymentSuccess page can check it when the payer comes back.
        if (result.payment_id) rememberPurchase({ paymentId: result.payment_id, raffleId: purchase.raffleId, quantity: purchase.quantity, phone: purchase.phone });
        window.location.assign(result.paymentUrl);
        return { id: result.payment_id ?? '', status: 'pending', message: 'Opening the payment page…' };
    }
    if (!result.payment_id) throw new Error("Payment couldn't start. Try again.");

    const amount = typeof result.amount === 'number' ? result.amount : null;
    const mtn = /^0(24|25|53|54|55|59)/.test(purchase.phone);
    return {
        id: result.payment_id,
        status: 'pending',
        amount,
        message:
            `Approve the mobile money prompt on ${purchase.phone}${amount ? ` to pay ${formatCedis(amount)}` : ''}.` +
            (mtn ? ' No prompt? Dial *170#, choose My Wallet, then My Approvals.' : ''),
    };
}

export function getPurchase(id: string, phone: string): Promise<Purchase> {
    if (!FUNCTIONS_URL) return Promise.reject(new Error(NOT_ON));
    return callFunction<Purchase>('raffleAppPurchaseStatus', { payment_id: id, phone });
}

/** The app's own address: origin plus the base path it is served under, without a trailing slash. */
export function appAddress(): string {
    return window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, '');
}

/** An order the payer left the app to pay for (Paystack page), kept on their device until it is settled. */
export interface PendingPurchase {
    paymentId: string;
    raffleId: string;
    quantity: number;
    /** 0XXXXXXXXX, needed to look the payment up. */
    phone: string;
}

const PENDING_KEY = 'tf-pending-purchase';

function rememberPurchase(pending: PendingPurchase) {
    try {
        localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    } catch {
        // Private mode or storage full: the return page then says the tickets come by SMS.
    }
}

export function pendingPurchase(paymentId: string): PendingPurchase | null {
    try {
        const saved = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as PendingPurchase | null;
        return saved && saved.paymentId === paymentId ? saved : null;
    } catch {
        return null;
    }
}

export function forgetPurchase() {
    try {
        localStorage.removeItem(PENDING_KEY);
    } catch {
        // Nothing to clean up.
    }
}
