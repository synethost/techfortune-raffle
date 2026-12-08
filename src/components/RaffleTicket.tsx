import { Link } from 'react-router-dom';
import { raffleState, ticketsLeft } from '../data/raffles';
import type { Raffle } from '../data/types';
import { formatCedis, formatDrawDate } from '../lib/format';
import { PrizeVisual } from './PrizeVisual';
import { StatusBadge } from './StatusBadge';

// A raffle on the home screen, drawn as a ticket: prize stub on Deep Blue (gold on white would be 1.6:1),
// perforation, then the facts on white. The whole ticket opens the raffle.
export function RaffleTicket({ raffle }: { raffle: Raffle }) {
    const state = raffleState(raffle);
    const left = ticketsLeft(raffle);

    return (
        <Link to={`/raffles/${raffle.id}`} className='block rounded-3xl focus-visible:outline-offset-4' aria-label={`${raffle.prize}, prize worth ${formatCedis(raffle.prizeValue)}`}>
            <article className='ticket overflow-hidden rounded-3xl bg-white text-navy ring-2 ring-navy ring-inset' style={{ ['--tear' as string]: '11rem' }}>
                <div className='relative h-44 bg-navy'>
                    <PrizeVisual raffle={raffle} className='h-44' />
                    <div className='absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-navy px-5 pb-3 pt-2'>
                        <p className='text-headline font-extrabold text-gold'>{formatCedis(raffle.prizeValue)}</p>
                        <StatusBadge state={state} />
                    </div>
                </div>
                <div className='perforation mx-5 text-navy' aria-hidden />
                <div className='px-5 pb-5 pt-3'>
                    <h2 className='text-title font-bold'>{raffle.prize}</h2>
                    <div className='mt-2 flex items-baseline justify-between gap-3'>
                        <p className='text-subhead font-bold'>{formatCedis(raffle.ticketPrice)} a ticket</p>
                        <p className='text-subhead font-medium text-grey'>{state === 'drawn' || state === 'live' || left === null ? formatDrawDate(raffle.drawAt) : `${left} of ${raffle.ticketsTotal} left`}</p>
                    </div>
                </div>
            </article>
        </Link>
    );
}
