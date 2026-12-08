import { useEffect, useState } from 'react';
import { callFunction, FUNCTIONS_URL } from './api';
import type { Raffle, RaffleState } from './types';

// Draws come from the website (raffleAppRaffles) when VITE_FUNCTIONS_URL is set, else from public/raffles.json,
// which ships empty: real draws only.
export async function fetchRaffles(): Promise<Raffle[]> {
    if (FUNCTIONS_URL) {
        try {
            return await callFunction<Raffle[]>('raffleAppRaffles', {});
        } catch {
            throw new Error("Couldn't load draws. Check your connection and try again.");
        }
    }
    const response = await fetch(`${import.meta.env.BASE_URL}raffles.json`, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
        throw new Error(`Couldn't load draws (${response.status}).`);
    }
    return (await response.json()) as Raffle[];
}

type Loadable<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T };

export function useRaffles(): Loadable<Raffle[]> {
    const [state, setState] = useState<Loadable<Raffle[]>>({ status: 'loading' });

    useEffect(() => {
        let cancelled = false;
        fetchRaffles()
            .then((data) => !cancelled && setState({ status: 'ready', data }))
            .catch((error: Error) => !cancelled && setState({ status: 'error', message: error.message }));
        return () => {
            cancelled = true;
        };
    }, []);

    return state;
}

export function useRaffle(id: string | undefined): Loadable<Raffle | null> {
    const raffles = useRaffles();
    if (raffles.status !== 'ready') return raffles;
    return { status: 'ready', data: raffles.data.find((raffle) => raffle.id === id) ?? null };
}

/** Tickets left, or null when the draw publishes no ticket limit (the website still enforces any cap). */
export function ticketsLeft(raffle: Raffle): number | null {
    if (raffle.ticketsTotal == null) return null;
    return Math.max(0, raffle.ticketsTotal - raffle.ticketsSold);
}

export function raffleState(raffle: Raffle, now = Date.now()): RaffleState {
    if (raffle.winner) return 'drawn';
    if (Date.parse(raffle.drawAt) <= now) return 'live';
    const left = ticketsLeft(raffle);
    if (left === null) return 'open';
    if (left === 0) return 'sold-out';
    if (left <= Math.max(1, Math.ceil((raffle.ticketsTotal ?? 0) * 0.1))) return 'selling-fast';
    return 'open';
}
