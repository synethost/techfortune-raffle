export interface Winner {
    name: string;
    ticketNumber: string;
    /** A real photo of the winner or the prize hand-over. Leave out rather than use a stock image. */
    photoUrl?: string;
}

export interface Raffle {
    id: string;
    prize: string;
    /** Prize value in Ghana cedis. */
    prizeValue: number;
    /** A real photo of the prize. Without one the app shows a brand graphic. */
    imageUrl?: string;
    /** Ticket price in Ghana cedis. */
    ticketPrice: number;
    /** Ticket limit, or null when the draw publishes none (no "tickets left" figures are shown then). */
    ticketsTotal: number | null;
    ticketsSold: number;
    /** ISO 8601 date-time of the draw. */
    drawAt: string;
    winner?: Winner;
}

export type RaffleState = 'open' | 'selling-fast' | 'sold-out' | 'live' | 'drawn';
