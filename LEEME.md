# Atlas — guía rápida

Atlas es una app web para entender la economía mundial de forma visual.
Está publicada en <https://4atriasb5.github.io/Atlas/> y GitHub actualiza sus datos sola cada noche.
Hechas la **fase 1** (mapa mundial real + ficha de país), la **fase 2** (fondos y ETFs con buscador inverso), la
**fase 3** (empresas, «Mi lista» sincronizada y alertas) y la **fase 4** (noticias, sectores y «¿por qué se ha movido?»).

## Cómo abrir la app en tu ordenador

1. Abre la carpeta `D:\Atlas` en una terminal (clic derecho en la carpeta → «Abrir en Terminal»).
2. Escribe:

   ```
   npm run abrir
   ```

3. Se abre sola en tu navegador (dirección `http://localhost:5173`).
   Para cerrarla, vuelve a la terminal y pulsa `Ctrl + C`.

## Cómo actualizar los datos

```
npm run datos
```

Descarga los datos nuevos y los guarda en `public/datos/`. Tarda unos segundos
(los datos de comercio solo se vuelven a descargar una vez al mes, porque son anuales;
para forzarlo, usa `npm run datos:todo`).

No suele hacer falta: GitHub lo hace solo cada noche.

## Activar la capa «Bolsa hoy»

La bolsa necesita una clave gratuita de Finnhub:

1. Crea una cuenta gratuita en <https://finnhub.io> y copia tu «API key».
2. En `D:\Atlas`, haz una copia del archivo `.env.example` y llámala `.env`.
3. Ábrela con el Bloc de notas y pega la clave detrás de `FINNHUB_API_KEY=`.
4. Ejecuta `npm run datos`.

El archivo `.env` nunca se sube a internet. No compartas la clave con nadie.

## De dónde salen los datos

| Qué | Fuente | Cada cuánto cambia |
|---|---|---|
| PIB, crecimiento, inflación, paro, exportaciones | Banco Mundial | Una vez al año por país |
| Qué vende cada país y a quién (solo mercancías) | WITS (Banco Mundial / UN Comtrade) | Una vez al año |
| Bolsa de cada país | Finnhub, con fondos cotizados (ETF) en dólares | Cada día |
| Fronteras del mapa | Natural Earth (paquete `world-atlas`) | No cambia |
| Empresas clave | Lista escrita a mano (`src/editorial.ts`) | Cuando se edite |

Las fuentes de fondos, empresas y noticias se explican en sus apartados, más abajo.

## Qué hay en cada carpeta

```
D:\Atlas
├─ catalogos/          listas que puedes editar con el Bloc de notas
│  ├─ fondos.csv              fondos y ETFs con cartera
│  ├─ myinvestor.csv          ETFs de MyInvestor (a mano)
│  ├─ myinvestor-catalogo.csv todos los fondos de MyInvestor (exportado)
│  └─ empresas-extra.csv      empresas de fuera del S&P 500
├─ src/                 la app
│  ├─ App.tsx           barra superior, menú y navegación
│  ├─ PantallaMapa.tsx  mapa del mundo · FichaPais.tsx ficha de país
│  ├─ PantallaFondos.tsx / FichaFondo.tsx      fondos y ETFs
│  ├─ PantallaEmpresas.tsx / FichaEmpresa.tsx  empresas y «Mi lista»
│  ├─ Noticias.tsx · PantallaSectores.tsx      noticias y sectores
│  ├─ Cuenta.tsx · nube.ts                     cuenta, sincronización y alertas
│  ├─ datos.ts · fondos.ts · empresas.ts · mercado.ts   carga de datos y cálculos
│  └─ estilos.css       colores y tipografías
├─ recolector/          los programas que descargan los datos
├─ public/datos/        los datos descargados
├─ .github/workflows/   la actualización y publicación automática diaria
└─ node_modules/        librerías (no se toca; se regenera con «npm install»)
```

## Fondos y ETFs (fase 2)

La sección «Fondos y ETFs» muestra qué empresas lleva dentro cada fondo y permite buscar al revés:
escribes una empresa y ves qué fondos la tienen y con qué peso.

