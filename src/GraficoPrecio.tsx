// GRÁFICO DEL PRECIO, estilo «cristal»: periodos (1D, 5D, 1M, 6M, Año, 1A, 5A, Todo), etiqueta al pasar por encima
// y medición de un tramo arrastrando el ratón o el dedo sobre la línea.
// Solo dibuja precios reales: si para un periodo no hay datos suficientes, su botón no aparece.
// 1D y 5D usan la línea de 5 minutos de Alpaca; el resto, cierres diarios (último año) y semanales.

import { type PointerEvent, useMemo, useState } from 'react';
import { numero, pctSigno } from './datos';

const VERDE = '#2ED3A0';
const ROJO = '#F6465D';

const dolares = (v: number, dec = 2) => `${numero(v, dec)} $`;
const diaCorto = (f: string) => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const DIA = 86_400_000;
/** Fecha de un punto; si lleva hora (línea de 5 minutos), también la hora de Nueva York. */
const cuando = (f: string) =>
  f.length > 10
    ? `${new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'America/New_York' })}, ${new Date(f).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' })} (Nueva York)`
    : diaCorto(f);

/** Cifras de la última sesión (de Finnhub). */
export interface DatosDia {
  precio: number;
  cambio: number | null;
  apertura: number | null;
  maximo: number | null;
  minimo: number | null;
  anterior: number | null;
  fecha: string | null;
}

type ClavePeriodo = '1D' | '5D' | '1M' | '6M' | 'Año' | '1A' | '5A' | 'Todo';

/** Fecha desde la que empieza cada periodo, contando hacia atrás desde el último dato. */
function desde(clave: ClavePeriodo, ultimo: Date): Date | null {
  const d = new Date(ultimo);
  switch (clave) {
    case '5D':
      return new Date(ultimo.getTime() - 7 * DIA); // 5 sesiones ≈ una semana natural
    case '1M':
      d.setMonth(d.getMonth() - 1);
      return d;
    case '6M':
      d.setMonth(d.getMonth() - 6);
      return d;
    case 'Año':
      return new Date(Date.UTC(ultimo.getUTCFullYear(), 0, 1));
    case '1A':
      d.setFullYear(d.getFullYear() - 1);
      return d;
    case '5A':
      d.setFullYear(d.getFullYear() - 5);
      return d;
    default:
      return null;
  }
}

/** Puntos del periodo, más el último cierre anterior para medir la variación desde ahí. */
function recortar(puntos: [string, number][], clave: ClavePeriodo): [string, number][] {
  if (!puntos.length) return [];
  const inicio = desde(clave, new Date(puntos[puntos.length - 1][0]));
  if (!inicio) return puntos;
  const corte = inicio.toISOString().slice(0, 10);
  const primero = puntos.findIndex((p) => p[0] >= corte);
  if (primero < 0) return [];
  return puntos.slice(Math.max(0, primero - 1));
}

const ETIQUETAS: Record<ClavePeriodo, string> = {
  '1D': '1D',
  '5D': '5D',
  '1M': '1M',
  '6M': '6M',
  Año: 'Este año',
  '1A': '1A',
  '5A': '5A',
  Todo: 'Todo',
};
const AYUDA: Record<ClavePeriodo, string> = {
  '1D': 'Último día',
  '5D': 'Últimas 5 sesiones',
  '1M': 'Último mes',
  '6M': 'Últimos 6 meses',
  Año: 'Desde el 1 de enero',
  '1A': 'Último año',
  '5A': 'Últimos 5 años',
  Todo: 'Todo el historial',
};

/** Fecha (en Nueva York) de un punto con hora: sirve para separar las sesiones de bolsa. */
const fechaNY = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

interface Props {
  /** cierres diarios o semanales [fecha, precio] */
  puntos: [string, number][];
  /** precio cada 5 minutos de las últimas sesiones [fecha y hora, precio] */
  intradia?: [string, number][];
  dia?: DatosDia | null;
}

