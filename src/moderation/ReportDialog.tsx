import { useState } from 'react';
import {
    Alert, Button, CircularProgress, DialogContent, FormControlLabel, Radio, RadioGroup, TextField, Typography,
} from '@mui/material';
import { FlagOutlined } from '@mui/icons-material';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { toast } from 'react-toastify';
import { db } from '../../firebase-config.js';
import AppDialog from '../AppDialog';
import { useAuth } from '../auth/AuthProvider';
import { useT } from '../i18n/LanguageProvider';

export type ReportTarget = {
    type: 'design' | 'make' | 'user';
    // Id van het ontwerp, de foto of (bij een gebruiker) de uid.
    targetId: string;
    // Van wie de inhoud is.
    targetUserId: string;
};

const REASONS = ['inappropriate', 'spam', 'copyright', 'harassment', 'other'] as const;
type Reason = typeof REASONS[number];

// Melden van ongepaste inhoud. De melding komt in de collectie `reports`, die alleen de
// beheerder in de Firebase-console kan lezen (zie README, "Meldingen afhandelen").
const ReportDialog = ({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) => {
    const t = useT();
    const uid = useAuth().user?.uid;
    const [reason, setReason] = useState<Reason | ''>('');
    const [details, setDetails] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState(false);

    const close = () => {
        if (sending) return;
        setReason('');
        setDetails('');
        setError(false);
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!target || !uid || !reason) return;
        setSending(true);
        setError(false);
        try {
            await addDoc(collection(db, 'reports'), {
                ...target,
                reason,
                details: details.trim().slice(0, 1000),
                reporterUid: uid,
                createdAt: serverTimestamp(),
            });
            toast.success(t('report.sent'));
            setSending(false);
            close();
        } catch (err) {
            console.error('Fout bij melden:', err);
            setError(true);
            setSending(false);
        }
    };

    return (
        <AppDialog open={!!target} onClose={close} maxWidth="xs">
            <DialogContent sx={{ p: 4 }}>
                <Typography variant="h5" gutterBottom sx={{ pr: 4, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <FlagOutlined aria-hidden="true" />
                    {t(`report.title.${target?.type ?? 'design'}`)}
                </Typography>
                <Typography sx={{ mb: 2, fontSize: 'var(--fs-sm)' }}>{t('report.intro')}</Typography>
                <form onSubmit={handleSubmit}>
                    <RadioGroup value={reason} onChange={(e) => setReason(e.target.value as Reason)} aria-label={t('report.reasonLabel')}>
                        {REASONS.map((value) => (
                            <FormControlLabel key={value} value={value} control={<Radio size="small" />} label={t(`report.reason.${value}`)} />
                        ))}
                    </RadioGroup>
                    <TextField
                        label={t('report.details')}
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        multiline
                        minRows={2}
                        fullWidth
                        inputProps={{ maxLength: 1000 }}
                        sx={{ mt: 2 }}
                    />
                    {error && <Alert severity="error" sx={{ mt: 2 }}>{t('report.error')}</Alert>}
                    <Button type="submit" variant="contained" fullWidth disabled={!reason || sending} sx={{ mt: 2, py: 1.25 }}>
                        {sending ? <CircularProgress size={22} sx={{ color: 'var(--color-bg)' }} /> : t('report.submit')}
                    </Button>
                </form>
            </DialogContent>
        </AppDialog>
    );
};

export default ReportDialog;
