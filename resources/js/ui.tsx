import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gamepad2, LoaderCircle, RotateCw, Globe2, Monitor } from 'lucide-react';
import { art, euro, type Game } from './api';

export function Status({ error, retry }: { error?: string; retry?: () => void }) {
    return error ? (
        <div className="notice" role="alert">
            {error}
            {retry && (
                <button className="text-link" onClick={retry}>
                    <RotateCw size={16} /> Try again
                </button>
            )}
        </div>
    ) : (
        <div className="loading" role="status">
            <LoaderCircle className="animate-spin" aria-hidden /> Loading…
        </div>
    );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
    return (
        <section className="panel empty">
            <Gamepad2 size={54} />
            <h2>{title}</h2>
            {children}
            <Link className="primary" to="/store">
                Explore all games <ArrowRight />
            </Link>
        </section>
    );
}

export function Cover({ game }: { game: Pick<Game, 'title' | 'art_id'> }) {
    const [failed, setFailed] = useState(false);
    return (
        <div className="cover">
            {failed || !game.art_id ? (
                <span>
                    <Gamepad2 />
                    {game.title}
                </span>
            ) : (
                <img src={art(game.art_id)} alt="" onError={() => setFailed(true)} />
            )}
        </div>
    );
}

export function Card({ game }: { game: Game }) {
    return (
        <Link className="card" to={'/product/' + game.slug} data-testid={'card-' + game.slug}>
            <div className="card-art">
                <Cover game={game} />
                {game.discount > 0 && <span className="discount">−{game.discount}%</span>}
                <span className="platform">
                    <Monitor size={14} />
                    {game.platform}
                </span>
            </div>
            <div className="card-text">
                <h3>
                    {game.title} {game.platform} Key
                </h3>
                <div className="region">
                    <Globe2 size={13} />
                    {game.region}
                </div>
                {game.price === null ? (
                    <b className="muted">Sold out</b>
                ) : (
                    <>
                        <small>From {game.previous && <s>{euro(game.previous)}</s>}</small>
                        <strong>{euro(game.price)}</strong>
                    </>
                )}
            </div>
        </Link>
    );
}
