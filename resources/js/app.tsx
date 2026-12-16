import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import {
    BrowserRouter,
    Link,
    Navigate,
    Route,
    Routes,
    useLocation,
    useNavigate,
    useParams,
} from 'react-router-dom';
import { Gamepad2, Globe2, LogOut, Menu, Search, ShoppingCart, UserRound, X } from 'lucide-react';
import { api, type Session, type User } from './api';
import { authChange, notifySessionChanged, readCart, Shop, useShop } from './shop';
import { Empty, Status } from './ui';
import Home from './pages/Home';
import Store from './pages/Store';
import ProductPage from './pages/ProductPage';
import { Auth, OrderPage, Orders } from './pages/Account';
import Cart, { CheckoutPage } from './pages/Cart';
import '@fontsource-variable/montserrat';
import '../css/app.css';

function Header() {
    const { user, cart } = useShop();
    const [expanded, expand] = useState<'menu' | 'search' | null>(null);
    const location = useLocation();
    const navigate = useNavigate();
    const input = useRef<HTMLInputElement>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        expand(null);
        window.scrollTo(0, 0);
        setError('');
    }, [location]);
    useEffect(() => {
        if (expanded === 'search') input.current?.focus();
    }, [expanded]);
    async function signOut() {
        try {
            await api('auth/logout', {});
            notifySessionChanged();
            window.location.replace('/');
        } catch {
            setError('Could not sign out. Please try again.');
        }
    }
    const query = new URLSearchParams(location.search).get('q') || '';
    return (
        <header
            onKeyDown={(e) => {
                if (e.key === 'Escape') expand(null);
            }}
        >
            <div className="wrap top">
                <button
                    className="icon mobile"
                    aria-label="Toggle menu"
                    aria-expanded={expanded === 'menu'}
                    onClick={() => expand(expanded === 'menu' ? null : 'menu')}
                >
                    {expanded === 'menu' ? <X /> : <Menu />}
                </button>
                <Link to="/" className="logo" aria-label="KeyArcade home">
                    <svg width="44" height="44" viewBox="0 0 46 46" aria-hidden="true">
                        <path fill="#40f5cb" d="M1 22 17 2h13L14 22l16 21H17z" />
                        <path fill="#ffce1d" d="M21 19 34 2h12L33 19z" />
                        <path fill="#ff5796" d="m21 25 13 18h12L33 25z" />
                    </svg>
                    KeyArcade
                </Link>
                <form
                    key={location.key}
                    role="search"
                    className={'search ' + (expanded === 'search' ? 'expanded' : '')}
                    onSubmit={(e) => {
                        e.preventDefault();
                        const term = input.current!.value.trim();
                        navigate('/store' + (term ? '?q=' + encodeURIComponent(term) : ''));
                    }}
                >
                    <button aria-label="Search games">
                        <Search />
                    </button>
                    <input
                        type="search"
                        name="q"
                        maxLength={100}
                        data-testid="search-input"
                        defaultValue={query}
                        placeholder="Search for games"
                        aria-label="Search for games"
                        ref={input}
                    />
                    <button
                        type="button"
                        className="mobile"
                        onClick={() => expand(null)}
                        aria-label="Close search"
                    >
                        <X />
                    </button>
                </form>
                <span className="locale">
                    <Globe2 size={20} /> English · EUR
                </span>
                <div className="actions">
                    <button
                        className="icon mobile"
                        aria-label="Open search"
                        data-testid="mobile-search"
                        onClick={() => expand('search')}
                    >
                        <Search />
                    </button>
                    <Link to="/cart" className="icon" aria-label={'Cart, ' + cart.length + ' items'}>
                        <ShoppingCart />
                        {cart.length > 0 && <b>{cart.length}</b>}
                    </Link>
                    <Link
                        className="icon"
                        to={user ? '/orders' : '/login'}
                        aria-label={user ? 'My orders' : 'Log in'}
                    >
                        <UserRound />
                        <span>{user ? 'My orders' : 'Log in'}</span>
                    </Link>
                    {user ? (
                        <button
                            className="icon logout"
                            aria-label="Log out"
                            title="Log out"
                            onClick={signOut}
                        >
                            <LogOut size={20} />
                        </button>
                    ) : (
                        <Link className="signup" to="/register">
                            Register
                        </Link>
                    )}
                </div>
            </div>
            <div className={'nav ' + (expanded === 'menu' ? 'expanded' : '')}>
                <nav className="wrap">
                    <Link to="/store">
                        <Gamepad2 size={22} />
                        Game store
                    </Link>
                    <Link to="/store?sort=discount">Hot deals</Link>
                    <Link to="/store?sort=newest">New releases</Link>
                    <Link to="/store?platform=Steam">Steam</Link>
                    <Link to="/store?platform=GOG">GOG</Link>
                    <Link to="/store?platform=Xbox">Xbox</Link>
                    {user ? (
                        <button className="mobile" onClick={signOut}>
                            Log out
                        </button>
                    ) : (
                        <Link to="/register" className="mobile">
                            Register
                        </Link>
                    )}
                </nav>
            </div>
            {error && <p role="alert">{error}</p>}
        </header>
    );
}

