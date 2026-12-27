import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, CircularProgress } from '@mui/material';
import { toast } from 'react-toastify';
import { useT } from '../i18n/LanguageProvider';
import { usePremium } from './PremiumProvider';
import { buyPackage, loadPackages, managementUrl, PremiumPackage, restorePurchases } from './purchases';

// Kopen, herstellen en beheren in de iPhone-app (alleen als purchasesAvailable()). Apple eist
// bij abonnementen: prijs en looptijd bij de knop, uitleg over automatisch verlengen, links
// naar de voorwaarden en de privacyverklaring, en een knop om aankopen te herstellen.

const KNOWN_PERIODS = ['P1W', 'P1M', 'P3M', 'P6M', 'P1Y'];

const PremiumPurchase = () => {
    const t = useT();
    const { isPremium, source } = usePremium();
    const [packages, setPackages] = useState<PremiumPackage[] | null>(null);
    const [loadError, setLoadError] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);
    const [waiting, setWaiting] = useState(false);

    useEffect(() => {
        if (isPremium) return;
        let cancelled = false;
        loadPackages()
            .then((list) => { if (!cancelled) setPackages(list); })
            .catch((error) => {
                console.error('Aanbod ophalen mislukt:', error);
                if (!cancelled) setLoadError(true);
            });
        return () => { cancelled = true; };
    }, [isPremium]);

    // Zodra de server premium heeft gezet, wacht er niets meer.
    useEffect(() => {
        if (isPremium) setWaiting(false);
    }, [isPremium]);

    const periodLabel = (period: string | null) => {
        if (!period) return t('premium.buy.lifetime');
        return KNOWN_PERIODS.includes(period) ? t(`premium.buy.period.${period}`) : period;
    };

    const buy = async (pkg: PremiumPackage) => {
        setBusy(pkg.id);
        try {
            const result = await buyPackage(pkg.id);
            if (result === 'purchased') toast.success(t('premium.buy.thanks'));
            if (result === 'pending') setWaiting(true);
        } catch (error) {
            console.error('Kopen mislukt:', error);
            toast.error(t('premium.buy.error'));
        } finally {
            setBusy(null);
        }
    };

    const restore = async () => {
        setBusy('restore');
        try {
            const premium = await restorePurchases();
            if (premium === true) toast.success(t('premium.buy.restored'));
            else if (premium === false) toast.info(t('premium.buy.nothingToRestore'));
            else setWaiting(true);
        } catch (error) {
            console.error('Herstellen mislukt:', error);
            toast.error(t('premium.buy.error'));
        } finally {
            setBusy(null);
        }
    };

    const manage = async () => {
        window.open(await managementUrl(), '_blank');
    };

    if (isPremium) {
        // Opzeggen of wijzigen gaat bij Apple; een tester heeft niets te beheren.
        return source === 'revenuecat' ? (
            <Button variant="outlined" onClick={manage} sx={{ alignSelf: 'flex-start', mt: 2 }}>
                {t('premium.buy.manage')}
            </Button>
        ) : null;
    }

    return (
        <div className="premium-buy">
            {waiting && <Alert severity="info">{t('premium.buy.waiting')}</Alert>}
            {loadError && <Alert severity="error">{t('premium.buy.loadError')}</Alert>}
            {!packages && !loadError && <CircularProgress size={24} />}
            {packages?.length === 0 && <Alert severity="info">{t('premium.buy.none')}</Alert>}
            {packages?.map((pkg) => (
                <Button
                    key={pkg.id}
                    variant="contained"
                    onClick={() => buy(pkg)}
                    disabled={!!busy}
                    className="premium-buy-option"
                >
                    {busy === pkg.id ? (
                        <CircularProgress size={22} sx={{ color: 'var(--color-bg)' }} />
                    ) : (
                        <>
                            <span className="premium-buy-title">{pkg.title || t('premium.title')}</span>
                            <span className="premium-buy-price">{pkg.price} {periodLabel(pkg.period)}</span>
                        </>
                    )}
                </Button>
            ))}
            <Button variant="text" onClick={restore} disabled={!!busy} sx={{ alignSelf: 'center' }}>
                {busy === 'restore' ? <CircularProgress size={20} /> : t('premium.buy.restore')}
            </Button>
            <p className="premium-buy-legal">
                {t('premium.buy.legal')}{' '}
                <Link to="/voorwaarden">{t('legal.terms.title')}</Link>
                {' · '}
                <Link to="/privacy">{t('legal.privacy.title')}</Link>
            </p>
        </div>
    );
};

export default PremiumPurchase;
