import { AppHeader } from '../components/AppHeader';
import { RaffleTicket } from '../components/RaffleTicket';
import { raffleState, useRaffles } from '../data/raffles';
import type { Raffle } from '../data/types';
import { Star } from '../components/Star';

// Live draws first, then the ones still selling (soonest draw first), drawn ones last.
const order = { live: 0, 'selling-fast': 1, open: 1, 'sold-out': 2, drawn: 3 } as const;
function sortRaffles(raffles: Raffle[]): Raffle[] {
    return [...raffles].sort((a, b) => order[raffleState(a)] - order[raffleState(b)] || Date.parse(a.drawAt) - Date.parse(b.drawAt));
}

export function Home() {
    const raffles = useRaffles();

    return (
        <>
            <AppHeader>
                <p className='mt-4 text-headline font-extrabold'>Let's win together!</p>
                <p className='mt-1 text-subhead font-medium'>Pick a draw, buy a ticket with mobile money, watch it live.</p>
            </AppHeader>
            <main className='mx-auto max-w-md px-4 py-6'>
                {raffles.status === 'loading' && <p className='text-subhead font-medium text-grey'>Loading draws…</p>}
                {raffles.status === 'error' && (
                    <p className='text-subhead font-medium' role='alert'>
                        {raffles.message} Check your connection and reload the page.
                    </p>
                )}
                {raffles.status === 'ready' && raffles.data.length === 0 && (
                    <section className='flex flex-col items-center rounded-3xl bg-navy px-6 py-10 text-center text-white'>
                        <Star className='size-10' />
                        <h1 className='mt-3 text-title font-bold'>No draws open right now</h1>
                        <p className='mt-1 text-body'>New draws show up here as soon as tickets go on sale.</p>
                    </section>
                )}
                {raffles.status === 'ready' && raffles.data.length > 0 && (
                    <ul className='flex flex-col gap-5' aria-label='Draws'>
                        {sortRaffles(raffles.data).map((raffle) => (
                            <li key={raffle.id}>
                                <RaffleTicket raffle={raffle} />
                            </li>
                        ))}
                    </ul>
                )}
            </main>
        </>
    );
}
