import { AppHeader } from '../components/AppHeader';
import { ButtonLink } from '../components/Button';

export function NotFound({ message = "This draw doesn't exist or has been removed." }: { message?: string }) {
    return (
        <>
            <AppHeader back={{ to: '/', label: 'All draws' }} />
            <main className='mx-auto max-w-md px-4 py-8'>
                <h1 className='text-title font-bold'>Draw not found</h1>
                <p className='mt-1 text-body'>{message}</p>
                <div className='mt-6'>
                    <ButtonLink to='/' variant='secondary'>
                        See all draws
                    </ButtonLink>
                </div>
            </main>
        </>
    );
}
