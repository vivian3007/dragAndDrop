import { Link } from 'react-router-dom';
import { useIntl } from 'react-intl';
import { ArrowBack } from '@mui/icons-material';
import { useAuth } from '../auth/AuthProvider';
import { useLanguage, useT } from '../i18n/LanguageProvider';
import LanguageSelect from '../i18n/LanguageSelect';
import stitchifyLogo from '../assets/stitchify-logo.png';
import { LEGAL_CONTACT, LEGAL_CONTENT, LEGAL_UPDATED } from './legalContent';

// Privacyverklaring en gebruiksvoorwaarden. Openbaar (ook zonder account): de app stores
// vragen er een link naar, en je moet ze kunnen lezen vóór je registreert.
const LegalPage = ({ kind }: { kind: 'privacy' | 'terms' }) => {
    const { locale } = useLanguage();
    const { user } = useAuth();
    const intl = useIntl();
    const t = useT();
    const content = (LEGAL_CONTENT[locale] ?? LEGAL_CONTENT.en)[kind];
    const updated = intl.formatDate(new Date(LEGAL_UPDATED), { day: 'numeric', month: 'long', year: 'numeric' });

    return (
        <div className="legal-page">
            {/* Zonder account is er geen navigatiebalk: eigen kop met logo en taalkeuze. */}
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
                <h1>{content.title}</h1>
                <p className="legal-updated">{t('legal.updated', { date: updated })}</p>
                <p>{content.intro}</p>
                {content.sections.map((section) => (
                    <section key={section.heading}>
                        <h2>{section.heading}</h2>
                        {section.blocks.map((block, i) =>
                            Array.isArray(block) ? (
                                <ul key={i}>{block.map((item) => <li key={item}>{item}</li>)}</ul>
                            ) : (
                                <p key={i}>{block}</p>
                            )
                        )}
                    </section>
                ))}
                <p className="legal-contact">
                    <a href={`mailto:${LEGAL_CONTACT.email}`}>{LEGAL_CONTACT.email}</a>
                </p>
            </article>
        </div>
    );
};

export default LegalPage;
