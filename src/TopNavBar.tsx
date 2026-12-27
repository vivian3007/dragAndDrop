import React, { useState } from "react";
import {
    Avatar,
    Box,
    Divider,
    Drawer,
    IconButton,
    ListItemIcon,
    Menu,
    MenuItem,
    Skeleton,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import MenuIcon from '@mui/icons-material/Menu';
import {
    BugReportOutlined,
    Check,
    Close,
    Favorite,
    FavoriteBorder,
    Home,
    HomeOutlined,
    Logout,
    Palette,
    PaletteOutlined,
    People,
    PeopleOutline,
    Person,
    Settings,
} from '@mui/icons-material';
import LanguageSelect from "./i18n/LanguageSelect";
import { nativeLanguageName } from "./i18n/languageName";
import Flag from "./i18n/Flag";
import { AVAILABLE_LOCALES, useLanguage, useT } from "./i18n/LanguageProvider";
import { logOut, useAuth } from "./auth/AuthProvider";
import { profilePath } from "./UserLink.tsx";
import stitchifyLogo from "./assets/stitchify-logo.png";
import { isLegalPath } from "./legal/legalPaths";
import BugReportDialog from "./support/BugReportDialog";

// Iconen gelijk aan de tabbalk van de app (native/BottomTabBar).
const navLinks = [
    // Home staat alleen in het uitklapmenu: op een breed scherm brengt het logo je naar home.
    { to: "/home", labelId: "nav.home", menuOnly: true, icon: <HomeOutlined />, activeIcon: <Home /> },
    { to: "/myPatterns", labelId: "nav.myPatterns", icon: <PaletteOutlined />, activeIcon: <Palette /> },
    { to: "/favorites", labelId: "nav.favorites", icon: <FavoriteBorder />, activeIcon: <Favorite /> },
    { to: "/following", labelId: "nav.following", icon: <PeopleOutline />, activeIcon: <People /> },
];

function TopNavBar() {
    const location = useLocation();
    const theme = useTheme();
    // md-breakpoint (900px) komt overeen met de sm/md-grens in styles.css: onder die
    // breedte is er geen ruimte meer voor drie navlinks + avatar op één rij.
    const isCompact = useMediaQuery(theme.breakpoints.down('md'));
    const [drawerOpen, setDrawerOpen] = useState(false);
    const t = useT();
    const { locale, setLocale } = useLanguage();
    const { user, username, loading: authLoading } = useAuth();
    const navigate = useNavigate();
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
    const closeMenu = () => setMenuAnchor(null);
    const [bugOpen, setBugOpen] = useState(false);

    const initial = (username || user?.email || '?').charAt(0).toUpperCase();
    const profileActive = !!username && location.pathname === profilePath(username);
    const accountActive = profileActive || location.pathname === '/account';

    const handleLogout = async () => {
        closeMenu();
        try {
            await logOut();
            navigate('/', { replace: true });
        } catch (err) {
            console.error('Fout bij uitloggen:', err);
        }
    };

    // Geen navigatiebalk: bij inloggen; in de native app (daar is een tabbalk onderin, zie
    // native/BottomTabBar), behalve in de editor op een breed scherm; en in de editor op een
    // telefoon, die een eigen kopregel met terugknop heeft (editor/EditorHeader).
    const inEditor = /^\/[^/]+\/editor$/.test(location.pathname);
    if (location.pathname === '/'
        || (isLegalPath(location.pathname) && !user && !authLoading)
        || (Capacitor.isNativePlatform() && !(inEditor && !isCompact))
        || (inEditor && isCompact)) {
        return null;
    }

    return (
        <header className="navbar">
            {isCompact && (
                <IconButton
                    onClick={() => setDrawerOpen(true)}
                    aria-label={t("nav.openMenu")}
                    sx={{ color: "var(--color-text)" }}
                >
                    <MenuIcon />
                </IconButton>
            )}
            <Link to="/home" className="navbar-brand">
                <img src={stitchifyLogo} alt="Stitchify" className="navbar-logo" />
            </Link>
            {!isCompact && (
                <nav style={{ display: "flex", gap: 4 }}>
                    {navLinks.filter((link) => !link.menuOnly).map((link) => (
                        <NavLink
                            key={link.to}
                            to={link.to}
                            className={({ isActive }) => `navbar-button ${isActive ? 'active' : ''}`}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive ? link.activeIcon : link.icon}
                                    {t(link.labelId)}
                                </>
                            )}
                        </NavLink>
                    ))}
                </nav>
            )}
            <div className="navbar-actions">
                {!isCompact && <LanguageSelect variant="dark" />}
                <button
                    type="button"
                    className={`navbar-avatar-button ${accountActive || menuAnchor ? 'active' : ''}`}
                    onClick={(e) => setMenuAnchor(e.currentTarget)}
                    aria-label={t("nav.account")}
                    aria-haspopup="menu"
                    aria-expanded={!!menuAnchor}
                    aria-controls={menuAnchor ? 'account-menu' : undefined}
                >
                    {/* Initiaal van de ingelogde gebruiker, i.p.v. één vaste foto voor iedereen.
                        Zolang die nog niet bekend is een lege cirkel, geen "?". */}
                    {authLoading || (user && username === undefined) ? (
                        <Skeleton variant="circular" width={36} height={36} sx={{ bgcolor: 'var(--color-accent-soft)' }} />
                    ) : (
                        <Avatar
                            sx={{
                                width: 36,
                                height: 36,
                                fontSize: 'var(--fs-md)',
                                fontFamily: 'var(--font-heading)',
                                fontWeight: 700,
                                backgroundColor: 'var(--color-primary)',
                                color: 'var(--color-bg)',
                            }}
                        >
                            {initial}
                        </Avatar>
                    )}
                </button>
            </div>

            {/* Accountmenu onder de avatar: je profiel (wat anderen zien) en je instellingen
                zijn twee aparte bestemmingen, dus de avatar kiest er niet zelf één. */}
            <Menu
                id="account-menu"
                anchorEl={menuAnchor}
                open={!!menuAnchor}
                onClose={closeMenu}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                PaperProps={{ sx: { mt: 1, minWidth: 240, borderRadius: '16px', backgroundColor: 'var(--color-bg-card)' } }}
            >
                <Box className="account-menu-header">
                    <Avatar sx={{ width: 40, height: 40, backgroundColor: 'var(--color-primary)', color: 'var(--color-bg)', fontWeight: 700 }}>
                        {initial}
                    </Avatar>
                    <div className="account-menu-identity">
                        <span className="account-menu-name">{username ? `@${username}` : t('account.unnamed')}</span>
                        <span className="account-menu-email">{user?.email}</span>
                    </div>
                </Box>
                <Divider />
                <MenuItem
                    component={Link}
                    to={username ? profilePath(username) : '#'}
                    disabled={!username}
                    onClick={closeMenu}
                    selected={profileActive}
                >
                    <ListItemIcon><Person fontSize="small" /></ListItemIcon>
                    {t('nav.myProfile')}
                </MenuItem>
                <MenuItem component={Link} to="/account" onClick={closeMenu} selected={location.pathname === '/account'}>
                    <ListItemIcon><Settings fontSize="small" /></ListItemIcon>
                    {t('nav.settings')}
                </MenuItem>
                <MenuItem onClick={() => { closeMenu(); setBugOpen(true); }}>
                    <ListItemIcon><BugReportOutlined fontSize="small" /></ListItemIcon>
                    {t('bug.open')}
                </MenuItem>
                <Divider />
                <MenuItem onClick={handleLogout}>
                    <ListItemIcon><Logout fontSize="small" /></ListItemIcon>
                    {t('account.logOut')}
                </MenuItem>
            </Menu>
            <BugReportDialog open={bugOpen} onClose={() => setBugOpen(false)} />

            {/* Uitklapmenu op smalle schermen: schuift van links in, met dezelfde iconen als
                de tabbalk van de app en onderaan de taalkeuze als lijstje met vlaggen. */}
            <Drawer
                anchor="left"
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                PaperProps={{ className: 'nav-drawer' }}
            >
                <div className="nav-drawer-header">
                    <Link to="/home" onClick={() => setDrawerOpen(false)} className="nav-drawer-brand">
                        <img src={stitchifyLogo} alt="Stitchify" className="nav-drawer-logo" />
                    </Link>
                    <IconButton onClick={() => setDrawerOpen(false)} aria-label={t('nav.closeMenu')} sx={{ color: 'var(--color-text)' }}>
                        <Close />
                    </IconButton>
                </div>

                <nav className="nav-drawer-links">
                    {navLinks.map((link) => {
                        const active = location.pathname === link.to;
                        return (
                            <NavLink
                                key={link.to}
                                to={link.to}
                                onClick={() => setDrawerOpen(false)}
                                className={`nav-drawer-link ${active ? 'active' : ''}`}
                            >
                                {active ? link.activeIcon : link.icon}
                                {t(link.labelId)}
                            </NavLink>
                        );
                    })}
                </nav>

                <div className="nav-drawer-footer">
                    <span className="nav-drawer-section-label">{t('language.label')}</span>
                    <div role="radiogroup" aria-label={t('language.label')} className="nav-drawer-languages">
                        {AVAILABLE_LOCALES.map((code) => (
                            <button
                                key={code}
                                type="button"
                                role="radio"
                                aria-checked={code === locale}
                                lang={code}
                                onClick={() => setLocale(code)}
                                className={`nav-drawer-language ${code === locale ? 'active' : ''}`}
                            >
                                <Flag locale={code} width={24} />
                                <span>{nativeLanguageName(code)}</span>
                                {code === locale && <Check fontSize="small" className="nav-drawer-language-check" />}
                            </button>
                        ))}
                    </div>
                </div>
            </Drawer>
        </header>
    );
}

export default React.memo(TopNavBar);
