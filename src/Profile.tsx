import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Avatar, Box, Button, IconButton, ListItemIcon, Menu, MenuItem, Skeleton, Typography } from '@mui/material';
import { Block, Check, ErrorOutline, FlagOutlined, MoreHoriz, PersonAdd, PersonOffOutlined, PersonRemove, PhotoCameraOutlined, Settings, ViewInArOutlined } from '@mui/icons-material';
import { collection, doc, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { useCollection } from 'react-firebase-hooks/firestore';
import { db } from '../firebase-config.js';
import { useAuth } from './auth/AuthProvider';
import AmigurumiCard from './AmigurumiCard.tsx';
import MasonryGrid from './MasonryGrid.tsx';
import PatternDetail from './PatternDetail.tsx';
import EmptyState from './EmptyState.tsx';
import { MakeGrid, useMakes } from './Makes.tsx';
import { CardGridSkeleton, ProfileHeaderSkeleton } from './Skeletons.tsx';
import { useResponsiveMinColumns } from './useResponsiveMinColumns.ts';
import { lookupUidByUsername } from './users/usernames';
import { useT } from './i18n/LanguageProvider';
import { useFollowCounts, useFollowing } from './follows/FollowingProvider';
import { timestampMillis } from './timestamps.ts';
import ReportDialog, { ReportTarget } from './moderation/ReportDialog.tsx';
import { useBlocked } from './moderation/BlockedProvider.tsx';

// Openbaar profiel, op gebruikersnaam (/profile/:username). Ontwerpen en foto's slaan hun
// eigenaar op als uid; dat zoeken we hier bij de naam op.
const Profile = () => {
    const { username = '' } = useParams();
    const t = useT();
    const [uid, setUid] = useState<string | null | undefined>(undefined);

    useEffect(() => {
        setUid(undefined);
        lookupUidByUsername(username)
            .then(setUid)
            .catch((err) => {
                console.error('Fout bij ophalen van profiel:', err);
                setUid(null);
            });
    }, [username]);

    if (uid === undefined) {
        return (
            <div className="my-pattern profile-page">
                <ProfileHeaderSkeleton />
                <h2 className="profile-section-title">{t('profile.designs')}</h2>
                <CardGridSkeleton className="my-pattern-container" count={3} />
            </div>
        );
    }
    if (!uid) {
        return (
            <div className="my-pattern">
                <EmptyState icon={<PersonOffOutlined />}>{t('profile.notFound', { username })}</EmptyState>
            </div>
        );
    }
    return <ProfileContent key={uid} userId={uid} username={username} />;
};

// Volgen/ontvolgen. "Volgend" wordt bij hover "Ontvolgen", zodat duidelijk is wat een klik doet.
const FollowButton = ({ userId }: { userId: string }) => {
    const t = useT();
    const { followingIds, loaded, toggleFollow } = useFollowing();
    const [hover, setHover] = useState(false);
    const [busy, setBusy] = useState(false);
    const following = followingIds.has(userId);

    const handleClick = async () => {
        setBusy(true);
        await toggleFollow(userId);
        setBusy(false);
    };

    return (
        <Button
            variant={following ? 'outlined' : 'contained'}
            startIcon={following ? (hover ? <PersonRemove /> : <Check />) : <PersonAdd />}
            onClick={handleClick}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            disabled={!loaded || busy}
            aria-pressed={following}
            sx={{ minWidth: 130 }}
        >
            {following ? t(hover ? 'follow.unfollow' : 'follow.following') : t('follow.follow')}
        </Button>
    );
};

// ⋯ naast Volgen op andermans profiel: gebruiker melden of blokkeren.
const ProfileMoreMenu = ({ userId }: { userId: string }) => {
    const t = useT();
    const { blockedIds, block } = useBlocked();
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
    return (
        <>
            <IconButton
                onClick={(e) => setAnchor(e.currentTarget)}
                aria-label={t('detail.more')}
                title={t('detail.more')}
                aria-haspopup="menu"
                aria-expanded={Boolean(anchor)}
            >
                <MoreHoriz />
            </IconButton>
            <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
                <MenuItem onClick={() => {
                    setAnchor(null);
                    setReportTarget({ type: 'user', targetId: userId, targetUserId: userId });
                }}>
                    <ListItemIcon><FlagOutlined fontSize="small" /></ListItemIcon>
                    {t('report.title.user')}
                </MenuItem>
                {!blockedIds.has(userId) && (
                    <MenuItem
                        onClick={() => {
                            setAnchor(null);
                            if (window.confirm(t('block.confirm'))) block(userId);
                        }}
                        sx={{ color: 'var(--color-danger)' }}
                    >
                        <ListItemIcon><Block fontSize="small" sx={{ color: 'var(--color-danger)' }} /></ListItemIcon>
                        {t('block.block')}
                    </MenuItem>
                )}
            </Menu>
            <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />
        </>
    );
};

// Inhoud van het profiel. `userId` is het uid waarmee ontwerpen/foto's zijn opgeslagen.
const ProfileContent = ({ userId, username }: { userId: string; username: string }) => {
    const navigate = useNavigate();
    const t = useT();
    const minColumns = useResponsiveMinColumns();
    const isOwnProfile = useAuth().user?.uid === userId;

    const [selectedAmigurumi, setSelectedAmigurumi] = useState<Amigurumi | null>(null);
    const { makes, loading: makesLoading } = useMakes('user_id', userId);
    const followCounts = useFollowCounts(userId);
    const { blockedIds, unblock } = useBlocked();
    const isBlocked = blockedIds.has(userId);

    const [snapshot, loading, error] = useCollection(
        query(collection(db, 'amigurumi'), where('user_id', '==', userId))
    );
    const amigurumis = snapshot
        ? (snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as Amigurumi[])
            .sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt))
        : [];

    // Een gemaakte amigurumi hoort bij een patroon van (meestal) iemand anders. Die ontwerpen
    // luisteren we live, zodat de Patroon- en hartjesknop op de kaarten actueel blijven.
    // `null` betekent dat het ontwerp verwijderd is.
    const [makeDesigns, setMakeDesigns] = useState<Record<string, Amigurumi | null>>({});

    // Op de (gesorteerde) ids, zodat een nieuwe snapshot van dezelfde foto's niet alle
    // listeners opnieuw opzet.
    const makeDesignIds = Array.from(new Set(makes.map((m) => m.amigurumi_id))).sort().join(',');

    useEffect(() => {
        const ids = makeDesignIds ? makeDesignIds.split(',') : [];
        const unsubscribes = ids.map((id) =>
            onSnapshot(
                doc(db, 'amigurumi', id),
                (snap) => setMakeDesigns((prev) => ({
                    ...prev,
                    [id]: snap.exists() ? ({ id: snap.id, ...snap.data() } as Amigurumi) : null,
                })),
                (err) => console.error('Fout bij ophalen van patroon:', err)
            )
        );
        return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
    }, [makeDesignIds]);

    const handlePatternClick = useCallback(async (amigurumi: Amigurumi) => {
        try {
            const shapesSnapshot = await getDocs(query(collection(db, 'shapes'), where('amigurumi_id', '==', amigurumi.id)));
            const shapes = shapesSnapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as Shape[];
            navigate(`/${amigurumi.id}/pattern`, { state: { amigurumi, shapes, intersections: [] } });
        } catch (err) {
            console.error('Fout bij het ophalen van shapes:', err);
        }
    }, [navigate]);


    return (
        <div className="my-pattern profile-page">
            <Box className="profile-header">
                <Avatar sx={{ width: 72, height: 72, fontSize: '2rem', backgroundColor: 'var(--color-primary)', color: 'var(--color-bg)' }}>
                    {username.charAt(0).toUpperCase()}
                </Avatar>
                <div>
                    <h1 className="profile-name">@{username}</h1>
                    {loading || makesLoading || followCounts === undefined ? (
                        <Skeleton variant="text" width={300} sx={{ bgcolor: 'var(--color-accent-soft)' }} />
                    ) : (
                        <Typography sx={{ opacity: 0.8 }}>
                            {followCounts && `${t('profile.followStats', followCounts)} · `}
                            {t('profile.stats', { designs: amigurumis.length, makes: makes.length })}
                            {isOwnProfile ? ` · ${t('profile.yours')}` : ''}
                        </Typography>
                    )}
                </div>
                {!isOwnProfile && (
                    <div className="profile-header-actions">
                        {isBlocked ? (
                            <Button variant="outlined" onClick={() => unblock(userId)}>{t('block.unblock')}</Button>
                        ) : (
                            <FollowButton userId={userId} />
                        )}
                        <ProfileMoreMenu userId={userId} />
                    </div>
                )}
                {isOwnProfile && (
                    <div className="profile-header-actions">
                        <Button
                            component={Link}
                            to="/account"
                            variant="outlined"
                            startIcon={<Settings />}
                        >
                            {t('nav.settings')}
                        </Button>
                    </div>
                )}
            </Box>

            {isBlocked ? (
                <EmptyState icon={<Block />}>{t('block.profileHidden', { username })}</EmptyState>
            ) : (
            <>
            <h2 className="profile-section-title">{t('profile.designs')}</h2>
            {loading ? (
                <CardGridSkeleton className="my-pattern-container" count={3} />
            ) : error ? (
                <EmptyState icon={<ErrorOutline />} tone="error">{t('patterns.loadError', { message: error.message })}</EmptyState>
            ) : amigurumis.length === 0 ? (
                <EmptyState icon={<ViewInArOutlined />}>{t('profile.noDesigns')}</EmptyState>
            ) : (
                <MasonryGrid
                    className="my-pattern-container"
                    items={amigurumis}
                    columnWidth={300}
                    minColumns={minColumns}
                    compactGap={10}
                    gap={20}
                    renderItem={(amigurumi) => (
                        <AmigurumiCard
                            key={amigurumi.id}
                            amigurumi={amigurumi}
                            onPatternClick={handlePatternClick}
                            onCardClick={setSelectedAmigurumi}
                            showOwner={false}
                        />
                    )}
                />
            )}

            <h2 className="profile-section-title">{t('profile.makes')}</h2>
            <div className="profile-makes">
                {makesLoading ? (
                    <CardGridSkeleton count={3} withTags={false} />
                ) : makes.length === 0 ? (
                    <EmptyState icon={<PhotoCameraOutlined />}>{t('profile.noMakes')}</EmptyState>
                ) : (
                    <MakeGrid
                        makes={makes}
                        caption="design"
                        designs={makeDesigns}
                        onDesignClick={setSelectedAmigurumi}
                        onPatternClick={handlePatternClick}
                    />
                )}
            </div>
            </>
            )}

            <PatternDetail
                amigurumi={selectedAmigurumi}
                open={!!selectedAmigurumi}
                onClose={() => setSelectedAmigurumi(null)}
            />
        </div>
    );
};

export default Profile;
