// The brand's gold star. Decorative unless given a label.
export function Star({ className = '', label, style }: { className?: string; label?: string; style?: React.CSSProperties }) {
    return (
        <svg viewBox='0 0 24 24' style={style} className={`fill-gold ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
            <path d='M12 1.8l2.9 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.3 5.7 21l1.6-7.1L1.9 9.1l7.2-.7z' strokeLinejoin='round' />
        </svg>
    );
}
