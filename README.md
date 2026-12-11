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
- **Proyector.** Crea la sala, comparte el QR o el código de seis caracteres, e inicia la ronda. Usa el navegador original para iniciar o repetir. Las demás pantallas pueden abrir el proyector como espectadores.
- **Celular.** Escanea el QR o ingresa el código. Toca un símbolo de origen y luego el mismo símbolo de destino. Cuando termines las cuatro conexiones, pulsa **Restaurar sector**. Puedes restaurar varios sectores en la misma ronda.
- **Resultado.** Los cuatro sectores encendidos antes de la hora límite activan la última ola de luz. El anfitrión puede empezar otra ronda con el mismo QR. El juego inicia en silencio y la radio siempre se muestra como texto. El botón de sonido activa señales sintetizadas localmente. La portada incluye una demo visual independiente de las salas. Usa una imagen generada con Nano Banana 3 y capas SVG que iluminan sus ventanas.

## Estado y permisos

Postgres valida el plazo, el circuito y el identificador de ronda bajo un bloqueo de la sala en ambos modos. La misma transacción actualiza la restauración y la revisión que consume Realtime en las partidas en equipo. Cada navegador obtiene el estado inicial desde el servidor y vuelve a consultarlo al recibir una señal, reconectarse o volver a la pestaña. Una consulta periódica recupera eventos perdidos.

Las salas y los circuitos viven en un esquema privado con RLS. La API usa una cookie de sesión opaca, firmada y HttpOnly para derivar la identidad del anfitrión en el servidor. El navegador solo puede leer la señal pública de revisión y nunca recibe las claves de servidor ni una lista de respuestas. El contenido del circuito incluye los símbolos visibles en el juego.

## Pruebas

Con un despliegue conectado a Supabase, ejecuta `npx playwright install chromium` y luego `APAGON_TEST_URL=<url> npm test`. También puedes apuntar a `npm run dev` y omitir la URL, o usar `APAGON_CHROME_CHANNEL=chrome` si ya tienes Chrome. La prueba de vencimiento espera el plazo completo de 90 segundos.
