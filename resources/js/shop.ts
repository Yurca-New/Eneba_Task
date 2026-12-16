import { createContext, useContext } from 'react';
import type { User } from './api';

type ShopState = {
    cart: number[];
    saveCart: (ids: number[]) => void;
    user: User | null;
    setUser: (user: User | null) => void;
};
export const Shop = createContext<ShopState | null>(null);
export const useShop = () => useContext(Shop)!;
export function readCart(): number[] {
    try {
        const ids = JSON.parse(localStorage.getItem('keyarcade:cart') || '[]');
        if (Array.isArray(ids))
            return Array.from(new Set<number>(ids.filter((id) => Number.isSafeInteger(id) && id > 0))).slice(
                0,
                10,
            );
    } catch {
        /* Continue without a saved cart if storage is unavailable. */
    }
    return [];
}