export function GraficoPrecio({ puntos, intradia = [], dia }: Props) {
  // última sesión de la línea de 5 minutos
  const sesion = useMemo(() => {
    if (!intradia.length) return [];
    const ultima = fechaNY(intradia[intradia.length - 1][0]);
    return intradia.filter((p) => fechaNY(p[0]) === ultima);
  }, [intradia]);

  const serieDe = (c: ClavePeriodo): [string, number][] => {
    if (c === '1D') return sesion;
    if (c === '5D' && intradia.length >= 4) return intradia;
    return recortar(puntos, c);
  };

  const periodos = useMemo(() => {
    const lista: ClavePeriodo[] = [];
    if (sesion.length >= 4 || dia) lista.push('1D');
    // Un periodo sale si recorta de verdad el historial (si no, sería igual que «Todo») y tiene al menos 4 precios.
    // Así una empresa recién salida a bolsa no muestra cinco botones con la misma línea.
    const recorta = (c: ClavePeriodo) => {
      if (!puntos.length) return false;
      const inicio = desde(c, new Date(puntos[puntos.length - 1][0]));
      return !!inicio && inicio.toISOString().slice(0, 10) > puntos[0][0];
    };
    if (intradia.length >= 4 || (recorta('5D') && serieDe('5D').length >= 4)) lista.push('5D');
    for (const c of ['1M', '6M', 'Año', '1A', '5A'] as ClavePeriodo[]) if (recorta(c) && serieDe(c).length >= 4) lista.push(c);
    if (puntos.length >= 4) lista.push('Todo');
    return lista;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puntos, intradia, sesion, dia]);

  const [periodo, setPeriodo] = useState<ClavePeriodo>(() =>
    periodos.includes('1A') ? '1A' : periodos.includes('Todo') ? 'Todo' : periodos[periodos.length - 1],
  );
  const elegir = (c: ClavePeriodo) => {
    setPeriodo(c);
    setTramo(null);
  };

  const serie = useMemo(
    () => serieDe(periodo),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [puntos, intradia, sesion, periodo],
  );
  // En 1D la variación se mide desde el cierre anterior, como en cualquier web de bolsa.
  const base = periodo === '1D' && dia?.anterior ? dia.anterior : null;
  const [sobre, setSobre] = useState<number | null>(null);
  const [tramo, setTramo] = useState<{ a: number; b: number } | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

  return (
    <div className="grafico-cristal cristal">
      <div className="grafico-periodos" role="group" aria-label="Periodo del gráfico">
        {periodos.map((c) => (
          <button key={c} type="button" title={AYUDA[c]} className={c === periodo ? 'activo' : ''} aria-pressed={c === periodo} onClick={() => elegir(c)}>
            {ETIQUETAS[c]}
          </button>
        ))}
      </div>
      {periodo === '1D' && dia && serie.length < 2 ? (
        <Dia dia={dia} />
      ) : serie.length > 1 ? (
        <>
          <Linea
            serie={serie}
            base={base}
            sobre={sobre}
            setSobre={setSobre}
            tramo={tramo}
            setTramo={setTramo}
            arrastrando={arrastrando}
            setArrastrando={setArrastrando}
            periodo={periodo}
          />
          {periodo === '1D' && dia && <Dia dia={dia} resumido />}
        </>
      ) : (
        <p className="tenue">No hay precios suficientes para este periodo.</p>
      )}
    </div>
  );
}

// ───────────── La línea ─────────────

interface PropsLinea {
  serie: [string, number][];
  /** precio desde el que se mide la variación (en 1D, el cierre anterior) */
  base: number | null;
  sobre: number | null;
  setSobre: (i: number | null) => void;
  tramo: { a: number; b: number } | null;
  setTramo: (t: { a: number; b: number } | null) => void;
  arrastrando: boolean;
  setArrastrando: (v: boolean) => void;
  periodo: ClavePeriodo;
}

