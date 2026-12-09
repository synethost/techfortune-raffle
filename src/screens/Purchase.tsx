import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { ActionBar, Button, ButtonLink } from '../components/Button';
import { Star } from '../components/Star';
import { getPurchase, startPurchase, type Purchase as PurchaseResult } from '../data/payments';
import { raffleState, ticketsLeft, useRaffle } from '../data/raffles';
import type { Raffle } from '../data/types';
import { formatCedis, formatDrawDate, normaliseGhanaPhone } from '../lib/format';
import { NotFound } from './NotFound';

const MAX_PER_ORDER = 20;
const POLL_MS = 3000;

type Step = 'quantity' | 'details' | 'pay';
const STEPS: { id: Step; label: string }[] = [
    { id: 'quantity', label: 'Tickets' },
    { id: 'details', label: 'Your details' },
    { id: 'pay', label: 'Pay' },
];

export function Purchase() {
    const { id } = useParams();
    const raffle = useRaffle(id);

    if (raffle.status === 'loading') return <AppHeader back={{ to: `/raffles/${id}`, label: 'Back' }} />;
    if (raffle.status === 'error') return <NotFound message={raffle.message} />;
    if (!raffle.data) return <NotFound />;
    return <PurchaseFlow raffle={raffle.data} />;
}

function PurchaseFlow({ raffle }: { raffle: Raffle }) {
    const left = ticketsLeft(raffle);
    const maxQuantity = Math.min(left ?? MAX_PER_ORDER, MAX_PER_ORDER);
    const [step, setStep] = useState<Step>('quantity');
    const [quantity, setQuantity] = useState(1);
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [purchase, setPurchase] = useState<PurchaseResult | null>(null);
    const total = quantity * raffle.ticketPrice;
    const state = raffleState(raffle);

    // While the mobile money prompt is open, check until it's paid or failed.
    useEffect(() => {
        if (purchase?.status !== 'pending' || !purchase.id) return;
        const payer = normaliseGhanaPhone(phone);
        if (!payer) return;
        const timer = setInterval(() => {
            getPurchase(purchase.id, payer)
                // Keep the prompt message (and charged amount) while it is still pending; take the final answer as is.
                .then((next) => next.status !== 'pending' && setPurchase({ ...next, amount: next.amount ?? purchase.amount }))
                .catch(() => undefined);
        }, POLL_MS);
        return () => clearInterval(timer);
    }, [purchase, phone]);

    if (purchase?.status === 'paid') return <Success raffle={raffle} purchase={purchase} quantity={quantity} />;
    if (state !== 'open' && state !== 'selling-fast') {
        return <NotFound message='Tickets for this draw are no longer on sale.' />;
    }

    const stepIndex = STEPS.findIndex((s) => s.id === step);
    const back = stepIndex === 0 ? { to: `/raffles/${raffle.id}`, label: 'Back' } : { onClick: () => setStep(STEPS[stepIndex - 1].id), label: 'Back' };

    const submitDetails = (event: FormEvent) => {
        event.preventDefault();
        if (name.trim().length < 2) return setError('Enter your name as it should appear on your tickets.');
        if (!normaliseGhanaPhone(phone)) return setError('Enter a Ghana mobile number, like 024 123 4567.');
        setError(null);
        setStep('pay');
    };

    const pay = async () => {
        setBusy(true);
        setError(null);
        try {
            setPurchase(await startPurchase({ raffleId: raffle.id, quantity, name: name.trim(), phone: normaliseGhanaPhone(phone)! }));
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <AppHeader back={purchase?.status === 'pending' ? undefined : back}>
                <p className='mt-3 text-subhead font-semibold'>{raffle.prize}</p>
                <ol className='mt-3 grid grid-cols-3 gap-2' aria-label='Steps'>
                    {STEPS.map((s, i) => (
                        <li key={s.id} aria-current={i === stepIndex ? 'step' : undefined}>
                            <div className={`h-1.5 rounded-full ${i <= stepIndex ? 'bg-mint' : 'bg-white'}`} />
                            <span className={`mt-1 block text-caption ${i === stepIndex ? 'font-bold' : 'font-medium'}`}>
                                {i + 1}. {s.label}
                            </span>
                        </li>
                    ))}
                </ol>
            </AppHeader>

            <main className='mx-auto max-w-md px-4 pb-36 pt-6'>
                {step === 'quantity' && (
                    <section>
                        <h1 className='text-title font-bold'>How many tickets?</h1>
                        <p className='mt-1 text-body font-medium text-grey'>
                            {formatCedis(raffle.ticketPrice)} each. {left !== null && `${left} left, `}up to {maxQuantity} per order.
                        </p>
                        <div className='mt-6 flex items-center justify-between gap-4'>
                            <Stepper label='One ticket fewer' disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
                                <path d='M5 12h14' />
                            </Stepper>
                            <output className='text-hero font-extrabold tabular-nums' aria-live='polite' aria-label={`${quantity} tickets`}>
                                {quantity}
                            </output>
                            <Stepper label='One ticket more' disabled={quantity >= maxQuantity} onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}>
                                <path d='M5 12h14M12 5v14' />
                            </Stepper>
                        </div>
                        <p className='mt-6 text-center text-subhead font-bold'>Total {formatCedis(total)}</p>
                    </section>
                )}

                {step === 'details' && (
                    <form id='details' onSubmit={submitDetails} noValidate>
                        <h1 className='text-title font-bold'>Your details</h1>
                        <p className='mt-1 text-body font-medium text-grey'>We text your ticket numbers to this phone. Pay with the mobile money wallet on it.</p>
                        <Field label='Full name'>
                            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete='name' className={inputClass} />
                        </Field>
                        <Field label='Mobile money number'>
                            <input value={phone} onChange={(e) => setPhone(e.target.value)} type='tel' inputMode='tel' autoComplete='tel' placeholder='024 123 4567' className={inputClass} />
                        </Field>
                    </form>
                )}

                {step === 'pay' && (
                    <section>
                        <h1 className='text-title font-bold'>Check and pay</h1>
                        <dl className='mt-4 divide-y-2 divide-dashed divide-grey'>
                            <Row label='Draw'>{raffle.prize}</Row>
                            <Row label='Tickets'>
                                {quantity} × {formatCedis(raffle.ticketPrice)}
                            </Row>
                            <Row label='Name'>{name.trim()}</Row>
                            <Row label='Mobile money'>{normaliseGhanaPhone(phone)}</Row>
                            <Row label='Draw date'>{formatDrawDate(raffle.drawAt)}</Row>
                            <Row label='Total' strong>
                                {formatCedis(total)}
                            </Row>
                        </dl>
                        {purchase?.status === 'pending' && (
                            <p className='mt-5 rounded-2xl bg-navy p-4 text-body font-medium text-white' role='status'>
                                {purchase.message ?? 'Approve the mobile money prompt on your phone to finish paying.'}
                            </p>
                        )}
                        {purchase?.status === 'failed' && (
                            <p className='mt-5 text-body font-semibold' role='alert'>
                                {purchase.message ?? "The payment didn't go through. You weren't charged. Try again."}
                            </p>
                        )}
                    </section>
                )}

                {error && (
                    <p className='mt-4 text-body font-semibold' role='alert'>
                        {error}
                    </p>
                )}
            </main>

            <ActionBar>
                {step === 'quantity' && <Button onClick={() => setStep('details')}>Continue with {quantity === 1 ? '1 ticket' : `${quantity} tickets`}</Button>}
                {step === 'details' && (
                    <Button type='submit' form='details'>
                        Continue to payment
                    </Button>
                )}
                {step === 'pay' && (
                    <Button onClick={pay} disabled={busy || purchase?.status === 'pending'}>
                        {purchase?.status === 'pending' ? 'Waiting for approval…' : busy ? 'Starting payment…' : `Pay ${formatCedis(total)}`}
                    </Button>
                )}
            </ActionBar>
        </>
    );
}

