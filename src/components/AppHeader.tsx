import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Star } from './Star';

// Deep Blue app bar. The wordmark is set in Baloo 2 until the real logo file is supplied.
type Back = { label: string } & ({ to: string } | { onClick: () => void });

export function AppHeader({ back, children }: { back?: Back; children?: ReactNode }) {
    const chevron = (
        <svg viewBox='0 0 24 24' className='size-6 fill-none stroke-white stroke-[2.5]' aria-hidden>
            <path d='M15 5l-7 7 7 7' strokeLinecap='round' strokeLinejoin='round' />
        </svg>
    );
    const backClass = '-ml-2 flex min-h-11 items-center gap-1 rounded-full px-2 text-subhead font-semibold';

    return (
        <header className='bg-navy text-white px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-5'>
            <div className='mx-auto max-w-md flex items-center gap-3 min-h-11'>
                {back && 'to' in back ? (
                    <Link to={back.to} className={backClass}>
                        {chevron}
                        {back.label}
                    </Link>
                ) : back ? (
                    <button type='button' onClick={back.onClick} className={backClass}>
                        {chevron}
                        {back.label}
                    </button>
                ) : (
                    <Link to='/' className='flex items-center gap-1.5 text-title font-extrabold tracking-tight'>
                        Tech Fortune Ghana
                        <Star className='size-5 -translate-y-1.5' />
                    </Link>
                )}
            </div>
            {children && <div className='mx-auto max-w-md'>{children}</div>}
        </header>
    );
}
