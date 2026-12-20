# Sistema de Foros en Línea

Aplicación Full Stack para un foro de **Informática**: frontend en **Angular** y backend en microservicios
Spring Boot con Oracle Autonomous Database (Oracle Cloud).

Asignatura: Desarrollo Full Stack III (DSY2205) — **Evaluación Final Transversal** (continúa las Sumativas 1, 2 y 3).

> **EFT:** todo corre en **Docker** (3 microservicios + frontend con nginx) desplegado en la nube con
> **GitHub Codespaces**, con un **pipeline de GitHub Actions** que prueba todo y publica las imágenes en
> **GitHub Container Registry**. El backend ahora tiene pruebas unitarias con JaCoCo (sobre 92% en cada
> microservicio) y el frontend permite editar temas y comentarios. Ver la sección [EFT](#eft-docker-en-la-nube-pipeline-y-pruebas-del-backend).

> **Sumativa 3:** el frontend ahora consume los tres microservicios, tiene pruebas unitarias con Vitest
> (134 pruebas, cobertura sobre 95%) y se analiza con SonarQube local (Quality Gate *Passed*, cobertura 99,5%). Ver la sección [Sumativa 3](#sumativa-3-integración-pruebas-unitarias-y-sonarqube).

## Microservicios

| Microservicio | Puerto | Responsabilidad |
|---|---|---|
| `ms-usuarios` | 8081 | Registro, modificación, deshabilitación y login de usuarios |
| `ms-foro` | 8082 | Búsqueda, visualización, publicación y comentarios de temas |
| `ms-moderacion` | 8083 | Solo ADMIN: banear y restaurar temas y comentarios que incumplen las normas |

Los tres comparten una misma base de datos Oracle. Las tablas se separan por prefijo:
`USR_*` pertenecen a usuarios y `FOR_*` al foro.

## Tecnologías

- Java 21 (compatible con JDK 21 o superior)
- Spring Boot 4.1 (Web MVC, Data JPA, Security, Validation)
- Oracle Autonomous Database (Transaction Processing) con conexión por Wallet
- Maven Wrapper (no requiere instalar Maven)

## Estructura del repositorio

```
foros-en-linea/
├── config/
│   └── oracle.properties.example       # Plantilla de conexión (oracle.properties y el Wallet no van a git)
├── sql/
│   ├── 00_crear_usuario_app.sql.example # Plantilla: crea el usuario FORO_APP
│   └── 01_esquema_y_datos.sql           # Tablas y datos de prueba
├── docker-compose.yml                   # EFT: los 4 contenedores (Wallet montado, no incluido en las imágenes)
├── .github/workflows/pipeline.yml       # EFT: pruebas + build + imágenes en ghcr.io
├── postman/
│   └── Foros-en-Linea.postman_collection.json
├── arquetipo/foro-ms-arquetipo/         # Arquetipo Maven de los microservicios
├── ms-usuarios/                         # Microservicio de usuarios
├── ms-foro/                             # Microservicio de foro
├── ms-moderacion/                       # Microservicio de moderación (generado con el arquetipo)
└── frontend/                            # Aplicación Angular (TecnoForo) + pruebas + sonar-project.properties
```

Cada microservicio sigue la misma organización por capas:

| Paquete | Contenido |
|---|---|
| `controller` | Endpoints REST |
| `service` | Reglas de negocio y permisos por autor o rol |
| `repository` | Acceso a Oracle con Spring Data JPA, incluidas las consultas |
| `model` | Entidades JPA mapeadas a las tablas |
| `dto` | Datos de entrada (con validaciones) y de salida en JSON |
| `security` | Spring Security: HTTP Basic, BCrypt y roles |
| `error` | Manejo global de errores en formato JSON |

## Modelo de datos

**Categoría → Tema → Comentario**: cada tema pertenece a una categoría y recibe comentarios de los usuarios.

| Tabla | Descripción | Datos de prueba |
|---|---|---|
| `USR_ROL` | Catálogo de roles: `USUARIO` y `ADMIN` | 2 |
| `USR_USUARIO` | Usuarios, con su rol y estado activo/deshabilitado | 5 |
| `FOR_CATEGORIA` | Catálogo de categorías de temas | 6 |
| `FOR_TEMA` | Temas publicados, con categoría, autor y estado | 7 |
| `FOR_COMENTARIO` | Comentarios de cada tema, con autor y estado | 12 |

Relaciones (todas de uno a muchos):

- Un rol tiene muchos usuarios.
- Un usuario publica muchos temas y muchos comentarios.
- Una categoría agrupa muchos temas.
- Un tema tiene muchos comentarios.

Categorías: Programación, Bases de datos, Desarrollo web, Redes y ciberseguridad, Inteligencia artificial, y Hardware y armado de PC.

### Eliminación lógica

La aplicación nunca borra registros, los desactiva:

- **Usuarios:** `ACTIVO = 0`. No pueden iniciar sesión, pero su contenido se conserva.
- **Temas y comentarios:** `ESTADO = 'ELIMINADO'`. Dejan de ser visibles en la API, pero permanecen en la base.

El estado `BANEADO` queda reservado para un futuro microservicio de moderación.

## Roles

| Rol | Privilegios |
|---|---|
| `USUARIO` | Publica y comenta temas; edita y elimina solo su propio contenido |
| `ADMIN` | Además administra usuarios y puede eliminar temas y comentarios de cualquiera |

## Seguridad

- Autenticación **HTTP Basic**: usuario y clave en cada petición (en Postman, pestaña *Authorization → Basic Auth*).
- Sin sesiones en el servidor; CSRF desactivado por ser una API REST.
- Claves almacenadas con **BCrypt**.
- Un usuario deshabilitado no puede autenticarse, aunque su clave sea correcta.

## Endpoints

### ms-usuarios (puerto 8081)

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `POST` | `/api/usuarios` | Público | Registro; el usuario nuevo siempre queda con rol `USUARIO` |
| `GET` | `/api/auth/login` | Autenticado | Valida las credenciales y devuelve los datos y el rol del usuario |
| `POST` | `/api/auth/recuperacion` | Público | Recuperar contraseña, paso 1: genera un código de 6 dígitos (correo simulado: el código viene en la respuesta, vence en 10 minutos) |
| `POST` | `/api/auth/recuperacion/confirmar` | Público | Paso 2: `{ email, codigo, password }` valida el código y cambia la clave |
| `GET` | `/api/usuarios` | ADMIN | Lista todos los usuarios, incluidos los deshabilitados |
| `GET` | `/api/usuarios/{id}` | El propio usuario o ADMIN | Ver un usuario |
| `PUT` | `/api/usuarios/{id}` | El propio usuario o ADMIN | Modificar email, nombre o clave; solo ADMIN cambia `rol` y `activo` |
| `DELETE` | `/api/usuarios/{id}` | ADMIN | Deshabilita el usuario (no lo borra) |

Ejemplo de registro:

```json
{
  "nombreUsuario": "pvaldes",
  "email": "pvaldes@correo.cl",
  "password": "Clave#2026",
  "nombreCompleto": "Pedro Valdés"
}
```

Ejemplo de modificación (todos los campos son opcionales):

```json
{
  "nombreCompleto": "Pedro Valdés Rojas",
  "rol": "ADMIN",
  "activo": true
}
```

El hash de la clave nunca se incluye en las respuestas.

### ms-foro (puerto 8082)

Leer el foro es público; publicar, modificar y eliminar requiere iniciar sesión.

**Categorías** (catálogo de solo lectura)

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/categorias` | Público | Listar categorías |
| `GET` | `/api/categorias/{id}` | Público | Ver una categoría |
| `GET` | `/api/categorias/{id}/temas` | Público | **Consulta:** temas de una categoría |

**Temas**

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/temas` | Público | Listar temas, del más reciente al más antiguo |
| `GET` | `/api/temas/{id}` | Público | Ver un tema |
| `GET` | `/api/temas/buscar?texto=...` | Público | **Consulta:** búsqueda por palabra clave en título o contenido |
| `GET` | `/api/temas/autor/{nombreUsuario}` | Público | **Consulta:** temas publicados por un usuario |
| `GET` | `/api/temas/mas-comentados?limite=5` | Público | **Consulta:** ranking de temas con más comentarios |
| `POST` | `/api/temas` | Autenticado | Publicar un tema |
| `PUT` | `/api/temas/{id}` | Solo el autor | Modificar título, contenido o categoría |
| `DELETE` | `/api/temas/{id}` | Autor o ADMIN | Eliminar (queda como `ELIMINADO`, no se borra) |

**Comentarios**

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/temas/{temaId}/comentarios` | Público | Comentarios de un tema |
| `POST` | `/api/temas/{temaId}/comentarios` | Autenticado | Comentar un tema |
| `GET` | `/api/comentarios/{id}` | Público | Ver un comentario |
| `PUT` | `/api/comentarios/{id}` | Solo el autor | Modificar el comentario |
| `DELETE` | `/api/comentarios/{id}` | Autor o ADMIN | Eliminar (queda como `ELIMINADO`, no se borra) |

Ejemplo para publicar un tema:

```json
{
  "titulo": "¿Qué IDE recomiendan para Java?",
  "contenido": "Estoy entre IntelliJ y VS Code. ¿Cuál usan ustedes?",
  "categoriaId": 1
}
```

Ejemplo para comentar:

```json
{
  "contenido": "VS Code con el Extension Pack for Java funciona muy bien."
}
```

Un tema o comentario eliminado deja de aparecer en todos los listados y consultas, y su `GET` responde 404. En Oracle sigue existiendo con `ESTADO = 'ELIMINADO'`.

## Manejo de errores

Todos los errores, incluidos los de seguridad, responden con el mismo formato JSON:

```json
{
  "timestamp": "2026-11-02T10:15:30",
  "status": 400,
  "error": "Bad Request",
  "mensaje": "Los datos enviados no son válidos",
  "ruta": "/api/usuarios",
  "detalles": {
    "email": "El email no tiene un formato válido",
    "password": "La clave debe tener entre 8 y 72 caracteres"
  }
}
```

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos, JSON mal formado o parámetro faltante |
| 401 | Sin credenciales, credenciales incorrectas o usuario deshabilitado |
| 403 | El rol no tiene permiso, o el recurso pertenece a otro usuario |
| 404 | El recurso no existe o fue eliminado |
| 409 | Nombre de usuario o email ya registrado |
| 500 | Error inesperado (se registra en el log sin exponer detalles internos) |

## Pruebas con Postman

`postman/Foros-en-Linea.postman_collection.json` contiene 34 peticiones en tres carpetas: `ms-usuarios`, lecturas y consultas del foro, y escritura y roles del foro.

- Importar en Postman con **Import** y seleccionar el archivo.
- Cada petición ya trae su usuario (Basic Auth) y su JSON.
- Cada petición verifica automáticamente el código de respuesta esperado (pestaña *Test Results*).
- Los ids de lo que se crea (usuario, tema, comentario) se guardan solos en variables de la colección.
- Para ejecutarla completa: clic derecho en la colección → **Run**. Debe partir con los datos recién cargados por `sql/01_esquema_y_datos.sql`, porque algunas pruebas crean registros que no se pueden repetir.

## Puesta en marcha

### 1. Base de datos

En la Sumativa 3 se usa la Oracle Autonomous Database entregada por el profesor, con el usuario `CESAR`
(Wallet `Wallet_BTJOWHCMGWJBQTNV`, servicio `btjowhcmgwjbqtnv_tp`). Las tablas se crean en el esquema de ese usuario.

Conectarse con el Wallet como `CESAR` desde **SQL Developer**, la extensión **Oracle SQL Developer para VS Code**
o **SQLcl**, y ejecutar `sql/01_esquema_y_datos.sql` completo (*Run Script*, F5). Al final muestra la cantidad
de registros por tabla (2, 5, 6, 7 y 12). El script se puede volver a ejecutar: solo borra y recrea sus 5 tablas.

Con SQLcl (Windows, desde la carpeta del proyecto):

```bat
set TNS_ADMIN=%CD%\config\Wallet_BTJOWHCMGWJBQTNV
sql CESAR@btjowhcmgwjbqtnv_tp
SQL> @sql/01_esquema_y_datos.sql
```

Con una base propia: crear primero el usuario de la aplicación con `sql/00_crear_usuario_app.sql` (como `ADMIN`,
desde la plantilla `.example`) y luego ejecutar `01_esquema_y_datos.sql` conectado con ese usuario.

### 2. Conexión

1. Descargar el Wallet de la base (*Database connection → Download wallet*) y descomprimirlo dentro de `config/`.
2. Copiar `config/oracle.properties.example` como `config/oracle.properties`.
3. Completar el nombre del servicio (`_tp` del archivo `tnsnames.ora`), el nombre de la carpeta del Wallet, el usuario y su clave.

`config/oracle.properties`, el Wallet y `sql/00_crear_usuario_app.sql` están excluidos del repositorio por `.gitignore`.

> **Revisión de la entrega:** en el archivo comprimido entregado, `config/oracle.properties` y el Wallet ya vienen incluidos y apuntan a la base en Oracle Cloud, con los datos cargados. Basta con ejecutar los microservicios (paso 3).

### 3. Ejecución

Cada microservicio se ejecuta **desde su propia carpeta** (la ruta al Wallet es relativa a ella):

```bash
cd ms-usuarios          # o ms-foro, o ms-moderacion

# Windows
mvnw.cmd spring-boot:run

# Linux / macOS
./mvnw spring-boot:run
```

En VS Code, abrir la carpeta del microservicio y usar **Run** sobre la clase principal.

## Usuarios de prueba

| Usuario | Clave | Rol | Estado |
|---|---|---|---|
| `admin` | `Admin#2026` | ADMIN | Activo |
| `jperez` | `Usuario#2026` | USUARIO | Activo |
| `mgonzalez` | `Usuario#2026` | USUARIO | Activo |
| `csoto` | `Usuario#2026` | USUARIO | Activo |
| `rmunoz` | `Usuario#2026` | USUARIO | Deshabilitado |

Las claves se guardan en la base como hash BCrypt.

---

# Sumativa 2: arquetipo, moderación y frontend

## Arquetipo Maven `foro-ms-arquetipo`

Plantilla común de los microservicios, en `arquetipo/foro-ms-arquetipo`. Se construyó a partir de la
estructura que ya compartían `ms-usuarios` y `ms-foro`, y genera un microservicio listo para trabajar con:

- `pom.xml` con Spring Boot 4.1, Java 21, Web MVC, Data JPA, Security, Validation y drivers de Oracle (ojdbc11 + oraclepki).
- Capas `controller / service / repository / model / dto` bajo el paquete elegido.
- `error/`: formato JSON común de errores (`ErrorRespuesta`), `@RestControllerAdvice` y respuestas 401/403 en JSON.
- `security/`: HTTP Basic sin sesión, BCrypt y autenticación contra `USR_USUARIO` (roles `USUARIO` y `ADMIN`).
- `application.properties` que lee las credenciales de `config/oracle.properties` y se conecta con el Wallet.
- Maven Wrapper.

Propiedades del arquetipo: `groupId`, `artifactId`, `version`, `package`, `puerto` y `descripcion`.

```bash
# 1. Instalar el arquetipo en el repositorio local de Maven
cd arquetipo/foro-ms-arquetipo
mvn install

# 2. Generar un microservicio nuevo (así se generó ms-moderacion)
cd ../..
mvn archetype:generate -DarchetypeGroupId=cl.duoc.foros -DarchetypeArtifactId=foro-ms-arquetipo \
    -DarchetypeVersion=1.0.0 -DgroupId=cl.duoc.foros -DartifactId=ms-moderacion -Dversion=0.1.0 \
    -Dpackage=cl.duoc.foros.moderacion -Dpuerto=8083 -DinteractiveMode=false
```

## ms-moderacion (puerto 8083, solo ADMIN)

Generado con el arquetipo. Cambia el estado de temas y comentarios a `BANEADO` (o los restaura a `ACTIVO`).
Nada se borra de la base. Usa las mismas tablas `FOR_TEMA` y `FOR_COMENTARIO`, que ya tenían el estado `BANEADO`.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/moderacion/resumen` | Totales de temas y comentarios activos y baneados |
| GET | `/api/moderacion/temas?estado=BANEADO` | Temas por estado (`ACTIVO`, `ELIMINADO`, `BANEADO`) |
| GET | `/api/moderacion/comentarios?estado=BANEADO` | Comentarios por estado |
| PUT | `/api/moderacion/temas/{id}/banear` | Banea un tema activo (409 si no está activo) |
| PUT | `/api/moderacion/temas/{id}/restaurar` | Restaura un tema baneado |
| PUT | `/api/moderacion/comentarios/{id}/banear` | Banea un comentario activo |
| PUT | `/api/moderacion/comentarios/{id}/restaurar` | Restaura un comentario baneado |

Un USUARIO recibe 403 y una petición sin credenciales recibe 401. La carpeta **4. ms-moderacion (ADMIN)**
de la colección de Postman prueba todos los casos.

```bash
cd ms-moderacion
./mvnw spring-boot:run      # Windows: mvnw.cmd spring-boot:run
```

## Frontend Angular: TecnoForo

En `frontend/`. Angular 22 + Bootstrap 5 + Bootstrap Icons. Desde la Sumativa 3 **toda la información
viene de los microservicios** por HTTP (ver la sección Sumativa 3). Primero se levantan los tres
microservicios y después:

```bash
cd frontend
npm install
npm start        # http://localhost:4200 (el proxy envía /api a los puertos 8081, 8082 y 8083)
```

Usuarios de prueba: `admin` / `Admin#2026` (ADMIN) y `jperez` / `Usuario#2026` (USUARIO).
`rmunoz` está deshabilitado y no puede entrar.

### Pantallas

| Pantalla | Ruta | Acceso |
|---|---|---|
| Inicio (categorías, recientes, más comentados, buscador) | `/` | Público |
| Temas por categoría y búsqueda | `/temas?categoria=&q=` | Público |
| Detalle de tema y comentarios | `/temas/:id` | Público (comentar requiere sesión) |
| Publicar tema | `/temas/nuevo` | USUARIO y ADMIN |
| Inicio de sesión | `/login` | Sin sesión |
| Registro de usuarios | `/registro` | Sin sesión |
| Recuperar contraseña (2 pasos, correo simulado) | `/recuperar` | Sin sesión |
| Modificación de perfil y cambio de contraseña | `/perfil` | USUARIO y ADMIN |
| Moderación: banear y restaurar | `/admin/moderacion` | Solo ADMIN |
| Gestión de usuarios: habilitar, deshabilitar y cambiar rol | `/admin/usuarios` | Solo ADMIN |

### Roles

- **USUARIO**: publica temas, comenta, elimina sus propios temas y comentarios, y edita su perfil.
- **ADMIN**: todo lo anterior, más eliminar o banear cualquier tema o comentario, restaurar lo baneado
  y gestionar usuarios. Las rutas de administración están protegidas con `adminGuard`.

### Validaciones

Todos los formularios usan formularios reactivos con mensajes bajo cada campo.

La contraseña tiene **7 reglas de seguridad**: obligatoria, mínimo 8 caracteres, máximo 20, una mayúscula,
una minúscula, un número y un carácter especial, sin espacios. Se muestran en vivo con la lista de reglas.

Además se valida:

- Nombre de usuario: 3 a 20 caracteres en minúscula, números, punto o guion bajo, sin repetir.
- Nombre completo: solo letras.
- Correo: formato válido y sin repetir.
- Fecha de nacimiento: edad mínima de 14 años y no futura.
- Contraseña: la confirmación debe coincidir.
- Aceptar las normas del foro.
- Título del tema: entre 10 y 150 caracteres. Contenido: entre 20 y 2000 (igual que el backend).
- Comentario: entre 2 y 1000 caracteres (igual que el backend).
- Ningún texto puede contener solo espacios.
- Código de recuperación: 6 dígitos.

### Diseño responsivo

Grid de 12 columnas de Bootstrap con tres tamaños de pantalla: móvil (`col-12`), tablet (`col-sm-*` / `col-md-*`)
y escritorio (`col-lg-*` / `col-xl-*`). El menú se colapsa en móvil, las columnas secundarias de las
tablas se ocultan en pantallas pequeñas (`d-none d-md-table-cell`) y hay ajustes con `@media` en `styles.css`.

### Patrones de diseño

- **Facade** (`src/app/facade/foro.facade.ts`): los componentes solo hablan con `ForoFacade`, que concentra
  la lógica de negocio (sesión, permisos por rol, publicar, comentar, moderar). Los componentes no conocen
  los stores ni HttpClient. Sus métodos se agrupan igual que los microservicios: usuarios, foro y moderación,
  y cada uno devuelve un `Observable<Resultado>` que nunca falla (los errores llegan como mensaje).
- **Observer** (`src/app/servicios/*.store.ts`): los stores guardan las listas en *signals*. Cada cambio
  crea una lista nueva y todas las vistas que la observan se actualizan solas: contadores, listados y
  panel de moderación.
- **Singleton**: los stores y el facade son servicios `providedIn: 'root'`, con una sola instancia en
  toda la aplicación.
- **Guard** (`src/app/guards/guards.ts`): controla el acceso a las rutas según la sesión y el rol.
- **Interceptor / Chain of Responsibility** (`src/app/interceptores/`): cada petición HTTP pasa por
  `authInterceptor` (agrega las credenciales) y `erroresInterceptor` (traduce los errores a mensajes).

```
Páginas ──> ForoFacade ──> UsuariosApi / ForoApi / ModeracionApi ──> interceptores ──> proxy ──> ms-usuarios / ms-foro / ms-moderacion
                 │
                 └──> Stores (signals: listas que observan las páginas) + SesionService
```

## Estrategia de ramas

Se usa **Trunk Based Development**: `main` es la rama principal y cada cambio se hace en una rama corta
`feature/*` que se integra a `main` con merge (`feature/arquetipo`, `feature/ms-moderacion`, `feature/frontend`).
En la Sumativa 3: `feature/backend-ajustes`, `feature/frontend-api`, `feature/pruebas-unitarias`, `feature/sonarqube`,
`feature/sonar-hallazgos`, `feature/mensaje-502`, `feature/prueba-fecha-local` y `feature/readme-final`.

---

# Sumativa 3: integración, pruebas unitarias y SonarQube

## Qué cambió

| Parte | Cambio |
|---|---|
| Frontend | Se eliminaron los datos estáticos: todo se lee y se guarda en los microservicios por HTTP |
| ms-usuarios | Recuperar contraseña en dos pasos (`/api/auth/recuperacion` y `/confirmar`) |
| Los 3 microservicios y el arquetipo | El 401 no envía `WWW-Authenticate` cuando la petición trae `X-Requested-With: XMLHttpRequest` (así el navegador no abre su ventana de login); Postman sigue igual. Pool de 3 conexiones (la base es compartida) |
| `sql/01_esquema_y_datos.sql` | Corre en el esquema del usuario conectado (ya no fija `FORO_APP`) |
| Frontend | Pruebas unitarias con Vitest y cobertura LCOV para SonarQube |

## Requisitos probados

La entrega se probó en Windows 11 con:

| Herramienta | Versión | Nota |
|---|---|---|
| Java (JDK) | 26 | Los `pom.xml` compilan para Java 21 (`java.version=21`), así que sirve cualquier JDK 21 o superior |
| Node.js | 24 | Para Angular 22 (`npm`, `ng`, Vitest) |
| Git | — | Historial con ramas `feature/*` |
| SonarQube Community Build | 26.12 | Local, sin Docker |

En **PowerShell** el Maven Wrapper se ejecuta con `.\mvnw.cmd` (PowerShell no ejecuta archivos de la carpeta
actual sin `.\`); en `cmd` basta con `mvnw.cmd`.

## Integración Angular ↔ microservicios

El servidor de desarrollo de Angular usa `frontend/proxy.conf.json`: el navegador solo habla con
`localhost:4200` y el proxy reenvía cada ruta al microservicio que corresponde (no hace falta CORS).

| Ruta | Microservicio |
|---|---|
| `/api/auth`, `/api/usuarios` | ms-usuarios (8081) |
| `/api/categorias`, `/api/temas`, `/api/comentarios` | ms-foro (8082) |
| `/api/moderacion` | ms-moderacion (8083) |

| Archivo | Rol |
|---|---|
| `src/app/api/*-api.service.ts` | Un cliente `HttpClient` por microservicio |
| `src/app/servicios/sesion.service.ts` | Sesión HTTP Basic en `sessionStorage` (se borra al cerrar la pestaña) |
| `src/app/interceptores/auth.interceptor.ts` | Agrega `Authorization: Basic ...` y `X-Requested-With` a `/api/**` |
| `src/app/interceptores/errores.interceptor.ts` | Convierte errores HTTP en mensajes (usa `mensaje` y `detalles` del backend); un 401 con sesión la cierra; 502, 503 y 504 (microservicio apagado detrás del proxy) muestran "El servicio no está disponible en este momento..." |
| `src/app/facade/foro.facade.ts` | Llama a la API, actualiza los stores y devuelve `Observable<Resultado>` |
| `src/app/servicios/*.store.ts` | Listas en signals (categorías, temas, comentarios, usuarios, moderación) |

Orden para levantar todo (cada uno en su propia terminal):

```bat
cd ms-usuarios   && mvnw.cmd spring-boot:run
cd ms-foro       && mvnw.cmd spring-boot:run
cd ms-moderacion && mvnw.cmd spring-boot:run
cd frontend      && npm install && npm start
```

En PowerShell (cada línea en su propia ventana):

```powershell
cd ms-usuarios;   .\mvnw.cmd spring-boot:run
cd ms-foro;       .\mvnw.cmd spring-boot:run
cd ms-moderacion; .\mvnw.cmd spring-boot:run
cd frontend;      npm install; npm start
```

Si los microservicios no están en ejecución, la aplicación muestra un aviso con el botón **Reintentar**.

## Pruebas unitarias (Vitest)

Angular 22 usa **Vitest** como ejecutor de pruebas por defecto (Karma quedó obsoleto desde Angular 21).
El builder `@angular/build:unit-test` corre las pruebas en `jsdom` y genera la cobertura con V8.

```bash
cd frontend
npm test                  # modo observación
npm run test:coverage     # una vez, con cobertura (coverage/foro-web/index.html y lcov.info)
```

Hay **134 pruebas** en 12 archivos `*.spec.ts`:

| Qué se prueba | Archivo |
|---|---|
| Validadores de formularios (contraseña segura, confirmación, edad, espacios, mensajes) | `validadores/validadores.spec.ts` |
| Endpoints que llama cada cliente HTTP (`HttpTestingController`) | `api/apis.spec.ts` |
| Encabezados y traducción de errores, incluido el aviso de servicio no disponible (502, 503 y 504) | `interceptores/interceptores.spec.ts` |
| Sesión en `sessionStorage` | `servicios/sesion.service.spec.ts` |
| Stores, avisos e íconos | `servicios/stores.spec.ts` |
| Reglas de negocio del facade, con las APIs simuladas (`vi.fn`) | `facade/foro.facade.spec.ts` |
| Guards por rol | `guards/guards.spec.ts` |
| Cada página: formularios válidos e inválidos, éxito y error del backend | `paginas/*.spec.ts` |
| Menú, aviso de backend caído, rutas protegidas | `app.spec.ts`, `app.config.spec.ts` |

Los datos y simulaciones de prueba están en `src/testing/` (no cuentan para la cobertura).
El umbral mínimo es **80%** en sentencias, ramas, funciones y líneas: si baja, `npm run test:coverage` falla.

Resultado de `npm run test:coverage` (13-12-2026): **134 de 134 pruebas OK** y cobertura de
**97,64% de sentencias (1742/1784), 99,05% de ramas (523/528), 94,53% de funciones (242/256) y 99,79% de líneas (978/980).**

## SonarQube local (sin Docker)

1. Instalar **Java 21** (el mismo de los microservicios sirve) y descargar **SonarQube Community Build** (zip) desde
   <https://www.sonarsource.com/products/sonarqube/downloads/>.
2. Descomprimir en una ruta corta, por ejemplo `C:\sonarqube`, y ejecutar
   `C:\sonarqube\bin\windows-x86-64\StartSonar.bat`. Esperar el mensaje *SonarQube is operational*.
3. Abrir <http://localhost:9000>, entrar con `admin` / `admin` y cambiar la clave.
4. **Create project → Local project**, clave `tecnoforo-frontend`, rama `main`. Elegir **Locally** y generar
   un **token de usuario** (*My Account → Security*, tipo *User Token*, con fecha de vencimiento).
5. En otra terminal (PowerShell), dejar el token en la variable de entorno `SONAR_TOKEN` y correr el análisis.
   El token **no va en la línea de comandos** ni en ningún archivo: el scanner lo lee solo de la variable.

   ```powershell
   cd frontend
   npm run test:coverage
   $env:SONAR_TOKEN = "TU_TOKEN"     # solo vive en esta ventana de PowerShell
   npx @sonar/scan
   ```

   El scanner lee `frontend/sonar-project.properties` (servidor, fuentes, pruebas y `coverage/foro-web/lcov.info`).
6. Volver a <http://localhost:9000>: el proyecto muestra **Coverage** sobre 80% y el Quality Gate.
7. Para cerrar SonarQube: **Ctrl+C** en la ventana de `StartSonar.bat` y **esperar** a que termine
   (*SonarQube is stopped*) antes de cerrarla. Cerrar la ventana con la X o matar los procesos puede
   corromper la base embebida (`data/sonar.mv.db`).

`main.ts` (solo arranca Angular) y `src/app/modelos/` (interfaces sin código) quedan fuera del cálculo de cobertura.

### Resultado del análisis

| Métrica | Resultado |
|---|---|
| Quality Gate | **Passed** |
| Cobertura | **99,5%** (987 líneas por cubrir) |
| Security | **A** — 0 vulnerabilidades |
| Reliability | **A** — 0 bugs |
| Maintainability | **A** |
| Duplicación | **0%** |

### Issue abierto a propósito: S3516 en `camposIguales`

SonarQube reporta `typescript:S3516` ("la función siempre retorna el mismo valor") en `camposIguales`
(`src/app/validadores/validadores.ts`). Se deja **abierto a propósito**: es un validador de **grupo**
(contraseña y confirmación) que, cuando no coinciden, marca el error directamente en el campo de
confirmación con `setErrors`, para que el mensaje aparezca **bajo ese campo** y no a nivel del formulario.
Por eso siempre retorna `null`: el resultado del grupo no se usa. No es un error; si se quisiera cerrar,
se aceptaría en SonarQube con **Open → Accept** y un comentario con esta explicación.

## Usuarios para la demo

| Usuario | Clave | Rol | Para mostrar |
|---|---|---|---|
| `admin` | `Admin#2026` | ADMIN | Moderación, gestión de usuarios, eliminar y banear |
| `jperez` | `Usuario#2026` | USUARIO | Publicar, comentar, perfil, eliminar lo propio |
| `rmunoz` | `Usuario#2026` | USUARIO deshabilitado | El login lo rechaza |

---

# EFT: Docker en la nube, pipeline y pruebas del backend

## Qué cambió

| Parte | Cambio |
|---|---|
| Docker | `Dockerfile` en cada microservicio (compila con el Maven Wrapper y corre con el JRE 21) y en `frontend/` (compila Angular y lo sirve con **nginx**). `docker-compose.yml` levanta los 4 contenedores |
| Pipeline | `.github/workflows/pipeline.yml` (GitHub Actions): pruebas y cobertura de los 3 microservicios y del frontend; si todo pasa en `main`, construye las 4 imágenes y las publica en **GitHub Container Registry** (`ghcr.io/jedicito/tecnoforo-*`) |
| Nube | Despliegue en **GitHub Codespaces** con `docker compose`; el puerto 8080 queda con una **URL pública** (`https://<codespace>-8080.app.github.dev`) |
| Backend | **Pruebas unitarias** (JUnit 5 + Mockito) y **JaCoCo** en los 3 microservicios y en el arquetipo; `mvn verify` falla si la cobertura de líneas baja del 80% |
| ms-usuarios | Por seguridad, una cuenta **ADMIN** no puede usar "Recuperar contraseña" (el correo es simulado y el código viaja en la respuesta) |
| Frontend | El **autor** edita su tema (título, contenido y categoría) y sus comentarios, con las mismas validaciones que al publicar. Ilustraciones SVG propias en la portada y en las pantallas de acceso |

> Play with Docker (la herramienta de la guía) dejó de funcionar el 1 de marzo de 2026. Se usa GitHub
> Codespaces: una máquina en la nube de GitHub con Docker, que publica cada puerto con una URL.

## Arquitectura en Docker

```
Navegador ──HTTPS──> URL pública de Codespaces (puerto 8080)
                         │
                   [frontend: nginx]  ── sirve Angular (dist/foro-web/browser)
                         │  /api/auth, /api/usuarios              ──> [ms-usuarios:8081]
                         │  /api/categorias, /api/temas, /api/comentarios ──> [ms-foro:8082]
                         │  /api/moderacion                       ──> [ms-moderacion:8083]
                                                                         │
                                         config/ (Wallet + oracle.properties, montado solo lectura)
                                                                         │
                                                         Oracle Autonomous Database (Oracle Cloud)
```

- nginx cumple el mismo papel que `proxy.conf.json` en desarrollo: el navegador solo habla con un origen,
  así que no hace falta CORS ni cambiar URLs en Angular.
- Solo se publica el puerto 8080. Los microservicios quedan en la red interna de Docker.
- **Las imágenes no contienen credenciales:** `config/` se monta al arrancar (`./config:/app/config:ro`).
  Como cada microservicio se ejecuta desde `/app/servicio`, la ruta `../config` del `application.properties`
  funciona igual que en el PC.

## Despliegue en GitHub Codespaces

1. En GitHub: **Code → Codespaces → Create codespace on main** (o abrir el existente y ejecutar `git pull`).
2. Arrastrar la carpeta `config/` (Wallet y `oracle.properties`) al explorador del Codespace, en la raíz
   del repositorio. Está en `.gitignore`: no se sube a GitHub.
3. En la terminal del Codespace:

   ```bash
   docker compose up -d --build      # la primera vez tarda unos 10 minutos
   docker compose ps                 # los 4 contenedores en "running"
   docker compose logs -f ms-usuarios   # Ctrl+C para salir de los logs
   ```

4. Pestaña **Puertos** → puerto **8080** → clic derecho → **Visibilidad del puerto → Público**.
   Abrir la dirección local (`https://<codespace>-8080.app.github.dev`): es la URL pública de la aplicación.
5. Al terminar: `docker compose down` y detener el Codespace (con la URL pública activa, cualquiera que la
   conozca puede usar la aplicación).

En la configuración de GitHub (**Settings → Codespaces → Default idle timeout**) conviene subir el tiempo de
inactividad a 240 minutos para que el Codespace no se detenga durante una demostración.

## Pipeline CI/CD (GitHub Actions)

Se ejecuta en cada push a `main`, en cada pull request y a mano (**Actions → Pipeline CI/CD → Run workflow**).

| Job | Qué hace |
|---|---|
| `Pruebas ms-usuarios / ms-foro / ms-moderacion` | `mvnw verify`: pruebas, reporte JaCoCo y umbral de 80% |
| `Pruebas y build del frontend` | `npm ci`, `npm run test:coverage` (Vitest, umbral 80%) y `ng build` |
| `Imágenes Docker -> ghcr.io` | Solo si los anteriores pasan: `docker compose build` y `docker compose push` a GitHub Container Registry |

No usa secretos propios: el `GITHUB_TOKEN` lo entrega GitHub en cada ejecución. Las imágenes quedan en la
pestaña **Packages** del perfil de GitHub.

## Pruebas unitarias del backend (JUnit 5 + Mockito + JaCoCo)

Los repositorios se simulan con Mockito, así que las pruebas no necesitan Oracle.

```bash
cd ms-usuarios        # o ms-foro, o ms-moderacion
./mvnw verify         # Windows: .\mvnw.cmd verify   -> target/site/jacoco/index.html
```

| Microservicio | Pruebas | Cobertura de líneas | Cobertura de ramas |
|---|---|---|---|
| ms-usuarios | 28 | 92,6% | 98,4% |
| ms-foro | 34 | 95,2% | 90,0% |
| ms-moderacion | 25 | 92,3% | 95,5% |

Qué se prueba en cada uno: servicios (reglas de negocio y permisos por rol y por autor), controladores,
manejo global de errores (cada tipo de error con su código HTTP y el JSON común), respuestas 401/403 de
Spring Security (con y sin `X-Requested-With`), carga de usuarios para el login y el usuario de la sesión.
`*Application.java` (solo arranca Spring Boot) queda fuera del cálculo.

Frontend: **141 pruebas** con Vitest (97,4% de sentencias, 98,8% de ramas y 99,8% de líneas).

## SonarQube local para el backend

Con SonarQube encendido (ver la sección de la Sumativa 3) y un token en la variable `SONAR_TOKEN`
(nunca en la línea de comandos), en PowerShell desde cada microservicio:

```powershell
$env:SONAR_TOKEN = "TU_TOKEN"     # solo vive en esta ventana
cd ms-usuarios;   .\mvnw.cmd verify org.sonarsource.scanner.maven:sonar-maven-plugin:sonar; cd ..
cd ms-foro;       .\mvnw.cmd verify org.sonarsource.scanner.maven:sonar-maven-plugin:sonar; cd ..
cd ms-moderacion; .\mvnw.cmd verify org.sonarsource.scanner.maven:sonar-maven-plugin:sonar; cd ..
```

Cada `pom.xml` ya trae el servidor (`http://localhost:9000`), la clave del proyecto
(`tecnoforo-ms-usuarios`, `tecnoforo-ms-foro`, `tecnoforo-ms-moderacion`) y la ruta del reporte JaCoCo.
SonarQube muestra 4 proyectos: los 3 microservicios y `tecnoforo-frontend`.

## Estrategia de ramas (EFT)

`feature/docker-pipeline`, `feature/pruebas-backend`, `feature/editar-publicaciones`,
`feature/ilustraciones` y `feature/readme-eft`, integradas a `main` con merge.
