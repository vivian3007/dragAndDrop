import { useState } from 'react';
import { Button } from '@mui/material';
import { Add } from '@mui/icons-material';
import NewPattern from './NewPattern.tsx';
import { useT } from './i18n/LanguageProvider';

// "Nieuw patroon" met het formulier erachter; staat in de filterbalk van Home en Mijn patronen.
const NewPatternButton = () => {
    const t = useT();
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button
                type="button"
                variant="contained"
                color="primary"
                startIcon={<Add />}
                sx={{ paddingY: 1 }}
                onClick={() => setOpen(true)}
            >
                {t('patterns.new')}
            </Button>
            <NewPattern open={open} onClose={() => setOpen(false)} />
        </>
    );
};

export default NewPatternButton;
