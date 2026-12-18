import { useState } from 'react';
import { Button } from '@mui/material';
import { LockOutlined } from '@mui/icons-material';
import { useT } from '../i18n/LanguageProvider';
import PremiumDialog from './PremiumDialog';

// Over het canvas in de editor, zolang er premium-vormen zijn die je zonder premium uitprobeert:
// die worden niet opgeslagen (zie useEditorState).
const PremiumTryBanner = ({ count }: { count: number }) => {
    const t = useT();
    const [open, setOpen] = useState(false);
    if (count === 0) return null;
    return (
        <>
            <div className="premium-try-banner" role="status">
                <LockOutlined fontSize="small" aria-hidden="true" />
                <span>{t('premium.try.banner', { count })}</span>
                <Button size="small" variant="contained" onClick={() => setOpen(true)}>{t('premium.try.more')}</Button>
            </div>
            <PremiumDialog reason={open ? 'shape' : null} onClose={() => setOpen(false)} />
        </>
    );
};

export default PremiumTryBanner;
