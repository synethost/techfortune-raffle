// Ticket payments go through the Tech Fortune payment API (VITE_API_URL). It starts a mobile money prompt on the
// payer's phone and the app polls until the payment is confirmed.
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export interface Purchase {
    id: string;
    status: 'pending' | 'paid' | 'failed';
    /** Ticket numbers, once paid. */
    tickets?: string[];
    message?: string;
}

export interface PurchaseRequest {
    raffleId: string;
    quantity: number;
    name: string;
    phone: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    if (!API_URL) {
        throw new Error("Ticket payments aren't switched on yet. Try again later.");
    }
    const response = await fetch(`${API_URL}${path}`, {
        ...init,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init?.headers },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(body?.message ?? `Payment couldn't start (${response.status}).`);
    }
    return body as T;
}

export function startPurchase(purchase: PurchaseRequest): Promise<Purchase> {
    return request<Purchase>('/purchases', { method: 'POST', body: JSON.stringify(purchase) });
}

export function getPurchase(id: string): Promise<Purchase> {
    return request<Purchase>(`/purchases/${encodeURIComponent(id)}`);
}
