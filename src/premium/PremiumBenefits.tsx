import { Check } from '@mui/icons-material';
import { useT } from '../i18n/LanguageProvider';

// Wat premium je geeft (in de dialoog en op de premiumpagina).
const BENEFITS = ['premium.benefit.designs', 'premium.benefit.shapes', 'premium.benefit.copy'];

const PremiumBenefits = () => {
    const t = useT();
    return (
        <ul className="premium-benefits">
            {BENEFITS.map((key) => (
                <li key={key}><Check aria-hidden="true" />{t(key)}</li>
            ))}
        </ul>
    );
};

export default PremiumBenefits;
