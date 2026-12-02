import stitchifyMark from './assets/stitchify-mark.png';

// Generieke "geen afbeelding" placeholder in de stijl van de app: het Stitchify-bolletje (logo
// zonder tekst) klein en vervaagd op de zachte accentkleur, zodat duidelijk is dat er nog
// geen echte afbeelding is. Met label staat er een kort tekstje onder, bv. "Nog geen vormen".
// Niet gebruiken als laadindicator: daarvoor is een Skeleton (zie DesignSnapshot).
const ImagePlaceholder = ({ className, label }: { className?: string; label?: string }) => (
    <div
        className={className}
        style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            backgroundColor: 'var(--color-accent-soft)',
        }}
    >
        <img
            src={stitchifyMark}
            alt=""
            aria-hidden="true"
            draggable={false}
            style={{ width: '32%', maxWidth: 96, height: 'auto', objectFit: 'contain', opacity: 0.35, filter: 'grayscale(0.7)' }}
        />
        {label && (
            <span style={{ fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--color-secondary)', opacity: 0.8 }}>
                {label}
            </span>
        )}
    </div>
);

export default ImagePlaceholder;
