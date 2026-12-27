import { useState } from 'react';
import { Alert, Button, Checkbox, CircularProgress, DialogContent, FormControlLabel, TextField, Typography } from '@mui/material';
import { DeleteForeverOutlined } from '@mui/icons-material';
import AppDialog from '../AppDialog';
import { logOut, useAuth } from '../auth/AuthProvider';
import { authErrorKey, errorCode } from '../auth/authErrors';
import { useT } from '../i18n/LanguageProvider';
import { deleteAccount } from './deleteAccount';
import { usePremium } from '../premium/PremiumProvider';

// Onderaan de accountpagina: je account en alles wat erbij hoort definitief verwijderen
// (verplicht voor de app stores, en een recht onder de AVG). Vraagt om je wachtwoord en een
// vinkje, zodat het niet per ongeluk gebeurt.
const DeleteAccountSection = () => {
    const t = useT();
    const { user, username } = useAuth();
    // Een abonnement bij Apple stopt niet als je je account verwijdert: dat zeg je daar op.
    const { source, willRenew } = usePremium();
    const hasSubscription = source === 'revenuecat' && willRenew;
    const [open, setOpen] = useState(false);
    const [password, setPassword] = useState('');
    const [confirmed, setConfirmed] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!user) return null;

    const close = () => {
        if (deleting) return;
        setOpen(false);
        setPassword('');
        setConfirmed(false);
        setError(null);
    };

    const handleDelete = async (e: React.FormEvent) => {
        e.preventDefault();
        setDeleting(true);
        setError(null);
        try {
            await deleteAccount(user, password, username);
            // Account is weg; logOut ruimt de lokale cache op en gaat naar het inlogscherm.
            await logOut();
        } catch (err) {
            console.error('Account verwijderen mislukt:', err);
            const code = errorCode(err);
            setError(code?.startsWith('auth/') ? authErrorKey(code, 'account') : 'account.delete.error');
            setDeleting(false);
        }
    };

    return (
        <section className="account-section account-section--danger">
            <h2><DeleteForeverOutlined aria-hidden="true" />{t('account.delete.title')}</h2>
            <p className="account-note">{t('account.delete.note')}</p>
            <Button
                variant="outlined"
                color="error"
                startIcon={<DeleteForeverOutlined />}
                onClick={() => setOpen(true)}
                sx={{ alignSelf: 'flex-start', mt: 2 }}
            >
                {t('account.delete.button')}
            </Button>

            <AppDialog open={open} onClose={close} maxWidth="xs">
                <DialogContent sx={{ padding: 4 }}>
                    <Typography variant="h5" gutterBottom sx={{ pr: 4 }}>{t('account.delete.title')}</Typography>
                    <Typography sx={{ mb: 1 }}>{t('account.delete.intro')}</Typography>
                    <ul className="account-delete-list">
                        <li>{t('account.delete.item.designs')}</li>
                        <li>{t('account.delete.item.photos')}</li>
                        <li>{t('account.delete.item.social')}</li>
                        <li>{t('account.delete.item.account')}</li>
                    </ul>
                    <Typography sx={{ mb: 2, fontSize: 'var(--fs-sm)', opacity: 0.85 }}>{t('account.delete.stays')}</Typography>
                    {hasSubscription && <Alert severity="warning" sx={{ mb: 2 }}>{t('account.delete.subscription')}</Alert>}
                    <form onSubmit={handleDelete} className="account-form account-form--stacked">
                        <input type="email" name="username" autoComplete="username" value={user.email ?? ''} readOnly hidden />
                        <TextField
                            label={t('account.currentPassword')}
                            type="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            fullWidth
                        />
                        <FormControlLabel
                            control={<Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />}
                            label={t('account.delete.confirm')}
                        />
                        {error && <Alert severity="error">{t(error)}</Alert>}
                        <Button
                            type="submit"
                            variant="contained"
                            color="error"
                            disabled={!password || !confirmed || deleting}
                            sx={{ alignSelf: 'flex-start' }}
                        >
                            {deleting ? <CircularProgress size={20} sx={{ color: 'var(--color-bg)' }} /> : t('account.delete.submit')}
                        </Button>
                    </form>
                </DialogContent>
            </AppDialog>
        </section>
    );
};

export default DeleteAccountSection;