**De dónde salen los datos**

- **Trade Republic:** de su PDF oficial «Universo de inversión» (lista de todo lo que se puede comprar allí).
- **MyInvestor (fondos):** `catalogos/myinvestor-catalogo.csv`, el catálogo exportado de MyInvestor (unos 2.500
  fondos, datos del 28-nov-2026). De ahí salen su comisión, su nivel de riesgo (1 a 7), la inversión mínima y lo que han
  ganado este año y en 1, 3 y 5 años. Para renovarlo, sustituye ese archivo por uno nuevo con las mismas columnas.
  De estos fondos no hay cartera (qué empresas llevan) ni gráfico: las fuentes gratuitas no dan su precio de cada día.
- **MyInvestor (ETFs):** el catálogo no trae ETFs, así que siguen en una lista manual: `catalogos/myinvestor.csv`.
  Cambia `no` por `si` en los que compruebes en tu app; hasta entonces salen como «por confirmar».
- **Carteras:** de los archivos que publican las gestoras iShares, Xtrackers y SPDR.
  Vanguard, Amundi y Fidelity aparecen en la lista pero todavía sin cartera.
- **Comisiones:** las de los fondos de MyInvestor salen de su catálogo; las de los ETFs están escritas a mano en
  `catalogos/fondos.csv` y pueden estar desactualizadas: compruébalas en el documento oficial del fondo.

**Añadir un fondo:** añade una línea a `catalogos/fondos.csv` (las instrucciones están al principio del archivo).

**Actualizar las carteras a mano:**

```
npm run fondos
```

No suele hacer falta: GitHub lo hace solo cada lunes.

## Empresas (fase 3, parte A)

Sección **Empresas** (buscador con filtros), **ficha de empresa** y **Mi lista**.

- **Qué empresas:** las 500 del S&P 500 (las mayores de la bolsa de EE. UU.), que salen de la cartera del fondo
  iShares Core S&P 500, y unas 80 grandes de fuera de él (Santander, ASML, Novo Nordisk, Toyota, Spotify…), que
  están en `catalogos/empresas-extra.csv`. Esa lista la puedes ampliar: las instrucciones están al principio del archivo.
- **Precio e indicadores:** Finnhub, con la misma clave de la capa «Bolsa hoy». Su plan gratuito solo cubre las
  bolsas de EE. UU.; por eso las empresas extranjeras de la lista son las que cotizan también allí (en dólares), y el
  resto de empresas europeas o asiáticas de los fondos tienen una ficha reducida, sin precio.
- **Sectores:** se calculan solo con las empresas del S&P 500, para que sean comparables con el índice.
- **Ingresos y beneficios de cada año:** SEC EDGAR, el registro oficial de EE. UU. No necesita clave, pero
  exige un correo de contacto: va en `.env` como `SEC_CONTACTO=` y como secreto `SEC_CONTACTO` en GitHub.
  Para renovar solo esta parte: `node recolector/empresas.mjs --solo-cuentas` (menos de un minuto).
  Unos pocos bancos y empresas declaran los ingresos con otras etiquetas y salen sin ese gráfico. Las empresas
  extranjeras tampoco lo tienen: la SEC solo da las cuentas de las de EE. UU.
- **Gráficos de precio:** Alpaca (cuenta gratuita de prácticas). Claves `ALPACA_KEY_ID` y `ALPACA_SECRET` en el
  archivo `.env` y como secretos en GitHub. Da precios oficiales: semanales desde 2016, diarios del último año y
  cada 5 minutos de las últimas 5 sesiones (botones 1D y 5D). Se descargan enteros en cada publicación con
  `npm run graficos` (unos 4 minutos) y no se guardan en el proyecto, para que no crezca cada día.
  Twelve Data (`TWELVEDATA_API_KEY`) se sigue usando solo para el tipo de cambio de las monedas.
- **Mi lista:** sin cuenta, se guarda solo en el navegador del dispositivo donde la creas (con cuenta, ver la parte B).

