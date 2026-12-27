import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@mui/material';
import { ArrowBack, BugReportOutlined, MailOutline } from '@mui/icons-material';
import { useAuth } from '../auth/AuthProvider';
import { useT } from '../i18n/LanguageProvider';
import LanguageSelect from '../i18n/LanguageSelect';
import stitchifyLogo from '../assets/stitchify-logo.png';
import { LEGAL_CONTACT } from '../legal/legalContent';
import BugReportDialog from './BugReportDialog';

// Veelgestelde vragen op /support, in deze volgorde (support.faq.<id>.q / .a).
const FAQ = ['bug', 'premium', 'cancel', 'restore', 'password', 'delete', 'report'];

// /support: hulp en contact. Openbaar (ook zonder account), want de App Store vraagt een
// Support-URL. Ingelogd kun je hier ook meteen een bug melden.
const SupportPage = () => {
    const { user } = useAuth();
    const t = useT();
    const [bugOpen, setBugOpen] = useState(false);

    return (
        <div className="legal-page">
            {!user && (
                <header className="legal-header">
                    <Link to="/" aria-label="Stitchify"><img src={stitchifyLogo} alt="Stitchify" className="legal-logo" /></Link>
                    <LanguageSelect variant="dark" />
                </header>
            )}
            <article className="legal-card">
                <Link to={user ? '/account' : '/'} className="account-back-link">
                    <ArrowBack fontSize="small" />
                    {t(user ? 'legal.backToAccount' : 'legal.backToLogin')}
                </Link>
                <h1>{t('support.title')}</h1>
                <p>{t('support.intro')}</p>
                <div className="support-actions">
                    {user && (
                        <Button variant="contained" startIcon={<BugReportOutlined />} onClick={() => setBugOpen(true)}>
                            {t('bug.open')}
                        </Button>
                    )}
                    <Button variant="outlined" startIcon={<MailOutline />} href={`mailto:${LEGAL_CONTACT.email}?subject=Stitchify`}>
                        {t('support.mail')}
                    </Button>
                </div>
                {FAQ.map((id) => (
                    <section key={id}>
                        <h2>{t(`support.faq.${id}.q`)}</h2>
                        <p>{t(`support.faq.${id}.a`)}</p>
                    </section>
                ))}
                <p className="legal-contact">
                    <Link to="/privacy">{t('legal.privacy.title')}</Link>
                    {' · '}
                    <Link to="/voorwaarden">{t('legal.terms.title')}</Link>
                    {' · '}
                    <a href={`mailto:${LEGAL_CONTACT.email}`}>{LEGAL_CONTACT.email}</a>
                </p>
            </article>
            {user && <BugReportDialog open={bugOpen} onClose={() => setBugOpen(false)} />}
        </div>
    );
};

export default SupportPage;
