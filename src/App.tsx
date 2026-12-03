// Armazón de la app: barra superior, cinta de mercados, menú lateral y la pantalla que toque.
// La pantalla se decide por la dirección: "#/" es el mapa y "#/pais/ESP" es la ficha de España.

import { useEffect, useMemo, useState } from 'react';
import type { ClaveCapa } from './capas';
import { type Datos, cargarDatos, fechaCorta, paisesConDatos, pctSigno } from './datos';
import { BotonCuenta, PanelAvisos } from './Cuenta';
import { useLista } from './empresas';
import { FichaEmpresa } from './FichaEmpresa';
import { FichaFondo } from './FichaFondo';
import { FichaPais } from './FichaPais';
import { PantallaNoticias } from './Noticias';
import { PantallaEmpresas } from './PantallaEmpresas';
import { PantallaFondos } from './PantallaFondos';
import { PantallaMapa } from './PantallaMapa';
import { PantallaSectores } from './PantallaSectores';

function recordar(clave: string, porDefecto: string): string {
  try {
    return localStorage.getItem(clave) ?? porDefecto;
  } catch {
    return porDefecto;
  }
}
function guardar(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    /* si el navegador no deja guardar, simplemente no se recuerda */
  }
}

function useRuta(): string {
  const [ruta, setRuta] = useState(() => window.location.hash.replace(/^#/, '') || '/');
  useEffect(() => {
    const alCambiar = () => {
      setRuta(window.location.hash.replace(/^#/, '') || '/');
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);
  return ruta;
}

// Iconos del menú (trazos de 24 × 24).
const ICONOS: Record<string, string> = {
  mapa: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18',
  paises: 'M5 21V4M5 4h11l-2 4 2 4H5',
  fondos: 'M4 7h16v12H4zM8 7V5h8v2M4 12h16',
  empresas: 'M4 21V8l6-4v17M10 21h10V11l-10-3M14 14h2M14 17h2',
  noticias: 'M5 4h12v16H7a2 2 0 0 1-2-2zM17 8h2v10a2 2 0 0 1-2 2M8 8h6M8 12h6M8 16h4',
  sectores: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  lista: 'M12 3.5l2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6L3.3 9.9l6-.9z',
  radar: 'M12 12l6-6M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5',
};

function Icono({ nombre }: { nombre: keyof typeof ICONOS }) {
  return (
    <span className="menu-icono" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONOS[nombre]} />
      </svg>
    </span>
  );
}

const PROXIMAS = [
  ['Radar de emergentes', 'Fase 5'],
];

export function App() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [experto, setExperto] = useState(() => recordar('atlas-modo', 'sencillo') === 'experto');
  const [capa, setCapa] = useState<ClaveCapa | null>(null);
  const [seleccion, setSeleccion] = useState(() => recordar('atlas-pais', 'ESP'));
  const [busqueda, setBusqueda] = useState('');
  const ruta = useRuta();
  const miLista = useLista();

  useEffect(() => {
    cargarDatos()
      .then(setDatos)
      .catch((e: Error) => setError(e.message));
  }, []);

  const cambiarModo = (x: boolean) => {
    setExperto(x);
    guardar('atlas-modo', x ? 'experto' : 'sencillo');
  };
  const seleccionar = (iso3: string) => {
    setSeleccion(iso3);
    guardar('atlas-pais', iso3);
  };

  const nombres = useMemo(() => (datos ? paisesConDatos(datos) : []), [datos]);

  const buscar = (texto: string) => {
    setBusqueda(texto);
    const limpio = texto.trim().toLocaleLowerCase('es');
    const encontrado = nombres.find((p) => p.nombre.toLocaleLowerCase('es') === limpio);
    if (encontrado) {
      seleccionar(encontrado.iso3);
      window.location.hash = `#/pais/${encontrado.iso3}`;
      setBusqueda('');
    }
  };

  const enFicha = ruta.startsWith('/pais/');
  const isoFicha = enFicha ? ruta.split('/')[2]?.toUpperCase() : null;
  const enFondos = ruta === '/fondos' || ruta.startsWith('/fondo/');
  const isinFondo = ruta.startsWith('/fondo/') ? ruta.split('/')[2]?.toUpperCase() : null;
  const enEmpresas = ruta === '/empresas' || ruta.startsWith('/empresa/');
  // La ficha de empresa va por símbolo (#/empresa/AAPL) o, si Atlas no tiene su precio, por nombre (#/empresa/~Nombre).
  let claveEmpresa: string | null = null;
  if (ruta.startsWith('/empresa/')) {
    try {
      claveEmpresa = decodeURIComponent(ruta.slice('/empresa/'.length));
    } catch {
      claveEmpresa = ruta.slice('/empresa/'.length);
    }
  }
  const enLista = ruta === '/lista';
  const enNoticias = ruta === '/noticias' || ruta.startsWith('/noticias/');
  let sectorNoticias: string | null = null;
  if (ruta.startsWith('/noticias/')) {
    try {
      sectorNoticias = decodeURIComponent(ruta.slice('/noticias/'.length));
    } catch {
      sectorNoticias = null;
    }
  }
  const enSectores = ruta === '/sectores' || ruta.startsWith('/sectores/');
  let sectorElegido: string | null = null;
  if (ruta.startsWith('/sectores/')) {
    try {
      sectorElegido = decodeURIComponent(ruta.slice('/sectores/'.length));
    } catch {
      sectorElegido = null;
    }
  }
  // estas pantallas cargan sus propios datos
  const sinDatosGenerales = enFondos || enEmpresas || enLista || enNoticias || enSectores;
  const enMapa = !enFicha && !sinDatosGenerales;
  const hayBolsa = !!datos && Object.keys(datos.bolsas).length > 0;
  // Si hay datos de bolsa, el mapa arranca con esa capa; si no, con el crecimiento del PIB.
  const capaActiva: ClaveCapa = capa ?? (hayBolsa ? 'bolsa' : 'crecimiento');

  const cinta = datos
    ? [
        ...(['USA', 'ESP', 'DEU', 'JPN', 'CHN'] as const).map((k) => [datos.paises[k]?.nombre ?? k, datos.bolsas[k]] as const),
        ...Object.values(datos.bolsasExtra).map((b) => [b.nombre, b] as const),
      ].filter(([, b]) => b)
    : [];

  return (
    <div className="app">
      <header className="barra">
        <a href="#/" className="logo" aria-label="Atlas, ir al mapa">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FDC700" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" />
          </svg>
          <span>Atlas</span>
        </a>
        <label htmlFor="buscador" className="oculto">
          Buscar un país
        </label>
        <input
          id="buscador"
          className="buscador"
          type="search"
          list="lista-paises"
          placeholder="Busca un país: España, Japón, Brasil…"
          value={busqueda}
          onChange={(e) => buscar(e.target.value)}
          autoComplete="off"
        />
        <datalist id="lista-paises">
          {nombres.map((p) => (
            <option key={p.iso3} value={p.nombre} />
          ))}
        </datalist>
        <div className="modo" role="group" aria-label="Nivel de explicación">
          <button type="button" className={!experto ? 'activo' : ''} aria-pressed={!experto} onClick={() => cambiarModo(false)}>
            Modo sencillo
          </button>
          <button type="button" className={experto ? 'activo' : ''} aria-pressed={experto} onClick={() => cambiarModo(true)}>
            Modo experto
          </button>
        </div>
        <BotonCuenta />
        <span className="actualizado">
          <i />
          {datos ? `Datos del ${fechaCorta(datos.actualizado)}` : 'Cargando…'}
        </span>
      </header>

      {cinta.length > 0 && (
        <div className="cinta" aria-label="Mercados hoy">
          {cinta.map(([nombre, b]) => (
            <span key={nombre} className="cinta-item" title={experto ? `${b.nombre} (${b.simbolo})` : undefined}>
              <span className="tenue">{experto ? b.simbolo : nombre}</span>
              <strong>{b.cierre.toFixed(2).replace('.', ',')}</strong>
              <span className={b.cambioPct >= 0 ? 'sube' : 'baja'}>{pctSigno(b.cambioPct)}</span>
            </span>
          ))}
        </div>
      )}

      <div className="cuerpo">
        <nav className="menu" aria-label="Secciones">
          <a href="#/" className={enMapa ? 'activo' : ''} aria-current={enMapa ? 'page' : undefined}>
            <Icono nombre="mapa" />
            Mapa del mundo
          </a>
          <a href={`#/pais/${seleccion}`} className={enFicha ? 'activo' : ''} aria-current={enFicha ? 'page' : undefined}>
            <Icono nombre="paises" />
            Países
          </a>
          <a href="#/fondos" className={enFondos ? 'activo' : ''} aria-current={enFondos ? 'page' : undefined}>
            <Icono nombre="fondos" />
            Fondos y ETFs
          </a>
          <a href="#/empresas" className={enEmpresas ? 'activo' : ''} aria-current={enEmpresas ? 'page' : undefined}>
            <Icono nombre="empresas" />
            Empresas
          </a>
          <a href="#/noticias" className={enNoticias ? 'activo' : ''} aria-current={enNoticias ? 'page' : undefined}>
            <Icono nombre="noticias" />
            Noticias
          </a>
          <a href="#/sectores" className={enSectores ? 'activo' : ''} aria-current={enSectores ? 'page' : undefined}>
            <Icono nombre="sectores" />
            Sectores
          </a>
          <a href="#/lista" className={enLista ? 'activo' : ''} aria-current={enLista ? 'page' : undefined}>
            <Icono nombre="lista" />
            Mi lista
            {miLista.length > 0 && <small> · {miLista.length}</small>}
          </a>
          {PROXIMAS.map(([nombre, fase]) => (
            <span key={nombre} className="menu-proximo" aria-disabled="true">
              <Icono nombre="radar" />
              {nombre}
              <small>{fase}</small>
            </span>
          ))}
        </nav>

        <main className="principal">
          {error && (
            <section className="panel">
              <h1>No se han podido cargar los datos</h1>
              <p>{error}</p>
            </section>
          )}
          {!datos && !error && !sinDatosGenerales && <section className="panel tenue">Cargando datos…</section>}
          {datos && enFicha && isoFicha && <FichaPais datos={datos} iso3={isoFicha} experto={experto} />}
          {enFondos && !error && (isinFondo ? <FichaFondo isin={isinFondo} experto={experto} /> : <PantallaFondos experto={experto} />)}
          {enEmpresas && !error && (claveEmpresa ? <FichaEmpresa clave={claveEmpresa} experto={experto} /> : <PantallaEmpresas experto={experto} soloLista={false} />)}
          {enNoticias && !error && <PantallaNoticias experto={experto} sector={sectorNoticias} />}
          {enSectores && !error && <PantallaSectores experto={experto} sector={sectorElegido} />}
          {enLista && !error && <PanelAvisos />}
          {enLista && !error && <PantallaEmpresas experto={experto} soloLista />}
          {datos && enMapa && (
            <PantallaMapa
              datos={datos}
              experto={experto}
              capa={capaActiva}
              alCambiarCapa={setCapa}
              seleccion={seleccion}
              alSeleccionar={seleccionar}
            />
          )}
        </main>
      </div>
    </div>
  );
}
