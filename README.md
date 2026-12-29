# OptiChek — sitio web

Sitio estático de una sola página para **OptiChek**, listo para desplegar en [Vercel](https://vercel.com).
No tiene build, dependencias ni paso de compilación: son archivos estáticos que se sirven tal cual.

Repositorio: [`ventiladortactico/optichek`](https://github.com/ventiladortactico/optichek).

## Contenido

| Archivo | Uso |
| --- | --- |
| `index.html` | Página principal (contenido, SEO, JSON-LD). |
| `styles.css` | Estilos, fuentes autoalojadas y responsive. |
| `script.js` | Menú móvil, pestañas, animaciones de scroll, copiar SHA-256 y año del pie. |
| `404.html` | Página de error personalizada. |
| `assets/` | Logo, iconos, imagen Open Graph y fuentes Inter / JetBrains Mono (OFL). |
| `site.webmanifest` | Manifiesto PWA. |
| `robots.txt`, `sitemap.xml` | Rastreo e indexación. |
| `vercel.json` | Cabeceras de seguridad, CSP y caché. |
| `scripts/actualizar-release.mjs` | Sincroniza versión, fecha, tamaño y SHA-256 con el último release de GitHub. |

## Probar en local

Cualquier servidor estático sirve. Por ejemplo:

```powershell
npx --yes serve .
```

o

```powershell
python -m http.server 8080
```

Luego abrí `http://localhost:8080/`. También podés abrir `index.html` con doble clic, aunque las rutas absolutas de `404.html` y las cabeceras de `vercel.json` solo se aplican al servir el sitio.

## Desplegar en Vercel

### Desde la web (recomendado)

1. En [vercel.com/new](https://vercel.com/new), importá el repositorio público `ventiladortactico/optichek` (si no aparece en la lista, recargá la página o buscá `ventiladortactico/optichek`).
2. Configuración del proyecto:
   - **Project Name:** `optichek` (para que el dominio por defecto sea `https://optichek.vercel.app`)
   - **Framework Preset:** `Other`
   - **Root Directory:** `./`
   - **Build Command:** vacío (sin build)
   - **Output Directory:** `./` (o dejar vacío)
   - **Install Command:** vacío
3. Desplegá.

> No importes el repo de la app (`diagnostico_pc`): contiene Python y Vercel intenta construirlo como función, además de que no tiene los archivos del sitio.

### Con la CLI

```powershell
npx vercel          # primera vez: vincula el proyecto
npx vercel --prod   # publica en producción
```

### Dominio

El sitio está configurado para `https://optichek.vercel.app`.
En Vercel, el subdominio `optichek.vercel.app` se asigna si el proyecto se llama **`optichek`** (o si agregás ese dominio al proyecto). Si usás otro nombre o un dominio propio, actualizá la URL en:

- `index.html`: `<link rel="canonical">`, `og:url`, `og:image`, `twitter:image` y `"url"` / `"image"` del JSON-LD.
- `robots.txt`: línea `Sitemap:`.
- `sitemap.xml`: `<loc>`.

## Actualizar cuando sale un release nuevo

El sitio muestra la versión, la fecha de publicación, el tamaño y el SHA-256 de `OptiChek.exe`. Para sincronizarlos con el último release público de `ventiladortactico/Diagnostico-PC`:

```powershell
node scripts/actualizar-release.mjs
node scripts/actualizar-release.mjs --check   # solo verifica, no escribe
```

El script consulta la API de GitHub (usa `GITHUB_TOKEN` / `GH_TOKEN` si están definidos) y, si falla, `gh api` con tu sesión de GitHub CLI. Actualiza `index.html`; después revisá y desplegá de nuevo.

## Detalles técnicos

- **Cabeceras:** `vercel.json` agrega `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS y una CSP. La CSP permite el script inline mínimo de `index.html` mediante hash; si cambiás ese script, recalculá el hash (`sha256-...`) y actualizalo en `vercel.json`.
- **Caché:** fuentes, imágenes e iconos 7 días con revalidación en segundo plano; CSS y JS con revalidación obligatoria. El HTML usa la caché estándar de Vercel.
- **Datos:** el sitio no tiene analítica ni pedidos externos; no pide datos de tarjeta ni de clientes. El pago se inicia dentro de la app con Mercado Pago.
- **Fuentes:** Inter y JetBrains Mono se sirven localmente desde `assets/fonts/` bajo SIL Open Font License.
