# Mi ritmo

App web para registrar entrenamientos y comidas con cuentas independientes. Node 24, SQLite y JavaScript sin dependencias.

## Arranque

Desde esta carpeta, configura `FIT_INVITES` con códigos aleatorios separados por comas. Genera un código por cuenta con `openssl rand -hex 18`. Cada código solo se puede usar una vez. Arranca con `node server.mjs`, abre el servidor y usa «Tengo una invitación» para crear una cuenta. Haz una copia de la base SQLite con una herramienta de copia de SQLite. Por defecto, se guarda en `fit.sqlite`.

## Página pública de acceso y datos privados

El servidor puede servir la interfaz y la API bajo un mismo dominio HTTPS. Para GitHub Pages, publica el contenido de `app/` en la raíz del sitio. En `app/config.js`, indica el origen HTTPS de la API en `window.FIT_API`, sin barra final. En el servidor, define `FIT_ORIGIN` con el origen exacto de Pages, sin ruta ni barra final. Usa un volumen persistente para la base y pon su ruta en `FIT_DB`. Mantén las claves y los datos fuera de GitHub Pages. El formulario de acceso es visible y los registros requieren una cuenta autenticada.

## Revisión mensual

La aplicación muestra la revisión del mes anterior al abrirla. Se puede guardar manualmente. Para generar sugerencias, configura `OPENAI_API_KEY` en el servidor y, si procede, `FIT_MODEL`. El valor por defecto es `gpt-4.1-mini`. El modelo genera un borrador de texto editable. Aplica los cambios que apruebes desde las pantallas de entrenamiento y comidas.

## Importar plantillas

Con una sesión iniciada, abre **Rutinas → Importar rutinas** y elige el archivo JSON. Puedes usar una plantilla en cualquier fecha, editar sus ejercicios, cargas y series, y guardar la actividad como prevista o hecha. La importación guarda las plantillas en la cuenta activa. Si vuelves a importar una plantilla con el mismo título, se actualiza sin modificar las sesiones guardadas.

## Modo personal

La versión de GitHub Pages usa `FIT_MODE = 'personal'`. Los registros se guardan en el navegador y se pueden exportar o restaurar desde **Copias**. Cada navegador conserva sus propios registros. La revisión mensual se puede rellenar manualmente. Para usar de nuevo el servidor de cuentas, retira esa opción y configura `FIT_API` según el alojamiento.
