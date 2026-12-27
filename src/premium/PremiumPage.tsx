import { Link } from 'react-router-dom';
import { useIntl } from 'react-intl';
import { Chip, CircularProgress } from '@mui/material';
import { ArrowBack, LockOpenOutlined, WorkspacePremiumOutlined } from '@mui/icons-material';
import { useT } from '../i18n/LanguageProvider';
import { BASIC_SHAPE_TYPES, isPremiumShape, PALETTE_SHAPE_TYPES } from '../shapeTypes';
import ShapeIcon from '../ShapeIcon';
import { usePremium } from './PremiumProvider';
import { FREE_DESIGN_LIMIT } from './limits';
import PremiumBenefits from './PremiumBenefits';
import PremiumPurchase from './PremiumPurchase';
import { purchasesAvailable } from './purchases';

// /premium: wat gratis is, wat premium je geeft, en je eigen status. Kopen kan in de iPhone-app
// (PremiumPurchase); testers krijgen premium van de beheerder (zie README, "Een tester premium
// geven").
const PremiumPage = () => {
    const t = useT();
    const intl = useIntl();
    const { loading, isPremium, source, until, willRenew, designCount } = usePremium();
    const canBuy = purchasesAvailable();
    const premiumShapes = PALETTE_SHAPE_TYPES.filter(isPremiumShape);
    const basicShapes = PALETTE_SHAPE_TYPES.filter((type) => BASIC_SHAPE_TYPES.includes(type));

    return (
        <div className="account-page premium-page">
            <Link to="/account" className="account-back-link">
                <ArrowBack fontSize="small" />
                {t('account.backToSettings')}
            </Link>
            <h1 className="account-title">{t('premium.title')}</h1>

            <section className="account-section premium-status">
                <h2><WorkspacePremiumOutlined aria-hidden="true" />{t('premium.status.title')}</h2>
                {loading ? (
                    <CircularProgress size={24} />
                ) : isPremium ? (
                    <>
                        <Chip
                            icon={<LockOpenOutlined />}
                            label={t(source === 'tester' ? 'premium.status.tester' : 'premium.status.premium')}
                            color="success"
                            variant="outlined"
                        />
                        {until && (
                            <p className="account-note">
                                {t(willRenew ? 'premium.status.renews' : 'premium.status.until', { date: intl.formatDate(until, { day: 'numeric', month: 'long', year: 'numeric' }) })}
                            </p>
                        )}
                        <p className="account-note">{t('premium.status.thanks')}</p>
                        {canBuy && <PremiumPurchase />}
                    </>
                ) : (
                    <>
                        <Chip label={t('premium.status.free')} variant="outlined" />
                        <p className="account-note">{t('premium.usage', { count: designCount, limit: FREE_DESIGN_LIMIT })}</p>
                    </>
                )}
            </section>

            <section className="account-section">
                <h2>{t('premium.what.title')}</h2>
                <PremiumBenefits />
                <div className="premium-shapes">
                    {premiumShapes.map((type) => (
                        <div key={type} className="premium-shape" title={t(`shapes.${type}`)}>
                            <span className="premium-shape-icon"><ShapeIcon type={type} /></span>
                            <span>{t(`shapes.${type}`)}</span>
                        </div>
                    ))}
                </div>
                {!isPremium && (canBuy ? <PremiumPurchase /> : <p className="premium-soon">{t('premium.soon')}</p>)}
            </section>

            <section className="account-section">
                <h2>{t('premium.free.title')}</h2>
                <ul className="premium-free-list">
                    <li>{t('premium.free.browse')}</li>
                    <li>{t('premium.free.designs', { limit: FREE_DESIGN_LIMIT })}</li>
                    <li>{t('premium.free.shapes', { shapes: basicShapes.map((type) => t(`shapes.${type}`).toLowerCase()).join(', ') })}</li>
                    <li>{t('premium.free.social')}</li>
                </ul>
            </section>
        </div>
    );
};

export default PremiumPage;
