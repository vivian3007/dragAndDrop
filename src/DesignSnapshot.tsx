import { useEffect, useRef, useState } from 'react';
import { Skeleton } from '@mui/material';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase-config.js';
import ImagePlaceholder from './ImagePlaceholder.tsx';
import { useT } from './i18n/LanguageProvider';

type Status = 'loading' | 'ready' | 'empty' | 'error';

// Afbeelding voor een ontwerp zonder foto: een snapshot van de 3D-vormen. Zolang die nog
// gemaakt wordt een rustig laadvlak (geen logo, dat zou even oplichten en dan verspringen);
// heeft het ontwerp nog geen vormen, dan de placeholder met "Nog geen vormen". Pas zodra
// de kaart in beeld komt worden de vormen opgehaald en wordt er getekend, zodat een lange
// lijst niet in één keer tientallen queries en renders afvuurt.
const DesignSnapshot = ({ amigurumiId, alt, className }: { amigurumiId: string; alt: string; className?: string }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [isVisible, setIsVisible] = useState(false);
    const [src, setSrc] = useState<string | null>(null);
    const [status, setStatus] = useState<Status>('loading');
    const t = useT();

    useEffect(() => {
        const element = containerRef.current;
        if (!element) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true);
                    observer.disconnect();
                }
            },
            { rootMargin: '200px' },
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!isVisible) return;
        let cancelled = false;
        (async () => {
            const snapshot = await getDocs(query(collection(db, 'shapes'), where('amigurumi_id', '==', amigurumiId)));
            const shapes = snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as Shape[];
            if (shapes.length === 0) {
                if (!cancelled) setStatus('empty');
                return;
            }
            const { renderDesignSnapshot } = await import('./designSnapshot');
            const image = await renderDesignSnapshot(amigurumiId, shapes);
            if (!cancelled) {
                setSrc(image);
                setStatus('ready');
            }
        })().catch((error) => {
            console.error('Fout bij maken van ontwerp-snapshot:', error);
            if (!cancelled) setStatus('error');
        });
        return () => {
            cancelled = true;
        };
    }, [isVisible, amigurumiId]);

    return (
        <div ref={containerRef} className="design-snapshot">
            {status === 'ready' && src ? (
                <img src={src} alt={alt} className={`${className ?? ''} design-snapshot-image`} />
            ) : status === 'loading' ? (
                <Skeleton
                    variant="rectangular"
                    animation="wave"
                    className={className}
                    sx={{ bgcolor: 'var(--color-accent-soft)', height: 'auto' }}
                    aria-busy="true"
                />
            ) : (
                <ImagePlaceholder className={className} label={status === 'empty' ? t('card.noShapes') : undefined} />
            )}
        </div>
    );
};

export default DesignSnapshot;
