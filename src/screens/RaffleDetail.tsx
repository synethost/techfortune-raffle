import { useParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { ActionBar, ButtonLink } from '../components/Button';
import { PrizeVisual } from '../components/PrizeVisual';
import { StatusBadge } from '../components/StatusBadge';
import { raffleState, ticketsLeft, useRaffle } from '../data/raffles';
import { formatCedis, formatDrawDate } from '../lib/format';
import { NotFound } from './NotFound';

export function RaffleDetail() {
    const { id } = useParams();
    const raffle = useRaffle(id);

    if (raffle.status === 'loading') return <AppHeader back={{ to: '/', label: 'All draws' }} />;
    if (raffle.status === 'error') return <NotFound message={raffle.message} />;
    if (!raffle.data) return <NotFound />;

    const r = raffle.data;
    const state = raffleState(r);
    const left = ticketsLeft(r);
    const sold = r.ticketsTotal == null ? null : Math.min(100, Math.round((r.ticketsSold / Math.max(1, r.ticketsTotal)) * 100));

    return (
        <>
            <AppHeader back={{ to: '/', label: 'All draws' }} />
            <main className='mx-auto max-w-md pb-32'>
                <PrizeVisual raffle={r} className='h-64' />
                <section className='bg-navy px-4 pb-6 pt-4 text-white'>
                    <StatusBadge state={state} />
                    <h1 className='mt-2 text-title font-bold'>{r.prize}</h1>
                    <p className='text-hero font-extrabold text-gold'>{formatCedis(r.prizeValue)}</p>
                </section>
                <dl className='grid grid-cols-2 gap-x-4 gap-y-5 px-4 py-6'>
                    <div>
                        <dt className='text-body font-medium text-grey'>Ticket price</dt>
                        <dd className='text-title font-bold'>{formatCedis(r.ticketPrice)}</dd>
                    </div>
                    {left !== null && (
                        <div>
                            <dt className='text-body font-medium text-grey'>Tickets left</dt>
                            <dd className='text-title font-bold'>
                                {left} <span className='text-subhead font-medium text-grey'>of {r.ticketsTotal}</span>
                            </dd>
                        </div>
                    )}
                    <div className='col-span-2'>
                        <dt className='text-body font-medium text-grey'>Draw</dt>
                        <dd className='text-title font-bold'>{formatDrawDate(r.drawAt)}</dd>
                    </div>
                    {sold !== null && (
                        <div className='col-span-2'>
                            <div className='h-3 overflow-hidden rounded-full ring-2 ring-navy ring-inset' role='progressbar' aria-valuenow={sold} aria-valuemin={0} aria-valuemax={100} aria-label='Tickets sold'>
                                <div className='h-full rounded-full bg-mint' style={{ width: `${sold}%` }} />
                            </div>
                            <p className='mt-1 text-body font-medium text-grey'>{sold}% of tickets sold</p>
                        </div>
                    )}
                </dl>
            </main>
            <ActionBar>
                {state === 'open' || state === 'selling-fast' ? (
                    <ButtonLink to={`/raffles/${r.id}/buy`}>Buy tickets</ButtonLink>
                ) : (
                    <ButtonLink to={`/raffles/${r.id}/draw`}>{state === 'live' ? 'Watch the draw' : state === 'drawn' ? 'See the winner' : 'Count down to the draw'}</ButtonLink>
                )}
            </ActionBar>
        </>
    );
}
