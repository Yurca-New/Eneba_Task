import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Flame, Sparkles } from 'lucide-react';
import { art, useResource, type Game } from '../api';
import { Card, Status } from '../ui';

type Section = { heading: string; href: string; action: string };
function Banner() {
    const { data, ...state } = useResource<Section & { art_id: number; caption: string }>('home/banner');
    if (!data) return <Status {...state} />;
    return (
        <Link className="hero" to={data.href} style={{ backgroundImage: `url("${art(data.art_id, true)}")` }}>
            <div>
                <h1>{data.heading}</h1>
                <p>{data.caption}</p>
                <span className="primary">
                    {data.action}
                    <ArrowRight size={19} />
                </span>
            </div>
        </Link>
    );
}

function Shelf({ slug }: { slug: string }) {
    const { data, ...state } = useResource<Section & { items: Game[] }>('home/' + slug);
    if (!data) return <Status {...state} />;
    return (
        <section className="shelf">
            <div className="section-title">
                <h2>
                    {slug === 'deals' ? <Flame /> : <Sparkles />}
                    {data.heading}
                </h2>
                <Link to={data.href}>
                    {data.action}
                    <ChevronRight size={18} />
                </Link>
            </div>
            <div className="rail">
                {data.items.map((game) => (
                    <Card key={game.id} game={game} />
                ))}
            </div>
        </section>
    );
}

export default function Home() {
    return (
        <>
            <Banner />
            <Shelf slug="deals" />
            <Shelf slug="new-releases" />
        </>
    );
}
