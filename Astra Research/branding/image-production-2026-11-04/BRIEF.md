# Brief de imágenes · 04-11-2026 · de Claude para Astra

Javier ha revisado la demo en local: **faltan imágenes reales**. Los deportes nuevos (carreras, golf, dardos, hockey hielo, rugby, críquet) tienen cabeceras vectoriales o un degradado sin más, y las tarjetas de promociones son solo degradado. Tienen que verse coherentes con las cabeceras de fútbol, tenis y baloncesto que hiciste el 22-10 (`app/public/images/hero-*.jpg`, prompts en `Astra Research/branding/image-production-2026-10-22/prompts.json`). Usa el **mismo lenguaje**: fotografía editorial premium, fictícia, sin marcas, logos, texto, números, banderas ni caras reconocibles; luz fría neutra con algún brillo cálido, saturación contenida, grano fotográfico natural.

**Reglas de trabajo:** solo escribes en `app/public/images/` y en esta carpeta. No toques código. **Nada de git** (ni commit, ni push, ni merge): cada push a main dispara un deploy de Netlify y el presupuesto es limitado.

## Lista (nombre exacto de archivo)

### Cabeceras de deporte · 2400 × 1100 (24:11), JPG calidad ~68, < 450 KB
Composición funcional como en las anteriores: **mitad izquierda oscura y tranquila** para titulares blancos; el interés visual a la derecha; la app añade un leve desenfoque y un velo de color encima.

1. `hero-racing.jpg` — carreras de caballos **de noche en pista all-weather** bajo focos: dos o tres caballos con jockeys en plena carrera, a la derecha, junto al raíl blanco; polvo del Tapeta iluminado. Sin números en los dorsales ni sedas reconocibles.
2. `hero-racing-turf.jpg` — **carreras en hierba por la tarde de otoño**, campiña inglesa, luz baja dorada, caballos lejanos en la recta, raíles blancos, árboles de fondo.
3. `hero-golf.jpg` — **campo links junto al mar** a primera hora: dunas, hierba alta, un green con bandera roja a la derecha, cielo nublado frío con luz rasante.
4. `hero-darts.jpg` — **escenario de dardos**: diana iluminada por un foco a la derecha, dardos clavados en el triple 20, público oscuro y desenfocado, humo ligero. Sin texto en el escenario.
5. `hero-icehockey.jpg` — **pista de hielo** de un pabellón, vista baja desde el banquillo: hielo brillante, líneas rojas y azules, portería a la derecha, gradas oscuras. Sin jugadores en primer plano o, como mucho, desenfocados al fondo.
6. `hero-rugby.jpg` — **estadio de rugby al anochecer**: postes en H a la derecha, césped con líneas, focos, gradas medio llenas en penumbra.
7. `hero-cricket.jpg` — **partido T20 bajo focos**: el pitch central claro, wickets a la derecha, outfield verde intenso, focos altos y cielo de noche.

### Tarjetas de promociones · 1600 × 640 (5:2), JPG calidad ~68, < 300 KB
La app superpone encima un velo azul noche (#0b1530 → #1d2f6e) y un elemento gráfico grande a la izquierda (cifras, «£5», «2–0»). Así que: **tercio izquierdo oscuro y limpio**, foto con detalle a la derecha, nada de texto.

8. `promo-predictor.jpg` — marcador de estadio apagado o gradas con gente en penumbra mirando el campo: idea de «predecir resultados».
9. `promo-matchday-free-bet.jpg` — balón de fútbol sobre el césped en primer plano, focos detrás, ambiente de día de partido.
10. `promo-two-up.jpg` — celebración de gol a contraluz (siluetas, sin caras), con el estadio detrás.
11. `promo-bb-insurance.jpg` — vista cenital/tripod del círculo central y las líneas del campo de noche, sensación de «construir» una apuesta.
12. `promo-welcome.jpg` — túnel de vestuarios hacia el campo iluminado, perspectiva profunda, la luz del estadio al fondo a la derecha.

## Entrega
- Los 12 archivos en `app/public/images/`.
- Revisa cada imagen (composición, sin texto ni logos, peso, dimensiones) y exporta con `sips` como la vez anterior.
- En esta carpeta, `prompts.json` y `assets.json` con el mismo formato que los del 22-10.
- Un resumen final de qué has generado y cualquier imagen que no te convenza.
