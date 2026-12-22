import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { RepositorioDemo } from './datos/demo';
import type { Repositorio } from './datos/repositorio';
import './estilos.css';

/** Con las dos variables de `.env` usa Supabase; sin ellas arranca la demostración. */
async function crearRepositorio(): Promise<Repositorio> {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: clave } = import.meta.env;
  if (!url || !clave) return new RepositorioDemo();
  const [{ createClient }, { RepositorioSupabase }] = await Promise.all([
    import('@supabase/supabase-js'),
    import('./datos/supabase'),
  ]);
  return new RepositorioSupabase(createClient(url, clave));
}

const repo = await crearRepositorio();

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App repo={repo} />
  </StrictMode>,
);
