# Conectar Panorama a Supabase (nube y seguridad)

Sin esto Panorama sigue funcionando, pero guarda los datos solo en el equipo. Con esto cada persona tiene su cuenta y ve sus empresas en el celular y en el PC.

## 1. Crear el proyecto (gratis)
1. Entra a https://supabase.com y crea una cuenta.
2. Pulsa **New project**. Escoge un nombre (por ejemplo `panorama`), una contraseña fuerte para la base de datos (guárdala; la app no la usa) y la región **South America (São Paulo)**.

## 2. Crear las tablas y las reglas de seguridad
1. En el menú izquierdo abre **SQL Editor** → **New query**.
2. Pega todo el contenido de [`schema.sql`](schema.sql) y pulsa **Run**. Se puede volver a ejecutar sin perder datos.

Qué crea:
- `companies`: cada empresa con sus datos. **RLS activo**: solo la ven sus miembros, solo la editan el dueño o los editores y solo la borra el dueño.
- `company_members`: quién tiene acceso a cada empresa y con qué rol (`owner`, `editor`, `lector`).
- `profiles`: el nombre de cada usuario (cada uno ve solo el suyo).
- `sector_profiles`: la base de conocimiento por sector. Los usuarios solo la leen; solo el administrador la cambia.
- `save_company`: guarda con control de versión, para que dos dispositivos no se pisen los cambios.
- `add_member`: invita por correo. Solo puede usarla el dueño de la empresa, y la persona invitada debe tener la cuenta confirmada.

### 2b. Activar la red de empresas
En otra consulta nueva pega [`schema-red.sql`](schema-red.sql) y pulsa **Run**. Crea:
- **Equipos con roles**: dueño, admin, editor y lector, más un cargo libre (Contador, Ventas…). También invitaciones con código `XXXX-XXXX` que vencen y tienen un límite de usos.
- **Perfiles de persona** con avatar, cargo, bio y habilidades. El correo nunca se muestra.
- **Perfil público de la empresa**: está oculto hasta que el dueño lo active. Solo se muestra ese perfil; los datos internos nunca salen.
- **Conexiones** entre empresas, con solicitud y aceptación.
- **Muro** con publicaciones, comentarios, apoyos y reportes.
- **Chat interno del equipo**, en tiempo real: solo para las personas invitadas a la empresa con el código. (El esquema también trae chat entre empresas y mensajes directos, que la app hoy no usa.)
- **Archivos**: bucket privado `archivos` de máximo 20 MB por archivo. Solo lo ven quienes tienen acceso a esa empresa o a esa conversación.
- **Tareas** del equipo.
- **Puntos**: los da el servidor, con límite diario, y nadie puede editarlos.
- **Panel de administración** de la plataforma.

Para nombrarte administrador de la plataforma, regístrate primero en la app y luego ejecuta en el SQL Editor:
```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'tu-correo@ejemplo.com');
```

> Las reglas de seguridad se prueban en un Postgres real con `npm run test:rls`: son 67 casos, entre ellos que un ajeno no lea chats, que nadie se suba de rol o se edite los puntos y que un lector no publique.

## 3. Ajustar el inicio de sesión
En **Authentication → Sign In / Providers → Email**:
- Deja activo **Confirm email**.
- En **Authentication → URL Configuration**, pon en *Site URL* la dirección donde se abre la app (por ejemplo `https://vayezaza.github.io/PANORAMA-2.0/`).

## 4. Conectar la app
En **Project Settings → API** copia:
- **Project URL**
- **anon public key**

Pégalas en Panorama → **Ajustes → Cuenta y nube**, o en `js/config.js` para que todas las copias de la app las traigan.

> La *anon key* es pública por diseño: puede ir dentro de la app. Lo que protege los datos son las reglas RLS del paso 2.
> **Nunca** pongas la `service_role key` en la app ni en GitHub.

## 5. Cargar los perfiles y temas por sector en la nube
Cada sector (café, cacao, agro, comercio, manufactura, alimentos, servicios, tecnología, construcción, logística y otro) tiene un perfil con su **tema visual** (colores y paisaje), indicadores, obligaciones con enlace oficial, riesgos frecuentes y fuentes de datos abiertos.

1. En **SQL Editor** → **New query**, pega todo el contenido de [`seed-sectores.sql`](seed-sectores.sql) y pulsa **Run**. Se puede volver a ejecutar sin problema.
2. Para cambiar un tema o un indicador sin publicar otra versión de la app: edita `data/sectores.json`, ejecuta `node scripts/gen-sectores.mjs` (o `npm run build:web`) y vuelve a correr el SQL generado.

Cómo lo usa la app:
- Lee `sector_profiles` con la sesión de la persona (solo usuarios con cuenta, política `sector_read`). Si no hay conexión, usa la copia incluida en `js/sectores/datos.js`.
- Lo que elige cada empresa (sector, paisaje, colores, respuestas del registro) se guarda dentro de la empresa, en `companies.info`, con las mismas reglas RLS: solo la ven sus miembros.
