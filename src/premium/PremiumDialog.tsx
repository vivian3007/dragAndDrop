import { Link } from 'react-router-dom';
import { Button, DialogContent, Typography } from '@mui/material';
import { WorkspacePremiumOutlined } from '@mui/icons-material';
import AppDialog from '../AppDialog';
import { useT } from '../i18n/LanguageProvider';
import { FREE_DESIGN_LIMIT } from './limits';
import PremiumBenefits from './PremiumBenefits';

// Waarom de dialoog opent: je zit aan het maximum aantal ontwerpen, je probeert een
// premium-vorm uit, of het ontwerp dat je wilt kopiëren heeft premium-vormen.
export type PremiumReason = 'limit' | 'shape' | 'copy';

const PremiumDialog = ({ reason, onClose }: { reason: PremiumReason | null; onClose: () => void }) => {
    const t = useT();
    return (
        <AppDialog open={reason !== null} onClose={onClose} maxWidth="xs">
            <DialogContent sx={{ padding: 4 }}>
                <Typography variant="h5" gutterBottom sx={{ pr: 4, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <WorkspacePremiumOutlined sx={{ color: 'var(--color-secondary)' }} />
                    {t(`premium.dialog.title.${reason ?? 'limit'}`)}
                </Typography>
                <Typography sx={{ mb: 2 }}>
                    {t(`premium.dialog.text.${reason ?? 'limit'}`, { limit: FREE_DESIGN_LIMIT })}
                </Typography>
                <PremiumBenefits />
                <div className="premium-dialog-actions">
                    <Button component={Link} to="/premium" variant="contained" onClick={onClose}>
                        {t('premium.dialog.more')}
                    </Button>
                    <Button variant="outlined" onClick={onClose}>{t('premium.dialog.close')}</Button>
                </div>
            </DialogContent>
        </AppDialog>
    );
};

export default PremiumDialog;