**Actualizar a mano** (tarda unos 10 minutos; la primera vez, cerca de 45):

```
npm run empresas
```

No suele hacer falta: GitHub lo hace solo cada noche.

## Cuenta, lista sincronizada y alertas (fase 3, parte B)

Con el botón **Entrar** (arriba) se entra con el correo, sin contraseña: llega un enlace y al pulsarlo ya estás dentro.
Con la cuenta abierta, «Mi lista» se ve igual en todos los dispositivos y se pueden crear **alertas** desde la ficha
de cada empresa. Los avisos aparecen dentro de la app (campana de arriba y pantalla «Mi lista»); se comprueban al
abrir la app, con el precio de cierre del día.

- **Dónde se guarda:** en Supabase (base de datos gratuita en la nube). Cada persona solo ve sus propios datos.
- **Cómo se activa:** los dos datos del proyecto de Supabase van en `src/nube-config.ts`, y las tablas se crean
  pegando `nube/tablas.sql` en el «SQL Editor» de Supabase. Mientras ese archivo esté vacío, el botón «Entrar»
  no aparece y la lista se guarda solo en el dispositivo.
- **Límite del plan gratuito:** Supabase envía pocos correos por hora (suficiente para uso personal).

## Noticias, sectores y «¿por qué se ha movido?» (fase 4)

- **Noticias:** pantalla nueva con las empresas que más se han movido, los resultados de la semana, los próximos
  resultados, las noticias de «Mi lista» y las del mercado. Cada ficha de empresa tiene también sus noticias.
  Arriba se puede elegir un **sector**: entonces todo se limita a sus empresas y salen dos listas más:
  «Lo importante del sector» (noticias que afectan a todo el sector, buscadas por palabras como *oil* u *OPEC*; la
  lista `TEMAS` de `recolector/noticias.mjs` se puede ampliar) y «Lo más relevante de sus empresas» (ordenadas por
  puntos: tamaño de la empresa, hechos antes que opiniones, lo reciente y las empresas que más se han movido).
  - **Fuente:** Finnhub (la misma clave). Atlas solo guarda el titular, el medio y el enlace a la noticia original.
    Los titulares están en inglés, tal como los publica cada medio.
  - **Etiquetas:** «Sin confirmar» (rumores, fuentes anónimas, «podría»), «Opinión» (alguien opina o recomienda) y
    el tipo de noticia. Se ponen solas buscando palabras clave del titular, sin inteligencia artificial, así que alguna
    vez fallan. Las listas de palabras están al principio de `recolector/noticias.mjs` y se pueden ampliar.
- **Sectores:** agrupa las empresas del S&P 500 por sector, con lo que se ha movido cada uno hoy y en el año. Se
  calcula con los datos de empresas que ya teníamos; no necesita nada nuevo.
- **¿Por qué se ha movido?:** en cada ficha de empresa. Compara la empresa con su sector y con la bolsa en general,
  y mira si ese día presentó resultados o hubo noticias suyas. Habla siempre de *posibles* causas.

**Actualizar a mano** (unos 10 minutos; va después de `npm run empresas`):

```
npm run noticias
```

No suele hacer falta: GitHub lo hace solo cada noche.

## Colores y letra

Fondo azul noche, amarillo para los botones de acción, celeste para enlaces y barras, verde para lo que sube y rojo
para lo que baja. La letra es Figtree (de Google Fonts, gratuita). Todos los colores están al principio de
`src/estilos.css`: cambiando uno ahí cambia en toda la web. Los colores del mapa están en `src/capas.ts`.

## Lo que todavía no hace (fases siguientes)

- **Avisos por correo o notificaciones en el móvil:** de momento los avisos solo se ven dentro de la app.
- **Titulares traducidos al español:** necesitaría una IA de pago; se puede añadir más adelante.
- **Gráfico de precio de los fondos y ETFs:** ninguna fuente gratuita da el precio diario de los fondos europeos
  (Twelve Data lo cobra), así que de momento solo se muestran sus rentabilidades por periodos.
- **Fase 5:** radar de emergentes, tiempo real y X.
