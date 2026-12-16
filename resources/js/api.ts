import { useEffect, useState } from 'react';

export type User = { id: number; name: string; email: string };
export type Session = { user: User | null; csrf: string };
export type Offer = { id: number; seller: string; price: number; available: boolean };
export type Game = {
    id: number;
    slug: string;
    title: string;
    platform: string;
    region: string;
    art_id: number;
    price: number | null;
    previous: number | null;
    discount: number;
    released: string;
    genre: string;
};
export type Product = Game & { description: string; offers: Offer[] };
export type Quote = { lines: (Offer & Game)[]; total: number };
export type Order = { id: number; total: number; created_at: string; games: string[] };
export type Receipt = Order & { lines: (Offer & Game & { code: string })[] };

export class Failure extends Error {
    constructor(
        message: string,
        public status: number,
    ) {
        super(message);
    }
}

let csrf = document.querySelector<HTMLMetaElement>('meta[name=csrf-token]')!.content;

export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const response = await fetch('/api/' + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf },
        body: JSON.stringify(body),
        signal,
        cache: 'no-store',
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
        if (response.status === 401 || response.status === 419)
            window.dispatchEvent(new Event('session-expired'));
        throw new Failure(
            response.status >= 500
                ? 'The store is temporarily unavailable.'
                : data?.message || 'Connection interrupted. Please try again.',
            response.status,
        );
    }
    if (data.csrf) csrf = data.csrf;
    return data;
}

type State<T> = { key: string; data?: T; error?: string };
export function useResource<T>(path: string, body?: unknown) {
    const payload = JSON.stringify(body);
    const [version, bump] = useState(0);
    const key = JSON.stringify([path, payload, version]);
    const [state, set] = useState<State<T>>({ key });
    useEffect(() => {
        const ctrl = new AbortController();
        api<T>(path, payload && JSON.parse(payload), ctrl.signal)
            .then((data) => {
                if (!ctrl.signal.aborted) set({ key, data });
            })
            .catch((error) => {
                if (!ctrl.signal.aborted) set({ key, error: error.message });
            });
        return () => ctrl.abort();
    }, [key, path, payload]);
    return { ...(state.key === key ? state : {}), retry: () => bump((n) => n + 1) };
}

export const euro = (cents: number) => '€' + (cents / 100).toFixed(2);
export const art = (id: number, hero = false) =>
    `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/${hero ? 'library_hero' : 'library_600x900'}.jpg`;
