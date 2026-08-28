# 52 RAQCA · 13° CoArQC — Backend + Panel Admin

Este proyecto tiene 3 partes, todas servidas por un mismo servidor Node.js:

- **`/`** → la app pública (la que ve el asistente al congreso)
- **`/admin`** → el panel de administración (usuario y contraseña)
- **`/api/...`** → la API que conecta ambas cosas

Todo el contenido (programa, disertantes, avales, sponsors, logos, fotos) vive en
`data/data.json` y en la carpeta `public/uploads/`. El panel admin edita esos archivos;
la app pública los lee a través de `/api/data`.

---

## 1. Probarlo en tu computadora (antes de subirlo a AWS)

Necesitás tener instalado **Node.js** (versión 18 o superior). Si no lo tenés:
https://nodejs.org (descargá la versión LTS).

Después, desde una terminal, parado en esta carpeta:

```bash
# 1. Copiá el archivo de configuración y editá tu usuario/contraseña de admin
cp .env.example .env
# Abrí .env con cualquier editor de texto y cambiá ADMIN_USER, ADMIN_PASS y SESSION_SECRET

# 2. Instalá las dependencias
npm install

# 3. Iniciá el servidor
npm start
```

Vas a ver un mensaje como:
```
Servidor corriendo en http://localhost:3000
Panel admin en http://localhost:3000/admin
```

Abrí esas dos direcciones en el navegador:
- **http://localhost:3000** → la app
- **http://localhost:3000/admin** → el panel admin (con el usuario/clave que pusiste en `.env`)

Cualquier cambio que hagas en el panel admin (agregar un logo, editar una actividad) se
guarda en `data/data.json` y se refleja en la app apenas tocás "Actualizar" (o al recargar).

---

## 2. Subirlo a tu AWS

Recomendamos **AWS Amplify** (es la forma más simple, con menos configuración manual).
Alternativa más manual: un servidor **EC2** con Node instalado — más control, pero más pasos.

### Opción A — AWS Amplify (recomendada)

1. Subí esta carpeta completa a un repositorio de **GitHub** (podés crear uno gratis en
   github.com si no tenés). Esto es necesario porque Amplify se conecta a un repositorio,
   no a una carpeta suelta.
2. Entrá a la **consola de AWS → Amplify → "New app" → "Host web app"**.
3. Elegí GitHub, autorizá el acceso, y seleccioná el repositorio y la rama.
4. Amplify va a detectar que es un proyecto Node. En la configuración de build, asegurate
   de que el **comando de inicio** sea `npm start` y el **puerto** sea el que usa la app
   (por defecto 3000 — Amplify lo maneja automáticamente con la variable `PORT`).
5. En **Environment variables** (dentro de la configuración de la app en Amplify) cargá:
   - `ADMIN_USER`
   - `ADMIN_PASS`
   - `SESSION_SECRET`
   (los mismos valores que hubieras puesto en `.env`, pero acá se configuran desde la
   consola de AWS, nunca subas el archivo `.env` real a GitHub).
6. Guardá y desplegá. Amplify te va a dar una URL tipo `https://main.xxxxx.amplifyapp.com`.
7. Para usar tu propio dominio: en Amplify → **"Domain management"** → agregá tu dominio
   y seguí los pasos para apuntar los DNS (si el dominio está en Route 53 lo hace automático;
   si está en otro lado, te da los registros para cargar ahí).

**Importante sobre las imágenes subidas:** Amplify (como la mayoría de estos servicios)
no garantiza que los archivos subidos a `public/uploads` persistan entre despliegues, porque
el servidor se puede reiniciar en una instancia nueva. Para el arranque esto no es un problema
(las imágenes que ya cargamos viajan incluidas en el proyecto), pero si vas a subir **muchas**
fotos/logos nuevos desde el panel admin de forma continua, lo ideal a mediano plazo es
conectar un bucket de **Amazon S3** para las subidas en vez de guardarlas en el disco del
servidor. Si llegás a ese punto, avisame y lo armamos juntos (es un cambio acotado en
`server.js`).

### Opción B — EC2 (servidor propio)

1. Creá una instancia EC2 (Ubuntu, la más simple).
2. Conectate por SSH e instalá Node.js 18+.
3. Subí esta carpeta al servidor (por ejemplo con `scp` o clonando desde GitHub).
4. `cp .env.example .env` y completá tus valores.
5. `npm install && npm start` (para que quede corriendo siempre, usar `pm2`:
   `npm install -g pm2 && pm2 start server.js && pm2 save`).
