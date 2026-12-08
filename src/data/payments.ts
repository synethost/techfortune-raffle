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
        frontendOrigin: window.location.origin,
    });

    if (result.paymentUrl) {
        // MojoPay couldn't start the prompt and the website fell back to Paystack's payment page, as its own Buy button does.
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
