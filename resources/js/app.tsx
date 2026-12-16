import { createRoot } from 'react-dom/client';
import '../css/app.css';

const root = createRoot(document.getElementById('root')!);
fetch('/api/health').then(r => r.json()).then(data => root.render(<h1>KeyArcade · {data.status}</h1>));
