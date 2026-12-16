import { useState, useRef, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import { useResource, type Game } from '../api';
import { Card, Status } from '../ui';

type Results = {
    items: Game[];
    total: number;
    page: number;
    size: number;
    platforms: string[];
    regions: string[];
};
export default function Store() {
    const [params, set] = useSearchParams();
    const [open, toggle] = useState(false);
    const [rangeError, setRangeError] = useState(false);
    const dialog = useRef<HTMLDialogElement>(null);
    const { data, ...state } = useResource<Results>('products?' + params);
    const q = params.get('q');
    function change(key: string, value: string) {
        const next = new URLSearchParams(params);
        next.delete('page');
        if (value) next.set(key, value);
        else next.delete(key);
        set(next);
    }
    function apply(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const min = form.get('minCents');
        const max = form.get('maxCents');
        if (min && max && Number(min) > Number(max)) {
            setRangeError(true);
            return;
        }
        setRangeError(false);
        const next = new URLSearchParams();
        if (q) next.set('q', q);
        for (const [key, value] of form.entries()) {
            if (value)
                next.set(
                    key,
                    key.endsWith('Cents') ? String(Math.round(Number(value) * 100)) : String(value),
                );
        }
        next.set('sort', String(form.get('sort') || params.get('sort') || 'relevance'));
        dialog.current?.close();
        set(next);
    }
    const sorting = (mobile: boolean) => (
        <label className="sorting">
            <ArrowDownUp size={16} /> Sort by
            <select
                name="sort"
                defaultValue={params.get('sort') || 'relevance'}
                onChange={mobile ? undefined : (e) => change('sort', e.target.value)}
            >
                <option value="relevance">Relevance</option>
                <option value="newest">Newest first</option>
                <option value="price-asc">Lowest price</option>
                <option value="price-desc">Highest price</option>
                <option value="discount">Biggest discount</option>
            </select>
        </label>
    );
    const filters = (mobile: boolean) => (
        <form className="filters" key={params.toString() + Boolean(data)} onSubmit={apply}>
            <div className="flex items-center justify-between">
                <h3>Filters</h3>
                <Link
                    to={q ? '/store?q=' + encodeURIComponent(q) : '/store'}
                    onClick={(e) => {
                        e.currentTarget.closest('form')?.reset();
                        setRangeError(false);
                        dialog.current?.close();
                    }}
                    className="text-link"
                >
                    Reset
                </Link>
            </div>
            {mobile && sorting(true)}
            {(['platform', 'region'] as const).map((field) => (
                <label key={field}>
                    {field === 'platform' ? 'Platform' : 'Region'}
                    <select
                        name={field}
                        aria-label={field === 'platform' ? 'Platform' : 'Region'}
                        defaultValue={params.get(field) || ''}
                    >
                        <option value="">All {field}s</option>
                        {data?.[(field + 's') as 'regions' | 'platforms'].map((v) => (
                            <option key={v}>{v}</option>
                        ))}
                    </select>
                </label>
            ))}
            <fieldset>
                <legend>Price (€)</legend>
                <div className="flex gap-2">
                    {['minCents', 'maxCents'].map((v, i) => (
                        <input
                            key={v}
                            name={v}
                            type="number"
                            step=".01"
                            min="0"
                            max="100000"
                            aria-label={i ? 'Maximum price' : 'Minimum price'}
                            onChange={() => setRangeError(false)}
                            placeholder={i ? 'Max' : 'Min'}
                            defaultValue={params.has(v) ? Number(params.get(v)) / 100 : ''}
                        />
                    ))}
                </div>
            </fieldset>
            {rangeError && <p role="alert">Minimum price cannot exceed maximum price.</p>}
            <button className="primary w-full">Apply filters</button>
        </form>
    );
    const pages = data ? Math.ceil(data.total / data.size) : 0;
    return (
        <>
            <h1 className="page-title">{q ? 'Results for “' + q + '”' : 'Game store'}</h1>
            <div className="store-layout">
                <aside className="desktop-filters">{filters(false)}</aside>
                <div className="min-w-0">
                    <div className="store-bar" key={params.toString()}>
                        <b>{data ? data.total + ' ' + (data.total === 1 ? 'game' : 'games') : '…'}</b>
                        {sorting(false)}
                        <button
                            className="mobile-filter secondary"
                            onClick={() => {
                                toggle(true);
                                dialog.current?.showModal();
                            }}
                        >
                            <SlidersHorizontal size={17} /> Sort and filter
                        </button>
                    </div>
                    {!data ? (
                        <Status {...state} />
                    ) : data.items.length ? (
                        <div className="store-grid">
                            {data.items.map((game) => (
                                <Card game={game} key={game.id} />
                            ))}
                        </div>
                    ) : (
                        <div className="panel empty">
                            <h2>No games found</h2>
                            <p>Try a shorter title or change your filters.</p>
                            <Link className="primary" to="/store">
                                Clear search and filters
                            </Link>
                        </div>
                    )}
                    {data && pages > 1 && (
                        <nav className="pagination" aria-label="Pages">
                            <button
                                disabled={data.page <= 1}
                                onClick={() => change('page', String(data.page - 1))}
                                aria-label="Previous page"
                            >
                                <ChevronLeft />
                            </button>
                            {Array.from({ length: pages }, (_, i) => (
                                <button
                                    key={i}
                                    aria-current={data.page === i + 1 ? 'page' : undefined}
                                    onClick={() => change('page', String(i + 1))}
                                >
                                    {i + 1}
                                </button>
                            ))}
                            <button
                                disabled={data.page >= pages}
                                onClick={() => change('page', String(data.page + 1))}
                                aria-label="Next page"
                            >
                                <ChevronRight />
                            </button>
                        </nav>
                    )}
                </div>
            </div>
            <dialog
                ref={dialog}
                onClose={() => {
                    toggle(false);
                    setRangeError(false);
                }}
                aria-label="Sort and filter"
            >
                <button className="close" aria-label="Close filters" onClick={() => dialog.current?.close()}>
                    <X />
                </button>
                {open && filters(true)}
            </dialog>
        </>
    );
}
