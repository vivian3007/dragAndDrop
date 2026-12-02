import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SortOption } from './filterAmigurumis.ts';
import { sameTag } from './tags.ts';
import { useDebouncedValue } from './useDebouncedValue.ts';

const SORT_OPTIONS: SortOption[] = ['newest', 'oldest', 'popular', 'favorite', 'name'];
const DEFAULT_SORT: SortOption = 'newest';

// Zoekterm, tags, sortering en pagina van een overzicht (PatternBrowser), bewaard in de URL:
// /home?q=konijn&tag=dier&tag=wit&sort=popular&page=2. Ga je naar een patroon en weer terug,
// dan staan je filters er nog; en een gefilterde lijst is als link te delen. Standaardwaarden
// komen niet in de URL, zodat een ongefilterde pagina gewoon /home blijft.
// Alles gaat met replace: filteren maakt geen nieuwe stap in de terugknop-geschiedenis.
export function useListFilters(allowedSorts: SortOption[] = SORT_OPTIONS) {
    const [params, setParams] = useSearchParams();

    const urlSearch = params.get('q') ?? '';
    const tagKey = params.getAll('tag').join('\u0000');
    const selectedTags = useMemo(() => (tagKey ? tagKey.split('\u0000') : []), [tagKey]);
    const rawSort = params.get('sort') as SortOption | null;
    const sortBy: SortOption = rawSort && allowedSorts.includes(rawSort) ? rawSort : DEFAULT_SORT;
    const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1);

    // Het zoekveld volgt direct wat je typt; de URL (en dus het zoeken) pas na een korte pauze.
    const [searchTerm, setSearchTerm] = useState(urlSearch);
    const debouncedSearch = useDebouncedValue(searchTerm, 250);

    const update = useCallback((change: (next: URLSearchParams) => void) => {
        setParams((prev) => {
            const next = new URLSearchParams(prev);
            change(next);
            return next;
        }, { replace: true });
    }, [setParams]);

    // Getypte zoekterm naar de URL; een nieuwe zoekopdracht begint weer op pagina 1.
    useEffect(() => {
        if (debouncedSearch === urlSearch) return;
        update((next) => {
            if (debouncedSearch) next.set('q', debouncedSearch);
            else next.delete('q');
            next.delete('page');
        });
        // Alleen reageren op nieuw getypte tekst, niet op een gewijzigde URL.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedSearch]);

    // De URL veranderde van buitenaf (terugknop, "Filters wissen"): zoekveld bijwerken.
    useEffect(() => {
        if (urlSearch !== debouncedSearch) setSearchTerm(urlSearch);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [urlSearch]);

    const setSelectedTags = useCallback((tags: string[]) => {
        update((next) => {
            next.delete('tag');
            tags.forEach((tag) => next.append('tag', tag));
            next.delete('page');
        });
    }, [update]);

    // Eén tag erbij (klik op een tag op een kaart); staat hij er al, dan verandert er niets.
    const addTag = useCallback((tag: string) => {
        update((next) => {
            if (next.getAll('tag').some((existing) => sameTag(existing, tag))) return;
            next.append('tag', tag);
            next.delete('page');
        });
    }, [update]);

    const setSortBy = useCallback((sort: SortOption) => {
        update((next) => {
            if (sort === DEFAULT_SORT) next.delete('sort');
            else next.set('sort', sort);
            next.delete('page');
        });
    }, [update]);

    const setPage = useCallback((value: number) => {
        update((next) => {
            if (value <= 1) next.delete('page');
            else next.set('page', String(value));
        });
    }, [update]);

    const clearFilters = useCallback(() => {
        setSearchTerm('');
        update((next) => {
            ['q', 'tag', 'sort', 'page'].forEach((key) => next.delete(key));
        });
    }, [update]);

    const hasFilters = urlSearch !== '' || searchTerm !== '' || selectedTags.length > 0;

    return {
        searchTerm,
        setSearchTerm,
        // Waarop gezocht wordt: de zoekterm zoals hij in de URL staat (na de typpauze).
        search: urlSearch,
        selectedTags,
        setSelectedTags,
        addTag,
        sortBy,
        setSortBy,
        page,
        setPage,
        clearFilters,
        hasFilters,
    };
}
