import type { ButtonHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';

type Variant = 'primary' | 'secondary';

// Fully rounded, Bold Baloo 2. Primary = Coral (one per screen) with Deep Blue text: white on Coral is 2.9:1, too faint.
// Secondary = Deep Blue. Disabled = Warm Grey.
const base = 'inline-flex w-full items-center justify-center gap-2 rounded-full px-6 min-h-14 text-subhead font-bold transition-transform active:scale-[0.98] disabled:active:scale-100';
const variants: Record<Variant, string> = {
    primary: 'bg-coral text-navy disabled:bg-grey disabled:text-white',
    secondary: 'bg-navy text-white disabled:bg-grey',
};

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
    return <button className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function ButtonLink({ to, variant = 'primary', children }: { to: string; variant?: Variant; children: React.ReactNode }) {
    return (
        <Link to={to} className={`${base} ${variants[variant]}`}>
            {children}
        </Link>
    );
}

// Keeps the screen's one primary action under the thumb.
export function ActionBar({ children }: { children: React.ReactNode }) {
    return (
        <div className='fixed inset-x-0 bottom-0 bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-1px_0_var(--brand-grey)]'>
            <div className='mx-auto max-w-md'>{children}</div>
        </div>
    );
}
