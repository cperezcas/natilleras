# Decisiones de arquitectura

1. **SPA con persistencia local** (Zustand + `localStorage`, versionado) en vez de backend: el administrador
   puede usarla de inmediato y sin servidor. El store es el único punto de persistencia; migrar a API no toca la UI.
2. **Dominio puro** (`src/domain`): toda regla de negocio es una función sin efectos, cubierta por tests,
   incluido un test de regresión contra los 23 socios del Excel real.
3. **Dinero como enteros COP** y **fechas ISO `YYYY-MM-DD`**: sin errores de coma flotante ni de zona horaria.
4. **Liquidación = snapshot**: al liquidar se guarda el resultado; los recibos no cambian aunque cambien reglas.
   Una natillera liquidada está congelada hasta que se reabre explícitamente.
5. **PDF con jsPDF bajo demanda**: texto vectorial y seleccionable, carta, sin servidor; solo glifos Latin-1.
6. **Validación en el borde**: los respaldos JSON se validan con Zod; los formularios validan en línea.
7. **Accesibilidad**: `<dialog>` nativo (foco y Esc), etiquetas visibles, `aria-describedby`, foco visible,
   objetivos ≥ 44 px, `prefers-reduced-motion`, estados que no dependen solo del color.
8. **Datos existentes primero** (v2, rifas por mes): los datos se guardan versionados y la migración
   (`migrarEstado`) solo _agrega_ lo que falta, nunca elimina ni transforma. Antes de migrar se guarda una copia intacta en
   `localStorage` (`natilleras:datos:respaldo-v<N>`). Los campos nuevos de las liquidaciones congeladas son opcionales, y los
   respaldos JSON anteriores siguen importándose. Cualquier cambio futuro de modelo debe seguir esta regla y añadir su test.
9. **Natilleras compartidas** (`api/`, `server/`, `src/data/compartir`): el store local sigue siendo la fuente de
   verdad de la UI; compartir sube una copia a Vercel Blob (privado) y la mantiene sincronizada. Cada natillera
   compartida tiene un id público y dos claves secretas (ver / editar) que viajan en el _fragmento_ del enlace
   (`/c/<id>#<clave>`, no llega a los logs del servidor) y se guardan solo como hash SHA-256. Control de versión
   optimista con ETag: si dos personas guardan a la vez el servidor responde 409 y el cliente fusiona a tres
   vías (`fusionarNatillera`: base, local, remoto) por registro, sin perder datos. Sin cuentas de usuario: quien
   tiene el enlace tiene el acceso. La lógica del servidor (`server/compartidas.ts`) no depende de Vercel y se
   prueba con un almacén en memoria. El respaldo JSON sigue funcionando igual y no incluye las claves de compartir.
   Compatibilidad entre versiones: cliente y servidor validan con Zod pero conservan el objeto original, de modo que una
   pestaña con una versión anterior no borra campos que no conoce; además la app consulta `/version.json` y avisa
   cuando hay una versión nueva. En el diálogo Compartir se muestra un código de 6 caracteres (huella) del contenido para
   comprobar que dos personas ven los mismos datos.