function Private({ children }: { children: ReactNode }) {
    const { user } = useShop();
    const { pathname } = useLocation();
    return user ? <>{children}</> : <Navigate to="/login" state={{ from: pathname }} replace />;
}

function ReceiptRoute() {
    const { id } = useParams();
    return <OrderPage id={id!} />;
}

function App() {
    const [cart, update] = useState(readCart);
    const [user, setUser] = useState<User | null | undefined>();
    const [error, fail] = useState('');
    function saveCart(ids: number[]) {
        update(ids);
        try {
            localStorage.setItem('keyarcade:cart', JSON.stringify(ids));
        } catch {
            /* Memory-only cart. */
        }
    }
    useEffect(() => {
        let current: AbortController | undefined;
        function refresh() {
            current?.abort();
            const controller = new AbortController();
            current = controller;
            fail('');
            setUser(undefined);
            api<Session>('me', undefined, controller.signal)
                .then((data) => {
                    if (!controller.signal.aborted) setUser(data.user);
                })
                .catch(() => {
                    if (!controller.signal.aborted) fail('Cannot connect to the store.');
                });
        }
        function synchronize(e: StorageEvent) {
            if (e.key === authChange) refresh();
            if (e.key === 'keyarcade:cart') update(readCart());
        }
        function restore(e: PageTransitionEvent) {
            if (e.persisted) {
                update(readCart());
                refresh();
            }
        }
        refresh();
        window.addEventListener('session-expired', refresh);
        window.addEventListener('storage', synchronize);
        window.addEventListener('pageshow', restore);
        return () => {
            current?.abort();
            window.removeEventListener('session-expired', refresh);
            window.removeEventListener('storage', synchronize);
            window.removeEventListener('pageshow', restore);
        };
    }, []);
    if (user === undefined) return <Status error={error} retry={() => location.reload()} />;
    return (
        <Shop.Provider value={{ user, setUser, cart, saveCart }}>
            <Header />
            <main className="wrap">
                <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/store" element={<Store />} />
                    <Route path="/product/:slug" element={<ProductPage />} />
                    <Route path="/cart" element={<Cart key="cart" />} />
                    <Route
                        path="/checkout"
                        element={
                            <Private>
                                <CheckoutPage />
                            </Private>
                        }
                    />
                    <Route path="/login" element={<Auth key="login" />} />
                    <Route path="/register" element={<Auth key="register" register />} />
                    <Route
                        path="/orders"
                        element={
                            <Private>
                                <Orders />
                            </Private>
                        }
                    />
                    <Route
                        path="/orders/:id"
                        element={
                            <Private>
                                <ReceiptRoute />
                            </Private>
                        }
                    />
                    <Route path="*" element={<Empty title="Page not found" />} />
                </Routes>
            </main>
            <footer>
                <div className="wrap">
                    <b>KeyArcade</b>
                    <span>Demo marketplace · Simulated payments · Non-redeemable keys</span>
                </div>
            </footer>
        </Shop.Provider>
    );
}

createRoot(document.getElementById('root')!).render(
    <BrowserRouter>
        <App />
    </BrowserRouter>,
);
