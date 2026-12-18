import { useState } from 'react';
import { Button } from '@mui/material';
import { Add, LockOutlined } from '@mui/icons-material';
import NewPattern from './NewPattern.tsx';
import { useT } from './i18n/LanguageProvider';
import { usePremium } from './premium/PremiumProvider';
import { FREE_DESIGN_LIMIT } from './premium/limits';
import PremiumDialog from './premium/PremiumDialog';

// "Nieuw patroon" met het formulier erachter; staat in de filterbalk van Home en Mijn patronen.
// Zonder premium op het maximum aantal ontwerpen: uitleg over premium in plaats van het
// formulier. `showUsage`: ernaast hoeveel van je gratis ontwerpen je gebruikt (Mijn patronen).
const NewPatternButton = ({ showUsage = false }: { showUsage?: boolean }) => {
    const t = useT();
    const [open, setOpen] = useState(false);
    const [limitOpen, setLimitOpen] = useState(false);
    const { loading, isPremium, canCreateDesign, designCount } = usePremium();
    return (
        <>
            {showUsage && !loading && !isPremium && (
                <span className="design-usage">{t('premium.usage', { count: designCount, limit: FREE_DESIGN_LIMIT })}</span>
            )}
            <Button
                type="button"
                variant="contained"
                color="primary"
                startIcon={canCreateDesign ? <Add /> : <LockOutlined />}
                sx={{ paddingY: 1 }}
                onClick={() => (canCreateDesign ? setOpen(true) : setLimitOpen(true))}
            >
                {t('patterns.new')}
            </Button>
            <NewPattern open={open} onClose={() => setOpen(false)} />
            <PremiumDialog reason={limitOpen ? 'limit' : null} onClose={() => setLimitOpen(false)} />
        </>
    );
};

export default NewPatternButton;
