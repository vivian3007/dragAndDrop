import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@mui/material';
import { ErrorOutline, ExpandMore, FilterAltOff, Inventory2Outlined, SearchOff } from '@mui/icons-material';
import EmptyState from './EmptyState.tsx';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebase-config.js';
import AmigurumiCard from './AmigurumiCard.tsx';
import MasonryGrid from './MasonryGrid.tsx';
import { CardGridSkeleton } from './Skeletons.tsx';
import PatternDetail from './PatternDetail.tsx';
import PatternFilters from './PatternFilters.tsx';
import PatternPagination, { PAGE_SIZE } from './PatternPagination.tsx';
import { filterAndSortAmigurumis, SortOption } from './filterAmigurumis.ts';
import { useListFilters } from './useListFilters.ts';
import { useDesignSearch } from './useDesignSearch.ts';
import { useStableArray } from './useStableArray.ts';
import { uniqueTags } from './tags.ts';
import { useResponsiveMinColumns } from './useResponsiveMinColumns.ts';
import { useT } from './i18n/LanguageProvider';
import { useFavorites } from './favorites/FavoritesProvider';
import { useBlocked } from './moderation/BlockedProvider';


const NO_DESIGNS: Amigurumi[] = [];

// "Favorieten eerst" verschilt per persoon; daar kan de server niet op sorteren.
const SERVER_SORT_OPTIONS: SortOption[] = ['newest', 'oldest', 'popular', 'name'];

// Knop om de volgende ontwerpen te laden. Komt hij in beeld (je scrolt naar onderen), dan
// laadt hij vanzelf; de knop blijft er voor wie met het toetsenbord navigeert.
const LoadMore = ({ onLoadMore, busy }: { onLoadMore: () => void; busy: boolean }) => {
    const t = useT();
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const element = ref.current;
        if (!element || busy) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) onLoadMore();
        }, { rootMargin: '400px' });
        observer.observe(element);
        return () => observer.disconnect();
    }, [onLoadMore, busy]);
    return (
        <div ref={ref} className="load-more">
            <Button variant="outlined" onClick={onLoadMore} disabled={busy} startIcon={<ExpandMore />}>
                {t(busy ? 'patterns.loadingMore' : 'patterns.loadMore')}
            </Button>
        </div>
    );
};

