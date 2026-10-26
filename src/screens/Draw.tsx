import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { ActionBar, ButtonLink } from '../components/Button';
import { Star } from '../components/Star';
import { raffleState, useRaffle } from '../data/raffles';
import type { Raffle } from '../data/types';
import { countdownParts, formatCedis, formatDrawDate } from '../lib/format';
import { NotFound } from './NotFound';

export function Draw() {
    const { id } = useParams();
    const raffle = useRaffle(id);

    if (raffle.status === 'loading') return <AppHeader back={{ to: `/raffles/${id}`, label: 'Back' }} />;
    if (raffle.status === 'error') return <NotFound message={raffle.message} />;
    if (!raffle.data) return <NotFound />;
    return raffle.data.winner ? <Winner raffle={raffle.data} /> : <Countdown raffle={raffle.data} />;
}

function useNow(intervalMs = 1000): number {
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), intervalMs);
        return () => clearInterval(timer);
    }, [intervalMs]);
    return now;
}

// The live countdown is Coral on Deep Blue (4.7:1 at this size).
function Countdown({ raffle }: { raffle: Raffle }) {
    const now = useNow();
    const remaining = Date.parse(raffle.drawAt) - now;
    const { days, hours, minutes, seconds } = countdownParts(remaining);
    const units = [
        { value: days, label: days === 1 ? 'day' : 'days' },
        { value: hours, label: 'hrs' },
        { value: minutes, label: 'min' },
        { value: seconds, label: 'sec' },
    ];
    const canBuy = ['open', 'selling-fast'].includes(raffleState(raffle, now));

    return (
        <>
            <AppHeader back={{ to: `/raffles/${raffle.id}`, label: 'Back' }} />
            <main className='min-h-[calc(100dvh-5rem)] bg-navy pb-32 text-white'>
                <div className='mx-auto max-w-md px-4 pt-6'>
                    <p className='text-subhead font-semibold'>{raffle.prize}</p>
                    <p className='text-headline font-extrabold text-gold'>{formatCedis(raffle.prizeValue)}</p>

                    {remaining > 0 ? (
                        <>
                            <h1 className='mt-10 text-title font-bold'>Draw starts in</h1>
                            <div className='mt-3 grid grid-cols-4 gap-2' role='timer' aria-live='off' aria-label={`Draw starts ${formatDrawDate(raffle.drawAt)}`}>
                                {units.map((unit) => (
                                    <div key={unit.label} className='rounded-2xl py-3 text-center ring-2 ring-coral ring-inset'>
                                        <span className='block text-hero font-extrabold tabular-nums text-coral'>{String(unit.value).padStart(2, '0')}</span>
                                        <span className='text-body font-semibold'>{unit.label}</span>
                                    </div>
                                ))}
                            </div>
                            <p className='mt-4 text-subhead font-medium'>{formatDrawDate(raffle.drawAt)}</p>
                        </>
                    ) : (
                        <div className='mt-10' role='status'>
                            <span className='inline-flex items-center gap-2 rounded-full bg-coral px-4 py-1 text-subhead font-bold text-navy'>
                                <span className='size-2.5 rounded-full bg-navy motion-safe:animate-pulse' aria-hidden />
                                Drawing now
                            </span>
                            <p className='mt-3 text-subhead font-medium'>The winner shows here as soon as the draw is done.</p>
                        </div>
                    )}
                </div>
            </main>
            {canBuy && (
                <ActionBar>
                    <ButtonLink to={`/raffles/${raffle.id}/buy`}>Buy tickets</ButtonLink>
                </ActionBar>
            )}
        </>
    );
}

// Winner and prize in Gold, the result confirmed in Mint, on a Deep Blue ticket: perforated edge, dashed divider,
// gold star. The photo appears only when the draw has a real one.
const burst = [
    { className: 'left-[12%] top-8 size-5', delay: '150ms' },
    { className: 'right-[12%] top-6 size-7', delay: '300ms' },
    { className: 'left-[24%] bottom-8 size-3', delay: '450ms' },
    { className: 'right-[26%] bottom-10 size-4', delay: '250ms' },
];

function Winner({ raffle }: { raffle: Raffle }) {
    const winner = raffle.winner!;

    return (
        <>
            <AppHeader back={{ to: `/raffles/${raffle.id}`, label: 'Back' }} />
            <main className='mx-auto max-w-md px-4 pb-32 pt-6'>
                <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
                    <span className='inline-flex rounded-full bg-mint px-4 py-1 text-subhead font-bold text-navy' role='status'>
                        Draw complete
                    </span>
                    <span className='text-subhead font-medium text-grey'>{formatDrawDate(raffle.drawAt)}</span>
                </div>

                <article className='ticket celebrate-rise mt-5 rounded-3xl bg-navy text-white' style={{ ['--tear' as string]: winner.photoUrl ? '16rem' : '10rem' }} aria-labelledby='winner-name'>
                    {winner.photoUrl ? (
                        <img src={winner.photoUrl} alt={`${winner.name} with the prize`} className='h-64 w-full rounded-t-3xl object-cover' />
                    ) : (
                        <div className='relative flex h-40 items-center justify-center'>
                            {burst.map((star) => (
                                <Star key={star.className} className={`celebrate-star absolute ${star.className}`} style={{ animationDelay: star.delay }} />
                            ))}
                            <Star className='celebrate-star size-20' />
                        </div>
                    )}
                    <div className='perforation mx-6' aria-hidden />
                    <div className='px-6 pb-7 pt-5'>
                        <p className='text-body font-semibold'>Winner</p>
                        <h1 id='winner-name' className='text-headline font-extrabold text-gold'>
                            {winner.name}
                        </h1>
                        <p className='mt-1 text-subhead font-semibold'>Ticket {winner.ticketNumber}</p>
                        <div className='perforation my-5' aria-hidden />
                        <p className='text-body font-semibold'>Prize</p>
                        <p className='text-title font-bold'>{raffle.prize}</p>
                        <p className='text-headline font-extrabold text-gold'>{formatCedis(raffle.prizeValue)}</p>
                    </div>
                </article>
            </main>
            <ActionBar>
                <ButtonLink to='/' variant='secondary'>
                    See open draws
                </ButtonLink>
            </ActionBar>
        </>
    );
}
