# Reencauchadora Tire Depot

Sitio web: https://ynatur1.github.io/tire-depot/

Es un sitio estático: `index.html` (inicio), `reencauchar.html` (ahorro y ambiente), `cotizacion.js` (formulario de flotas), `estilos.css` y la carpeta `img/`. Los cambios en la rama `main` se publican solos con GitHub Pages.

Para cambiar el WhatsApp, el correo o el enlace del recorrido 360, busque `CONFIG` en `index.html`; el WhatsApp también está en `reencauchar.html`. Las bandas están en la lista `B` y sus fotos en `img/b/`.

Al cambiar `estilos.css`, suba el número de `estilos.css?v=` en las dos páginas para que los navegadores no usen la versión guardada.

## Google y cambio de dirección

`sitemap.xml`, `robots.txt`, los `<link rel="canonical">`, las etiquetas `og:` y los datos de la empresa (`application/ld+json` en `index.html`) llevan la dirección completa del sitio. Google solo lee `robots.txt` en la raíz de un dominio, así que empezará a servir cuando haya dominio propio.

Al pasar a otro dominio, cambie la dirección en todos los archivos de una vez (ejemplo con tiredepotcr.com):

    sed -i 's#https://ynatur1.github.io/tire-depot/#https://tiredepotcr.com/#g' index.html reencauchar.html sitemap.xml robots.txt README.md

Si cambia el teléfono, el correo o la dirección de la planta, actualice también los datos de la empresa en `index.html`.
