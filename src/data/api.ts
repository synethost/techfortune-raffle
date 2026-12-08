// The Tech Fortune Ghana website's backend functions (Base44). Draws, ticket payments and ticket numbers all live
// there, so the website and this app sell from one ticket list. Unset = local public/raffles.json, payments off.
export const FUNCTIONS_URL = (import.meta.env.VITE_FUNCTIONS_URL || '').replace(/\/$/, '');

/** POST {body} to a website function. Throws with the function's own message (`error`) when it refuses. */
export async function callFunction<T>(name: string, body: unknown): Promise<T> {
    const response = await fetch(`${FUNCTIONS_URL}/${name}`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body ?? {}),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.success === false) {
        throw new FunctionError(data?.error ?? data?.message ?? `Something went wrong (${response.status}). Try again.`, response.status);
    }
    return data as T;
}

export class FunctionError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
    }
}