function Linea({ serie, base, sobre, setSobre, tramo, setTramo, arrastrando, setArrastrando, periodo }: PropsLinea) {
  const n = serie.length;
  const valores = serie.map((p) => p[1]);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const ANCHO = 1000;
  const ALTO = 280;
  const x = (i: number) => (i / (n - 1)) * ANCHO;
  const y = (v: number) => 14 + (1 - (v - min) / (max - min || 1)) * (ALTO - 28);
  const linea = serie.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(' ');
  const inicio = base ?? valores[0];
  const variacion = (valores[n - 1] / inicio - 1) * 100;
  const color = variacion >= 0 ? VERDE : ROJO;

  const indice = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - caja.left) / caja.width) * (n - 1))));
  };
  const bajar = (e: PointerEvent<HTMLDivElement>) => {
    const i = indice(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrastrando(true);
    setTramo({ a: i, b: i });
  };
  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const i = indice(e);
    setSobre(i);
    if (arrastrando && tramo) setTramo({ a: tramo.a, b: i });
  };
  const subir = () => {
    setArrastrando(false);
    if (tramo && tramo.a === tramo.b) setTramo(null); // un toque sin arrastrar borra la medición
  };

  // Semanal o diario: si entre dos precios hay más de 3 días, son cierres semanales.
  const semanal = (i: number) => i > 0 && new Date(serie[i][0]).getTime() - new Date(serie[i - 1][0]).getTime() > 4 * DIA;
  const punto = sobre !== null && sobre < n ? serie[sobre] : null;
  const desdeInicio = punto ? (punto[1] / inicio - 1) * 100 : null;

  const izq = tramo ? Math.min(tramo.a, tramo.b) : 0;
  const der = tramo ? Math.max(tramo.a, tramo.b) : 0;
  const hayTramo = tramo !== null && der > izq;
  const varTramo = hayTramo ? (serie[der][1] / serie[izq][1] - 1) * 100 : 0;
  const difTramo = hayTramo ? serie[der][1] - serie[izq][1] : 0;
  const pctX = (i: number) => (i / (n - 1)) * 100;

  return (
    <>
      <div className="grafico-resumen">
        {hayTramo ? (
          <p>
            <span className="tenue">
              Del {cuando(serie[izq][0])} al {cuando(serie[der][0])}:
            </span>{' '}
            <strong className={varTramo >= 0 ? 'sube' : 'baja'}>
              {pctSigno(varTramo, 2)} ({difTramo >= 0 ? '+' : '−'}
              {dolares(Math.abs(difTramo))})
            </strong>{' '}
            <button type="button" className="boton-texto" onClick={() => setTramo(null)}>
              Quitar
            </button>
          </p>
        ) : (
          <p>
            <span className="tenue">{AYUDA[periodo]}:</span>{' '}
            <strong className={variacion >= 0 ? 'sube' : 'baja'}>{pctSigno(variacion, 2)}</strong>
            <span className="tenue pequeño"> · arrastra sobre el gráfico para medir un tramo</span>
          </p>
        )}
      </div>
      <div
        className="precio-grafico grafico-puntos"
        onPointerDown={bajar}
        onPointerMove={mover}
        onPointerUp={subir}
        onPointerCancel={subir}
        onPointerLeave={() => !arrastrando && setSobre(null)}
        role="img"
        aria-label={`Precio de la acción: de ${dolares(valores[0])} el ${cuando(serie[0][0])} a ${dolares(valores[n - 1])} el ${cuando(serie[n - 1][0])}`}
      >
        <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="relleno-precio" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.22" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {hayTramo && <rect x={x(izq)} y={0} width={x(der) - x(izq)} height={ALTO} fill="rgba(253,199,0,0.08)" />}
          <path d={`${linea} L${ANCHO} ${ALTO} L0 ${ALTO} Z`} fill="url(#relleno-precio)" />
          <path d={linea} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <span className="precio-tope arriba">{dolares(max, max >= 100 ? 0 : 2)}</span>
        <span className="precio-tope abajo">{dolares(min, min >= 100 ? 0 : 2)}</span>
        {hayTramo && (
          <>
            <i className="tramo-borde" style={{ left: `${pctX(izq)}%` }} />
            <i className="tramo-borde" style={{ left: `${pctX(der)}%` }} />
          </>
        )}
        {punto && sobre !== null && (
          <>
            <i className="precio-raya" style={{ left: `${pctX(sobre)}%` }} />
            <i className="precio-horizontal" style={{ top: `${(y(punto[1]) / ALTO) * 100}%` }} />
            <i className="precio-punto" style={{ left: `${pctX(sobre)}%`, top: `${(y(punto[1]) / ALTO) * 100}%` }} />
            <span className="precio-pastilla" style={{ top: `${(y(punto[1]) / ALTO) * 100}%` }}>
              {dolares(punto[1])}
            </span>
            <div className={`precio-etiqueta cristal ${pctX(sobre) > 60 ? 'a-la-izquierda' : ''}`} style={{ left: `${pctX(sobre)}%` }}>
              <div className="tenue pequeño">{semanal(sobre) && punto[0].length === 10 ? `Semana del ${cuando(punto[0])}` : cuando(punto[0])}</div>
              <div className="etiqueta-fila">
                <span className="tenue">Cierre</span>
                <strong>{dolares(punto[1])}</strong>
              </div>
              {desdeInicio !== null && (sobre > 0 || base !== null) && (
                <div className="etiqueta-fila">
                  <span className="tenue">{base !== null ? 'Desde el cierre anterior' : 'Desde el inicio'}</span>
                  <strong className={desdeInicio >= 0 ? 'sube' : 'baja'}>{pctSigno(desdeInicio, 2)}</strong>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <div className="precio-fechas tenue pequeño">
        <span>{cuando(serie[0][0])}</span>
        <span>{cuando(serie[n - 1][0])}</span>
      </div>
    </>
  );
}

// ───────────── 1D: las cifras del día ─────────────

function Dia({ dia, resumido = false }: { dia: DatosDia; resumido?: boolean }) {
  const { precio, minimo, maximo, apertura, anterior } = dia;
  const hayRango = minimo !== null && maximo !== null && maximo > minimo;
  const donde = (v: number) => (hayRango ? Math.max(0, Math.min(100, ((v - minimo!) / (maximo! - minimo!)) * 100)) : 50);
  const filas: [string, number | null][] = [
    ['Apertura', apertura],
    ['Máximo del día', maximo],
    ['Mínimo del día', minimo],
    ['Cierre anterior', anterior],
  ];
  if (resumido) {
    return (
      <div className="grafico-dia dia-resumido">
        <p className="tenue pequeño">Cifras de la sesión{dia.fecha ? ` del ${diaCorto(dia.fecha)}` : ''}</p>
        <div className="dia-cifras">
          {filas.map(([rotulo, v]) => (
            <div key={rotulo} className="cifra cristal">
              <div className="cifra-rotulo">{rotulo}</div>
              <div className="cifra-valor">{v !== null ? dolares(v) : '—'}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="grafico-dia">
      <p>
        <span className="tenue">{dia.fecha ? `Sesión del ${diaCorto(dia.fecha)}` : 'Última sesión'}:</span>{' '}
        <strong className={(dia.cambio ?? 0) >= 0 ? 'sube' : 'baja'}>{dia.cambio !== null ? pctSigno(dia.cambio, 2) : '—'}</strong>{' '}
        <span className="tenue">· {dolares(precio)}</span>
      </p>
      {hayRango && (
        <div className="dia-rango">
          <div className="dia-barra">
            {anterior !== null && <i className="dia-marca anterior" style={{ left: `${donde(anterior)}%` }} title="Cierre anterior" />}
            {apertura !== null && <i className="dia-marca apertura" style={{ left: `${donde(apertura)}%` }} title="Apertura" />}
            <i className="dia-marca actual" style={{ left: `${donde(precio)}%` }} title="Último precio" />
          </div>
          <div className="precio-fechas tenue pequeño">
            <span>Mínimo {dolares(minimo!)}</span>
            <span>Máximo {dolares(maximo!)}</span>
          </div>
          <p className="tenue pequeño">
            Rayas: <span style={{ color: '#fff' }}>blanca = último precio</span> ·{' '}
            <span style={{ color: 'var(--naranja)' }}>amarilla = apertura</span> · gris = cierre anterior
          </p>
        </div>
      )}
      <div className="dia-cifras">
        {filas.map(([rotulo, v]) => (
          <div key={rotulo} className="cifra cristal">
            <div className="cifra-rotulo">{rotulo}</div>
            <div className="cifra-valor">{v !== null ? dolares(v) : '—'}</div>
          </div>
        ))}
      </div>
      <p className="tenue pequeño">
        Atlas todavía no tiene la línea de esta sesión: se muestran solo sus cifras. Se completa en la próxima
        actualización.
      </p>
    </div>
  );
}