6. Configurá el **Security Group** para permitir tráfico en el puerto que uses (o poné
   un Nginx delante en el puerto 80/443 con tu dominio y certificado SSL gratis de Let's Encrypt).

---

## 3. Cómo usar el panel admin día a día

Entrá a `tudominio.com/admin` con tu usuario y contraseña.

- **Congreso** → título, fechas, sede, dirección, web, contacto y el logo principal.
- **Programa** → agregar, editar o borrar actividades. Cada una tiene: día, horario, tipo
  (Conferencia / Brain Talk / etc.), bloque (agrupa actividades, ej. "Mañana"), salón,
  disertantes (uno por línea) y quién coordina.
- **Disertantes / Fotos** → subís una foto y una "palabra clave" (normalmente el apellido en
  minúscula, sin tildes). La app la reconoce automáticamente en cualquier actividad donde
  aparezca ese apellido en el nombre del disertante.
- **Avalan** → instituciones que avalan el congreso (logo + nombre).
- **Sponsors** → auspiciantes comerciales (logo + nombre).
- **Contacto** → email, teléfono, WhatsApp, redes sociales o cualquier link (elegís el tipo y se genera automáticamente el botón correcto en la app: `mailto:`, `tel:`, `wa.me`, etc.).

### Cómo llegar (mapa)

Dentro de "Congreso" hay una sección aparte para cargar:
- El **mapa embebido**: en Google Maps, abrí la ubicación → botón "Compartir" → pestaña "Insertar un mapa" → copiá la URL que está dentro de `src="..."` y pegala en el campo del panel.
- **Indicaciones de cómo llegar** (colectivos, subte, estacionamiento, etc.), una línea por ítem.

### Preguntas al orador (privado)

Cada actividad del programa tiene un **código privado de 6 caracteres** (se genera solo,
lo ves en la lista de "Programa"). Funciona así:

1. Los asistentes, desde la app, entran a "Preguntas al Orador", eligen la actividad y
   escriben su pregunta. Es **anónima** y nadie más la puede ver.
2. Vos, desde "Programa" en el admin, apretás **"Copiar link para el orador"** en la
   actividad correspondiente — esto copia un link único (con el código incluido).
3. Le mandás ese link por WhatsApp/email al orador o al coordinador de mesa **antes de
   su charla**. Al abrirlo en su celular, ve **únicamente** las preguntas de esa actividad,
   se actualiza solo cada 20 segundos, y puede marcarlas como "leídas".
4. Si el link se filtra o querés invalidarlo, apretás "Regenerar código" — el link viejo
   deja de funcionar al instante.

Como organizador, también podés ver **todas** las preguntas de todas las actividades juntas
desde la pestaña "Preguntas al orador" del panel admin (por si necesitás moderar contenido
inapropiado o hacer seguimiento).

Los cambios se guardan al instante. En la app, el botón **"Actualizar"** en la parte de
arriba trae los últimos cambios (también se actualiza sola cada vez que alguien la abre
con conexión a internet).

---

## 4. Estructura del proyecto

```
backend/
├── server.js              → servidor Express (API + login + subida de imágenes)
├── package.json
├── .env.example            → plantilla de configuración (copiar a .env)
├── data/
│   └── data.json           → toda la base de datos del congreso (se edita desde /admin)
├── public/
│   ├── uploads/             → logos y fotos subidas (incluye las que ya cargamos)
│   ├── admin/                → panel de administración (HTML/CSS/JS)
│   │   ├── index.html
│   │   ├── admin.css
│   │   └── admin.js
│   └── app/                  → la app pública (PWA instalable)
│       ├── index.html
│       ├── manifest.json
│       ├── sw.js             → service worker (modo offline)
│       └── icon-512.jpg
```

---

## 5. Seguridad — antes de ir a producción

- Cambiá `ADMIN_USER`, `ADMIN_PASS` y `SESSION_SECRET` por valores propios y fuertes
  (no dejes los del `.env.example`).
- Nunca subas el archivo `.env` real a un repositorio público — cargá esos valores como
  variables de entorno en Amplify/EC2.
- Si vas a compartir el repositorio de GitHub con otras personas, asegurate de que sea
  **privado**.