// Gedeelde weergave van een lijst ontwerpen: zoeken, tags, sorteren, pagina's, kaarten en de
// detail-popup. Home, Mijn patronen, Favorieten en Volgend verschillen alleen in wélke
// ontwerpen ze tonen (en wat er staat als er geen zijn).
//
// Twee manieren:
// - `amigurumis` meegeven (eigen pagina's: altijd een beperkt aantal): zoeken, filteren en
//   pagineren gebeurt hier in de browser, met typfout-tolerant zoeken.
// - `serverSide` (Home: álle ontwerpen): Firestore zoekt, filtert, sorteert en laadt per 24
//   (zie useDesignSearch). Zoeken is dan op woordbegin, zonder typfouten op te vangen.
const PatternBrowser = ({
    amigurumis = NO_DESIGNS,
    loading = false,
    error,
    serverSide = false,
    actions,
    emptyMessage,
    emptyIcon,
    showOwner = true,
}: {
    amigurumis?: Amigurumi[];
    loading?: boolean;
    error?: Error | null;
    serverSide?: boolean;
    // Extra knop(pen) in de filterbalk, bv. "Nieuw patroon".
    actions?: React.ReactNode;
    // Getoond als er überhaupt geen ontwerpen zijn (los van zoeken/filteren).
    emptyMessage?: React.ReactNode;
    // Icoon bij die lege staat (bv. een hartje bij Favorieten).
    emptyIcon?: React.ReactNode;
    // Van wie elk ontwerp is op de kaarten tonen (uit op Mijn patronen: altijd van jou).
    showOwner?: boolean;
}) => {
    const navigate = useNavigate();
    const minColumns = useResponsiveMinColumns();
    const t = useT();
    const { favoriteIds } = useFavorites();
    const [selectedAmigurumi, setSelectedAmigurumi] = useState<Amigurumi | null>(null);
    // Zoekterm, tags, sortering en pagina staan in de URL (zie useListFilters), zodat ze
    // blijven staan als je een patroon opent en weer teruggaat.
    const {
        searchTerm, setSearchTerm, search, selectedTags, setSelectedTags, addTag,
        sortBy, setSortBy, page, setPage, clearFilters, hasFilters,
    } = useListFilters(serverSide ? SERVER_SORT_OPTIONS : undefined);

    const server = useDesignSearch({ search, tags: selectedTags, sort: sortBy }, serverSide);

    // Tags om uit te kiezen. Op de server-variant kennen we alleen de tags van wat al geladen
    // is; die verzamelen we (en je kunt ook zelf een tag intypen).
    const [seenTags, setSeenTags] = useState<string[]>([]);
    useEffect(() => {
        if (!serverSide) return;
        setSeenTags((prev) => {
            const next = new Set(prev);
            server.amigurumis.forEach((a) => (a.tags ?? []).forEach((tag) => next.add(tag)));
            return next.size === prev.length ? prev : [...next];
        });
    }, [serverSide, server.amigurumis]);
    const availableTags = useStableArray(
        // Eén keer per tag, ongeacht hoofdletters ("Dier" en "dier" zijn dezelfde).
        uniqueTags(serverSide ? [...seenTags, ...selectedTags] : amigurumis.flatMap((a) => a.tags ?? [])).sort((a, b) => a.localeCompare(b))
    );

    // Ontwerpen van gebruikers die je geblokkeerd hebt, zie je nergens.
    const { blockedIds } = useBlocked();
    const filteredAmigurumis = useMemo(() => {
        const list = serverSide ? server.amigurumis : filterAndSortAmigurumis(amigurumis, search, selectedTags, sortBy, favoriteIds);
        return blockedIds.size ? list.filter((a) => !blockedIds.has(a.user_id)) : list;
    }, [serverSide, server.amigurumis, amigurumis, search, selectedTags, sortBy, favoriteIds, blockedIds]);

    const totalPages = Math.max(1, Math.ceil(filteredAmigurumis.length / PAGE_SIZE));
    // Een paginanummer uit de URL kan te hoog zijn (lijst is intussen korter geworden).
    const currentPage = Math.min(page, totalPages);

    const pagedAmigurumis = useMemo(
        () => serverSide ? filteredAmigurumis : filteredAmigurumis.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
        [serverSide, filteredAmigurumis, currentPage]
    );

    const isLoading = serverSide ? server.loading : loading;
    const loadError = serverSide ? server.error : error;

    const handlePatternClick = useCallback(async (amigurumi: Amigurumi) => {
        try {
            const shapesSnapshot = await getDocs(query(collection(db, 'shapes'), where('amigurumi_id', '==', amigurumi.id)));
            const shapes = shapesSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Shape[];
            navigate(`/${amigurumi.id}/pattern`, { state: { amigurumi, shapes } });
        } catch (error) {
            console.error('Fout bij het ophalen van shapes:', error);
        }
    }, [navigate]);

    if (loadError) {
        return (
            <div className="my-pattern">
                <EmptyState icon={<ErrorOutline />} tone="error">
                    {t('patterns.loadError', { message: loadError.message })}
                </EmptyState>
            </div>
        );
    }

    // Nog helemaal niets (los van zoeken/filteren): geen filterbalk om niets te filteren, maar
    // een lege staat met uitleg; de knoppen uit de filterbalk (bv. Nieuw patroon) staan erin.
    if (!isLoading && amigurumis.length === 0 && emptyMessage && !serverSide) {
        return (
            <div className="my-pattern">
                <EmptyState icon={emptyIcon ?? <Inventory2Outlined />} actions={actions}>
                    {emptyMessage}
                </EmptyState>
            </div>
        );
    }

    return (
        <div className="my-pattern">
            <PatternFilters
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                availableTags={availableTags}
                selectedTags={selectedTags}
                onTagsChange={setSelectedTags}
                sortBy={sortBy}
                onSortChange={setSortBy}
                sortOptions={serverSide ? SERVER_SORT_OPTIONS : undefined}
                freeSoloTags={serverSide}
                actions={actions}
            />
            {isLoading ? (
                <CardGridSkeleton className="my-pattern-container" />
            ) : filteredAmigurumis.length === 0 ? (
                <EmptyState
                    icon={<SearchOff />}
                    actions={hasFilters ? (
                        <Button variant="outlined" startIcon={<FilterAltOff />} onClick={clearFilters}>
                            {t('filters.clear')}
                        </Button>
                    ) : undefined}
                >
                    {t('patterns.noResults')}
                </EmptyState>
            ) : (
                <MasonryGrid
                    className="my-pattern-container"
                    items={pagedAmigurumis}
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
                            onTagClick={addTag}
                            showOwner={showOwner}
                        />
                    )}
                />
            )}
            {serverSide ? (
                !isLoading && server.hasMore && (
                    <LoadMore onLoadMore={server.loadMore} busy={server.updating} />
                )
            ) : (
                <PatternPagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
            )}
            <PatternDetail
                amigurumi={selectedAmigurumi}
                open={!!selectedAmigurumi}
                onClose={() => setSelectedAmigurumi(null)}
            />
        </div>
    );
};

export default PatternBrowser;
