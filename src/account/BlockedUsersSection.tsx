import { Button } from '@mui/material';
import { Block } from '@mui/icons-material';
import UserLink from '../UserLink';
import { useBlocked } from '../moderation/BlockedProvider';
import { useT } from '../i18n/LanguageProvider';

// Accountpagina: wie je geblokkeerd hebt, met een knop om dat ongedaan te maken.
const BlockedUsersSection = () => {
    const t = useT();
    const { blockedIds, unblock } = useBlocked();
    const ids = [...blockedIds];

    return (
        <section className="account-section">
            <h2><Block aria-hidden="true" />{t('block.listTitle')}</h2>
            {ids.length === 0 ? (
                <p className="account-note">{t('block.listEmpty')}</p>
            ) : (
                <ul className="blocked-list">
                    {ids.map((id) => (
                        <li key={id}>
                            <UserLink userId={id} />
                            <Button size="small" variant="outlined" onClick={() => unblock(id)}>{t('block.unblock')}</Button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
};

export default BlockedUsersSection;
