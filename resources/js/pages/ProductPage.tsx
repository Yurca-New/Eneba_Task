import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, CircleCheck, Globe2, KeyRound, Monitor, ShoppingCart, Store } from 'lucide-react';
import { useResource, euro, type Product } from '../api';
import { Cover, Status } from '../ui';
import { useShop } from '../shop';

export default function ProductPage() {
    const { slug } = useParams();
    const { cart, saveCart } = useShop();
    const navigate = useNavigate();
    const { data: game, ...state } = useResource<Product>('products/' + encodeURIComponent(slug!));
    const [selected, select] = useState<number>();
    if (!game)
        return (
            <>
                <Link className="text-link" to="/store">
                    ← Game store
                </Link>
                <Status {...state} />
            </>
        );
    const choice =
        game.offers.find((o) => o.id === selected && o.available) || game.offers.find((o) => o.available);
    const added = choice && cart.includes(choice.id);
    const full = cart.length >= 10 && !added;
    function add() {
        if (!choice || full) return;
        if (!added) saveCart([...cart, choice.id]);
        navigate('/cart');
    }
    return (
        <>
            <nav className="crumbs">
                <Link to="/">Home</Link>
                <ChevronRight />
                <Link to="/store">Game store</Link>
                <ChevronRight />
                {game.title}
            </nav>
            <div className="detail">
                <Cover game={game} />
                <div className="info">
                    <h1>
                        {game.title} {game.platform} Key <span>{game.region.toUpperCase()}</span>
                    </h1>
                    <p>
                        <Monitor />
                        {game.platform}
                    </p>
                    <p>
                        <Globe2 />
                        {game.region} activation
                    </p>
                    <p>
                        <KeyRound />
                        Digital key · Demo
                    </p>
                </div>
                <section className="panel buy">
                    {choice ? (
                        <>
                            <div className="flex items-center gap-2">
                                <Store size={19} />
                                {choice.seller}
                            </div>
                            <strong>{euro(choice.price)}</strong>
                            <button
                                className="primary w-full"
                                disabled={full}
                                onClick={add}
                                data-testid="add-to-cart"
                            >
                                <ShoppingCart size={21} />
                                {added ? 'Go to cart' : 'Add to cart'}
                            </button>
                            {full && (
                                <Link className="text-link" to="/cart">
                                    Cart full · Review 10 items
                                </Link>
                            )}
                            <small>Demo purchase · No real charges</small>
                        </>
                    ) : (
                        <h2>Sold out</h2>
                    )}
                </section>
            </div>
            <div className="detail-bottom">
                <section>
                    <h2>Seller offers</h2>
                    {game.offers.map((o, i) => (
                        <button
                            className="offer"
                            aria-pressed={choice?.id === o.id}
                            key={o.id}
                            disabled={!o.available}
                            data-testid={'offer-' + String.fromCharCode(97 + i)}
                            onClick={() => select(o.id)}
                        >
                            <CircleCheck size={20} />
                            <span>{o.seller}</span>
                            {o.available && o.price === game.price && <small>Best price</small>}
                            <b>{o.available ? euro(o.price) : 'Sold out'}</b>
                        </button>
                    ))}
                </section>
                <section>
                    <h2>About the game</h2>
                    <p>{game.description}</p>
                    <p className="muted mt-3">
                        {game.genre} · Released {game.released}
                    </p>
                </section>
            </div>
        </>
    );
}
