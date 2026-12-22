# Kanban Board API

[![CI](https://github.com/maurolores92/kanban-board-back/actions/workflows/ci.yml/badge.svg)](https://github.com/maurolores92/kanban-board-back/actions/workflows/ci.yml)

API REST y tiempo real de un gestor de tableros Kanban multi-equipo: permisos por rol, comentarios con menciones, notificaciones y sugerencias con IA.

La interfaz está en [kanban-board-front](https://github.com/maurolores92/kanban-board-front) (Next.js + React).

## Ponerla en marcha

Necesitás Node 24. No hace falta instalar PostgreSQL ni Docker: `npm run db:dev` levanta una base local.

```bash
git clone https://github.com/maurolores92/kanban-board-back.git
cd kanban-board-back
npm install
cp .env.example .env     # completá JWT_SECRET_KEY
npm run db:dev           # dejala abierta en una terminal
```

En otra terminal:

```bash
npm run db:migrate
npm run dev
```

La API queda en <http://localhost:5002/api> y la documentación interactiva en <http://localhost:5002/api/docs>.

Con Docker, con la base incluida: `docker compose up --build`.

## Qué resuelve

- **Equipos aislados.** Quien se registra crea un equipo; cada consulta se filtra por él. Un recurso ajeno responde 404, sin revelar que existe.
- **Permisos por rol**, exigidos en la API y no solo ocultos en la interfaz. Nadie puede otorgar permisos que no tiene.
- **Orden consistente al mover tareas**, aunque varias personas lo hagan a la vez.
- **Tiempo real** con Socket.IO: notificaciones personales y cambios de tablero para todo el equipo.
- **IA opcional** (Groq) para proponer tableros, columnas y tareas. La respuesta se valida antes de devolverla.

## Tecnologías

NestJS 12 · TypeScript · PostgreSQL · Sequelize · Socket.IO · JWT · Zod · Swagger · Vitest

## Cómo está organizada

```
src/
├── ai/          Cliente de IA e instrucciones
├── common/      Validaciones y filtros compartidos
├── config/      Variables de entorno validadas al arrancar
├── database/    Conexión, migraciones SQL y orden de elementos
├── modules/     Un módulo por función: auth, boards, tasks…
├── realtime/    Canal de Socket.IO
└── scripts/     Tareas de consola
```

Algunas decisiones:

- **Todo endpoint pide sesión**, salvo los marcados con `@Public()`. Olvidarse un decorador deja el endpoint cerrado, no abierto ([`access.guard.ts`](src/modules/auth/access.guard.ts)).
- **Un único catálogo de permisos** ([`access.catalog.ts`](src/modules/access/access.catalog.ts)) define los tipos, lo que exige cada endpoint y lo que se guarda en la base.
- **La sesión se verifica contra la base en cada pedido.** Cuesta una consulta, pero quitar un permiso o cambiar una contraseña tiene efecto inmediato.
- **Mover una tarea bloquea las columnas del tablero** dentro de una transacción y renumera las afectadas ([`tasks.service.ts`](src/modules/tasks/tasks.service.ts)).
- **Migraciones en SQL**, con un ejecutor propio de pocas líneas ([`migrator.ts`](src/database/migrator.ts)). La primera adopta bases creadas antes de que existieran.
- **Las pruebas usan un PostgreSQL real y descartable**, sin simular la base.

## Variables de entorno

| Variable         | Descripción                                                                  |
| ---------------- | ---------------------------------------------------------------------------- |
| `DATABASE_*`     | Conexión a PostgreSQL: `HOST`, `PORT`, `USER`, `PASSWORD` y `NAME`           |
| `JWT_SECRET_KEY` | Clave para firmar las sesiones, de 32 caracteres o más                       |
| `CORS_ORIGINS`   | Sitios que pueden usar la API, separados por coma. Obligatoria en producción |
| `TRUST_PROXY`    | Cantidad de proxies delante de la API, para limitar pedidos por IP real      |
| `GROQ_API_KEY`   | Opcional. Sin ella, las sugerencias con IA responden 503                     |
| `GROQ_MODEL`     | Modelo de Groq                                                               |

## Comandos

| Comando                          | Qué hace                                                      |
| -------------------------------- | ------------------------------------------------------------- |
| `npm run dev`                    | Servidor con recarga automática                               |
| `npm run db:dev`                 | PostgreSQL local, con datos en `.data/`                       |
| `npm run db:migrate`             | Aplica las migraciones pendientes                             |
| `npm run user:password -- email` | Asigna una contraseña al azar a una cuenta y cierra su sesión |
| `npm test`                       | Pruebas de integración y unitarias                            |
| `npm run lint` · `typecheck`     | Análisis estático                                             |

## Autor

Desarrollado por [Mauricio Lores](https://github.com/maurolores92).
