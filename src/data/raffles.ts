import { useEffect, useState } from 'react';
import type { Raffle, RaffleState } from './types';

// Raffles come from public/raffles.json (or VITE_RAFFLES_URL). The app ships with an empty list: real draws only.
const RAFFLES_URL = import.meta.env.VITE_RAFFLES_URL || '/raffles.json';

export async function fetchRaffles(): Promise<Raffle[]> {
    const response = await fetch(RAFFLES_URL, { headers: { Accept: 'application/json' } });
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

export function ticketsLeft(raffle: Raffle): number {
    return Math.max(0, raffle.ticketsTotal - raffle.ticketsSold);
}

export function raffleState(raffle: Raffle, now = Date.now()): RaffleState {
    if (raffle.winner) return 'drawn';
    if (Date.parse(raffle.drawAt) <= now) return 'live';
    const left = ticketsLeft(raffle);
    if (left === 0) return 'sold-out';
    if (left <= Math.max(1, Math.ceil(raffle.ticketsTotal * 0.1))) return 'selling-fast';
    return 'open';
}
