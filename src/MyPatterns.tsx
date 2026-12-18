import { Typography } from '@mui/material';
import { PaletteOutlined } from '@mui/icons-material';
import { collection, query, where } from 'firebase/firestore';
import { useCollection } from 'react-firebase-hooks/firestore';
import { db } from '../firebase-config.js';
import { useAuth } from './auth/AuthProvider';
import NewPatternButton from './NewPatternButton.tsx';
import PatternBrowser from './PatternBrowser.tsx';
import { useT } from './i18n/LanguageProvider';

const newPatternAction = <NewPatternButton showUsage />;

// Je eigen ontwerpen, met de knop om een nieuw patroon te beginnen.
const MyPatterns = () => {
    const loggedInUser = useAuth().user?.uid;
    const t = useT();

    const [snapshot, loading, error] = useCollection(
        loggedInUser ? query(collection(db, 'amigurumi'), where('user_id', '==', loggedInUser)) : null
    );
    const amigurumis = snapshot
        ? (snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Amigurumi[])
        : [];

    if (!loggedInUser) {
        return <Typography>{t('patterns.loginRequired')}</Typography>;
    }

    return (
        <PatternBrowser
            amigurumis={amigurumis}
            loading={loading}
            error={error}
            actions={newPatternAction}
            emptyMessage={t('patterns.empty')}
            emptyIcon={<PaletteOutlined />}
            showOwner={false}
        />
    );
};

export default MyPatterns;