const inputClass = 'mt-1 block w-full rounded-2xl bg-white px-4 min-h-14 text-subhead font-medium text-navy ring-2 ring-navy ring-inset placeholder:text-grey focus:outline-none focus:ring-mint focus:ring-[3px]';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <label className='mt-5 block text-body font-semibold'>
            {label}
            {children}
        </label>
    );
}

function Row({ label, strong, children }: { label: string; strong?: boolean; children: React.ReactNode }) {
    return (
        <div className='flex items-baseline justify-between gap-4 py-3'>
            <dt className='text-body font-medium text-grey'>{label}</dt>
            <dd className={`text-right ${strong ? 'text-title font-extrabold' : 'text-subhead font-semibold'}`}>{children}</dd>
        </div>
    );
}

function Stepper({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <button type='button' aria-label={label} disabled={disabled} onClick={onClick} className='flex size-16 items-center justify-center rounded-full bg-navy disabled:bg-grey'>
            <svg viewBox='0 0 24 24' className='size-7 fill-none stroke-white stroke-[3]' strokeLinecap='round' aria-hidden>
                {children}
            </svg>
        </button>
    );
}

// Success is Mint, never Coral. Deep Blue text on Mint (5.8:1); white on Mint would be 2.3:1.
export function Success({ raffle, purchase, quantity }: { raffle: Raffle; purchase: PurchaseResult; quantity: number }) {
    return (
        <>
            <AppHeader />
            <main className='mx-auto max-w-md px-4 pb-32 pt-6'>
                <section className='ticket celebrate-rise rounded-3xl bg-mint text-navy' style={{ ['--tear' as string]: '7.5rem' }} aria-labelledby='success-title'>
                    <div className='flex h-30 flex-col justify-center px-6'>
                        <div className='flex items-center gap-2'>
                            <Star className='celebrate-star size-8' />
                            <h1 id='success-title' className='text-headline font-extrabold'>
                                You're in!
                            </h1>
                        </div>
                        <p className='mt-1 text-subhead font-semibold'>
                            {quantity === 1 ? '1 ticket' : `${quantity} tickets`} for {raffle.prize}
                        </p>
                    </div>
                    <div className='perforation mx-6' aria-hidden />
                    <div className='px-6 pb-6 pt-4'>
                        <p className='text-body font-semibold'>Your ticket numbers</p>
                        <ul className='mt-2 flex flex-wrap gap-2'>
                            {(purchase.tickets ?? []).map((ticket) => (
                                <li key={ticket} className='rounded-full bg-white px-3 py-1 text-subhead font-bold tabular-nums'>
                                    {ticket}
                                </li>
                            ))}
                        </ul>
                        {(purchase.tickets ?? []).length === 0 && <p className='text-body font-medium'>Your ticket numbers are on their way by SMS.</p>}
                        <p className='mt-4 text-body font-medium'>Draw: {formatDrawDate(raffle.drawAt)}. We'll text you the result.</p>
                    </div>
                </section>
            </main>
            <ActionBar>
                <ButtonLink to={`/raffles/${raffle.id}/draw`} variant='secondary'>
                    Count down to the draw
                </ButtonLink>
            </ActionBar>
        </>
    );
}
