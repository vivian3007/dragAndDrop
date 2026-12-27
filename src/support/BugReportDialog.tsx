import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, Button, Checkbox, CircularProgress, DialogContent, FormControlLabel, TextField, Typography } from '@mui/material';
import { BugReportOutlined } from '@mui/icons-material';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { toast } from 'react-toastify';
import { db } from '../../firebase-config.js';
import AppDialog from '../AppDialog';
import { useAuth } from '../auth/AuthProvider';
import { useLanguage, useT } from '../i18n/LanguageProvider';
import { BUG_DESCRIPTION_MAX, bugReportContext } from './bugReport';
import { apiPost } from '../api';

// Een bug melden. Komt in de collectie `bugReports`, die alleen de beheerder in de
// Firebase-console kan lezen (zie README, "Bugmeldingen"). Daarna mailt de Worker hem naar de
// beheerder; lukt dat niet, dan staat de melding er toch.
const BugReportDialog = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
    const t = useT();
    const { locale } = useLanguage();
    const { pathname } = useLocation();
    const uid = useAuth().user?.uid;
    const [description, setDescription] = useState('');
    const [contactOk, setContactOk] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState(false);

    const close = () => {
        if (sending) return;
        setDescription('');
        setContactOk(true);
        setError(false);
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!uid || !description.trim()) return;
        setSending(true);
        setError(false);
        try {
            const ref = await addDoc(collection(db, 'bugReports'), {
                description: description.trim().slice(0, BUG_DESCRIPTION_MAX),
                contactOk,
                ...bugReportContext(pathname, locale),
                reporterUid: uid,
                createdAt: serverTimestamp(),
            });
            apiPost('/bug-report/notify', { id: ref.id }).catch((err) => console.error('Bugmelding mailen mislukt:', err));
            toast.success(t('bug.sent'));
            setSending(false);
            close();
        } catch (err) {
            console.error('Fout bij bug melden:', err);
            setError(true);
            setSending(false);
        }
    };

    return (
        <AppDialog open={open} onClose={close} maxWidth="xs">
            <DialogContent sx={{ p: 4 }}>
                <Typography variant="h5" gutterBottom sx={{ pr: 4, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <BugReportOutlined aria-hidden="true" />
                    {t('bug.title')}
                </Typography>
                <Typography sx={{ mb: 2, fontSize: 'var(--fs-sm)' }}>{t('bug.intro')}</Typography>
                <form onSubmit={handleSubmit}>
                    <TextField
                        label={t('bug.description')}
                        placeholder={t('bug.placeholder')}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        multiline
                        minRows={4}
                        fullWidth
                        required
                        autoFocus
                        inputProps={{ maxLength: BUG_DESCRIPTION_MAX }}
                    />
                    <FormControlLabel
                        control={<Checkbox checked={contactOk} onChange={(e) => setContactOk(e.target.checked)} />}
                        label={t('bug.contactOk')}
                        sx={{ mt: 1 }}
                    />
                    <Typography sx={{ mt: 1, fontSize: 'var(--fs-xs)', opacity: 0.75 }}>{t('bug.included')}</Typography>
                    {error && <Alert severity="error" sx={{ mt: 2 }}>{t('bug.error')}</Alert>}
                    <Button type="submit" variant="contained" fullWidth disabled={!description.trim() || sending} sx={{ mt: 2, py: 1.25 }}>
                        {sending ? <CircularProgress size={22} sx={{ color: 'var(--color-bg)' }} /> : t('bug.submit')}
                    </Button>
                </form>
            </DialogContent>
        </AppDialog>
    );
};

export default BugReportDialog;
