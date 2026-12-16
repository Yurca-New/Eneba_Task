import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Copy, PackageCheck } from 'lucide-react';
import { api, euro, useResource, type Session, type Order, type Receipt } from '../api';
import { notifySessionChanged, useShop } from '../shop';
import { Empty, Status } from '../ui';

export function Auth({ register = false }: { register?: boolean }) {
    const { setUser } = useShop();
    const { state } = useLocation();
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const action = register ? 'Create account' : 'Log in';
    async function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError('');
        setBusy(true);
        try {
            const session = await api<Session>(
                'auth/' + (register ? 'register' : 'login'),
                Object.fromEntries(new FormData(e.currentTarget)),
            );
            setUser(session.user);
            notifySessionChanged();
            const to = state?.from;
            navigate(typeof to === 'string' && /^\/(checkout|orders(\/\d+)?)$/.test(to) ? to : '/', {
                replace: true,
            });
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <form className="panel auth" onSubmit={submit}>
            <h1>{action}</h1>
            <p className="muted">
                {state?.from === '/checkout'
                    ? 'Continue to checkout. Your cart is saved.'
                    : 'Use a test email and a unique demo password.'}
            </p>
            {register && (
                <label>
                    Name
                    <input name="name" autoComplete="nickname" required maxLength={64} />
                </label>
            )}
            <label>
                Email
                <input type="email" name="email" autoComplete="email" required maxLength={254} />
            </label>
            <label>
                Password
                <input
                    type="password"
                    autoComplete={register ? 'new-password' : 'current-password'}
                    name="password"
                    required
                    minLength={register ? 8 : 1}
                    maxLength={72}
                    placeholder={register ? 'At least 8 characters' : ''}
                />
            </label>
            {error && <p role="alert">{error}</p>}
            <button data-testid="submit-auth" className="primary" disabled={busy}>
                {busy ? 'Please wait…' : action}
                <ArrowRight size={20} />
            </button>
            <Link
                className="text-link"
                data-testid={register ? 'login-link' : 'register-link'}
                state={state}
                to={register ? '/login' : '/register'}
            >
                {register ? 'Already registered? Log in' : 'New here? Create account'}
            </Link>
        </form>
    );
}

export function Orders() {
    const { data, ...state } = useResource<{ orders: Order[] }>('orders');
    if (!data) return <Status {...state} />;
    return (
        <>
            <h1 className="page-title">My orders</h1>
            {!data.orders.length && <Empty title="No orders yet" />}
            {data.orders.map((order) => (
                <Link
                    className="panel history"
                    to={'/orders/' + order.id}
                    data-testid="open-order"
                    key={order.id}
                >
                    <div>
                        <small>
                            Order #{order.id} · {order.created_at.slice(0, 10)}
                        </small>
                        <h3>{order.games.join(', ')}</h3>
                    </div>
                    <strong>{euro(order.total)}</strong>
                    <ArrowRight />
                </Link>
            ))}
        </>
    );
}

function Key({ code }: { code: string }) {
    const [copied, mark] = useState(false);
    const [failed, fail] = useState(false);
    return (
        <div className="key">
            <code data-testid="game-key">{code}</code>
            <button
                aria-label="Copy demo key"
                onClick={async () => {
                    try {
                        await navigator.clipboard.writeText(code);
                        mark(true);
                        setTimeout(() => mark(false), 1800);
                    } catch {
                        fail(true);
                    }
                }}
            >
                {copied ? <Check /> : <Copy />}
            </button>
            {failed && <small>Select the key to copy manually.</small>}
        </div>
    );
}

export function OrderPage({ id }: { id: string }) {
    const { data, ...state } = useResource<Receipt>('orders/' + encodeURIComponent(id));
    return (
        <section className="receipt">
            <Link className="text-link" to="/orders">
                ← My orders
            </Link>
            {!data ? (
                <Status {...state} />
            ) : (
                <>
                    <h1>
                        <PackageCheck /> Order #{data.id}
                    </h1>
                    <p>Payment simulated successfully. These demo keys cannot be redeemed.</p>
                    {data.lines.map((line) => (
                        <div className="panel" key={line.code}>
                            <h3>
                                {line.title} · {euro(line.price)}
                            </h3>
                            <p>
                                {line.platform} · {line.region} · {line.seller}
                            </p>
                            <Key code={line.code} />
                        </div>
                    ))}
                    <h2>
                        Total paid <span data-testid="order-total">{euro(data.total)}</span>
                    </h2>
                    <Link className="primary" to="/store">
                        Continue shopping
                    </Link>
                </>
            )}
        </section>
    );
}
