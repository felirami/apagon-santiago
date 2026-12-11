# APAGÓN

Santiago se quedó a oscuras. Tienen 90 segundos para devolverle la luz.

APAGÓN es un juego en español para jugar en un solo dispositivo o en equipo con un proyector y uno o más celulares. Cada jugador une cuatro pares de símbolos para devolverle la energía a Santiago Centro, Providencia, Ñuñoa y Pudahuel.

## Puesta en marcha

1. Usa Node.js 22 y ejecuta `npm ci`.
2. En un proyecto Supabase, aplica `supabase/migrations/20261210200000_apagon.sql` desde el SQL Editor, o ejecuta `supabase link --project-ref TU_REFERENCIA` y `supabase db push`. La migración agrega la tabla de señales a la publicación de Realtime.
3. Copia `.env.example` a `.env.local` y completa los valores. Usa la URL del proyecto y la clave publicable para el cliente. Usa una clave secreta o `service_role` en `SUPABASE_SECRET_KEY`. Genera `APAGON_SESSION_SECRET` con `openssl rand -hex 32` y conserva el mismo valor entre despliegues. Las variables de servidor solo deben configurarse en el backend.
4. Ejecuta `npm run dev` y abre la dirección mostrada. Para probar con un celular en la misma red, abre en el proyector la URL LAN con la IP del equipo para que el QR la incluya.
5. En Vercel, usa el preset Vite con la raíz del repositorio y configura las mismas cuatro variables en el entorno del despliegue. Verifica que el enlace sea accesible sin iniciar sesión. `npm run build` genera `dist/` y Vercel sirve `api/game.js` en el mismo origen.

## Cómo jugar

- **Solo.** Pulsa **Jugar solo** para que empiece la cuenta regresiva. Resuelve los cuatro circuitos en el mismo dispositivo y observa cómo se enciende la ciudad. Puedes recargar la pestaña para recuperar el progreso de la ronda.
- **Modo reto.** Pulsa **Modo reto** para pasar por cuatro reparaciones distintas. Usa la clave del circuito desfasado, memoriza los destinos antes de que se apaguen y conecta los orígenes en orden durante la última reparación.
- **Proyector.** Crea la sala, comparte el QR o el código de seis caracteres, e inicia la ronda. Usa el navegador original para iniciar o repetir. Las demás pantallas pueden abrir el proyector como espectadores.
- **Celular.** Escanea el QR o ingresa el código. Toca un símbolo de origen y luego el mismo símbolo de destino. Cuando termines las cuatro conexiones, pulsa **Restaurar sector**. Puedes restaurar varios sectores en la misma ronda.
- **Resultado.** Los cuatro sectores encendidos antes de la hora límite activan la última ola de luz. El anfitrión puede empezar otra ronda con el mismo QR. El juego inicia en silencio y la radio siempre se muestra como texto. El botón de sonido activa señales sintetizadas localmente. La portada incluye una demo visual independiente de las salas. Usa una imagen generada con Nano Banana 3 y capas SVG que iluminan sus ventanas.

Los modos solo y reto guardan récords separados en este navegador. Una victoria suma un bono por el tiempo restante. Puedes compartir tu resultado o intentar superarlo con **Volver a jugar**. Tienes una pista por partida. En un teclado, usa **1–4** para los orígenes, **Q W E R** para los destinos y **Enter** para restaurar el sector.

## Estado y permisos

Postgres valida el plazo, el circuito y el identificador de ronda bajo un bloqueo de la sala en ambos modos. La misma transacción actualiza la restauración y la revisión que consume Realtime en las partidas en equipo. Cada navegador obtiene el estado inicial desde el servidor y vuelve a consultarlo al recibir una señal, reconectarse o volver a la pestaña. Una consulta periódica recupera eventos perdidos.

Las salas y los circuitos viven en un esquema privado con RLS. La API usa una cookie de sesión opaca, firmada y HttpOnly para derivar la identidad del anfitrión en el servidor. El navegador solo puede leer la señal pública de revisión y nunca recibe las claves de servidor ni una lista de respuestas. El contenido del circuito incluye los símbolos visibles en el juego.

## Pruebas

Con un despliegue conectado a Supabase, ejecuta `npx playwright install chromium` y luego `APAGON_TEST_URL=<url> npm test`. También puedes apuntar a `npm run dev` y omitir la URL, o usar `APAGON_CHROME_CHANNEL=chrome` si ya tienes Chrome. La prueba de vencimiento espera el plazo completo de 90 segundos.

## Arte

La herramienta integrada de GPT Image generó los dos recursos del modo reto. Estos son los prompts utilizados.

- [Insignia de victoria](public/brigada-de-luz.png). “Design one embroidered field-service patch for APAGÓN, an original fictional Santiago city blackout browser game. The isolated patch shows a bright amber lightning bolt, tiny gold city window marks and a simple Andes ridgeline. Rounded shield, textured dark navy fabric, antique copper embroidered border, subtle stitched details. Production-ready collectible achievement icon, centered, front-on, generous transparent margin, clean silhouette, readable at 80px. No text, no numbers, no logos, no watermark.”
- [Central de reto](public/central-de-reto.jpg). “Create a dark cinematic 3:2 editorial game asset for APAGÓN, a fictional circuit repair puzzle in Santiago, Chile. A close-up of a vintage utility diagnostic unit with scratched navy enamel, amber pilot lights and a few thick amber and blue patch cables, on a dark substation workbench after dusk. Subject grouped on the right with subdued negative space on the left, warm brass and deep midnight blue, photographed like a high-end game prop. Decorative only, no lettering, no numbers, no brand marks, no watermark.”
