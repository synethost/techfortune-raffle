const cedis = new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function formatCedis(amount: number): string {
    return cedis.format(amount);
}

const drawDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Accra' });

export function formatDrawDate(iso: string): string {
    return drawDate.format(new Date(iso));
}

export function countdownParts(ms: number): { days: number; hours: number; minutes: number; seconds: number } {
    const total = Math.max(0, Math.floor(ms / 1000));
    return {
        days: Math.floor(total / 86400),
        hours: Math.floor((total % 86400) / 3600),
        minutes: Math.floor((total % 3600) / 60),
        seconds: total % 60,
    };
}

/** Ghana mobile number, local (024 123 4567) or international (+233 24 123 4567). Returns 0XXXXXXXXX or null. */
export function normaliseGhanaPhone(input: string): string | null {
    const digits = input.replace(/[^\d+]/g, '');
    const local = digits.startsWith('+233') ? `0${digits.slice(4)}` : digits.startsWith('233') ? `0${digits.slice(3)}` : digits;
    return /^0[235]\d{8}$/.test(local) ? local : null;
}
