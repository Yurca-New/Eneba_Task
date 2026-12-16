import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CreditCard, Trash2 } from 'lucide-react';
import { api, euro, Failure, useResource, type Quote } from '../api';
import { Cover, Empty, Status } from '../ui';
import { useShop } from '../shop';

export default function Cart({ checkout = false }: { checkout?: boolean }) {
    const { cart, saveCart } = useShop();
    const { data, ...state } = useResource<Quote>('cart/quote', { ids: cart });
    const navigate = useNavigate();
    const [busy, pending] = useState(false);
    const [error, showError] = useState('');
    const attempt = useRef<string | null>(null);
    if (!cart.length) return <Empty title="Your cart is empty" />;
    if (!data) return <Status {...state} />;
    const unavailable = data.lines.some((o) => !o.available);
    async function pay(outcome: 'success' | 'decline') {
        if (!data || busy || unavailable) return;
        pending(true);
        showError('');
        const lines = data.lines.map(({ id, price }) => ({ id, price }));
        attempt.current ??= crypto.randomUUID();
        try {
            const result = await api<{ id: number }>('checkout', {
                requestId: attempt.current,
                outcome,
                lines,
            });
            saveCart([]);
            navigate('/orders/' + result.id, { replace: true });
        } catch (e) {
            if (e instanceof Failure && e.status < 500) {
                attempt.current = null;
                showError(e.message);
                if (e.status === 409) state.retry();
            } else {
                showError('Response interrupted. Retry this payment or check My orders before leaving.');
            }
        } finally {
            pending(false);
        }
    }
    return (
        <>
            <h1 className="page-title">{checkout ? 'Checkout' : 'Shopping cart'}</h1>
            <div className="basket">
                <section>
                    {data.lines.map((line) => (
                        <div className="panel line" key={line.id}>
                            <Cover game={line} />
                            <div>
                                <h3>
                                    {line.slug ? (
                                        <Link to={'/product/' + line.slug}>{line.title}</Link>
                                    ) : (
                                        line.title
                                    )}
                                </h3>
                                <small>
                                    {line.platform} · {line.region}
                                </small>
                                <p>{line.seller}</p>
                                <strong>{line.available ? euro(line.price) : 'Unavailable'}</strong>
                            </div>
                            {!checkout && (
                                <button
                                    aria-label={'Remove ' + line.title}
                                    disabled={busy}
                                    onClick={() => saveCart(cart.filter((id) => id !== line.id))}
                                >
                                    <Trash2 size={21} />
                                </button>
                            )}
                        </div>
                    ))}
                    <Link className="text-link" to={checkout ? '/cart' : '/store'}>
                        ← {checkout ? 'Edit cart' : 'Continue shopping'}
                    </Link>
                </section>
                <aside className="panel summary">
                    <h2>Order summary</h2>
                    <p>
                        {cart.length} {cart.length === 1 ? 'offer' : 'offers'} · Digital delivery
                    </p>
                    <div className="total">
                        Total <strong data-testid="order-total">{euro(data.total)}</strong>
                    </div>
                    {unavailable && <p role="alert">Remove unavailable offers from your cart to continue.</p>}
                    {checkout ? (
                        <>
                            <h3>
                                <CreditCard /> Simulated payment
                            </h3>
                            <p>No real charge. You’ll receive demo keys only.</p>
                            {error && (
                                <p role="alert" data-testid="payment-error">
                                    {error}
                                </p>
                            )}
                            <button
                                className="primary"
                                data-testid="pay-success"
                                disabled={unavailable || busy}
                                onClick={() => pay('success')}
                            >
                                {busy
                                    ? 'Processing…'
                                    : attempt.current
                                      ? 'Retry payment'
                                      : 'Pay ' + euro(data.total)}
                            </button>
                            <button
                                className="secondary"
                                data-testid="pay-decline"
                                disabled={busy || unavailable || !!attempt.current}
                                onClick={() => pay('decline')}
                            >
                                Simulate decline
                            </button>
                        </>
                    ) : (
                        <button
                            className="primary"
                            data-testid="checkout"
                            disabled={unavailable}
                            onClick={() => navigate('/checkout')}
                        >
                            Checkout <ArrowRight />
                        </button>
                    )}
                </aside>
            </div>
        </>
    );
}
