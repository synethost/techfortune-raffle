import type { RaffleState } from '../data/types';

// Every raffle shows a real status, never an empty box. Live = Coral, drawn = Mint, the rest are quiet.
const badges: Record<RaffleState, { text: string; className: string }> = {
    live: { text: 'Live draw', className: 'bg-coral text-navy' },
    drawn: { text: 'Winner drawn', className: 'bg-mint text-navy' },
    'sold-out': { text: 'Sold out. Draw pending', className: 'bg-navy text-white' },
    'selling-fast': { text: 'Selling fast', className: 'bg-gold text-navy' },
    open: { text: 'Tickets on sale', className: 'bg-white text-navy ring-2 ring-navy ring-inset' },
};

export function StatusBadge({ state }: { state: RaffleState }) {
    const badge = badges[state];
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-caption font-bold ${badge.className}`}>
            {state === 'live' && <span className='size-2 rounded-full bg-navy motion-safe:animate-pulse' aria-hidden />}
            {badge.text}
        </span>
    );
}
