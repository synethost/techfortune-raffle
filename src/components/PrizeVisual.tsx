import type { Raffle } from '../data/types';
import { Star } from './Star';

// A real prize photo when there is one; otherwise a brand graphic, never a stand-in photo.
export function PrizeVisual({ raffle, className = '' }: { raffle: Raffle; className?: string }) {
    if (raffle.imageUrl) {
        return <img src={raffle.imageUrl} alt={raffle.prize} className={`w-full object-cover ${className}`} loading='lazy' />;
    }
    return (
        <div className={`flex items-center justify-center bg-navy ${className}`} role='img' aria-label={raffle.prize}>
            <div className='relative'>
                <Star className='size-16' />
                <Star className='absolute -right-7 -top-3 size-6' />
                <Star className='absolute -left-6 bottom-0 size-4' />
            </div>
        </div>
    );
}
