-- Esquema de partida. Usa IF NOT EXISTS para adoptar sin cambios las bases creadas antes de tener migraciones.

DO $$ BEGIN
  CREATE TYPE enum_permissions_type AS ENUM ('page', 'component', 'action');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  slug VARCHAR(255),
  color VARCHAR(255),
  user_id INTEGER,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  last_name VARCHAR(255),
  email VARCHAR(255) CONSTRAINT users_email_key UNIQUE,
  phone VARCHAR(255),
  password VARCHAR(255),
  is_admin BOOLEAN DEFAULT FALSE,
  role_id INTEGER REFERENCES roles (id) ON UPDATE CASCADE ON DELETE SET NULL,
  created_by_admin_id INTEGER,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS permissions (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL CONSTRAINT permissions_slug_key UNIQUE,
  description VARCHAR(255),
  type enum_permissions_type DEFAULT 'page',
  resource VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INTEGER NOT NULL,
  permission_id INTEGER NOT NULL,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS boards (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  position INTEGER DEFAULT 0,
  tenant_id INTEGER REFERENCES users (id) ON UPDATE CASCADE,
  created_by INTEGER,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS board_columns (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  position INTEGER,
  board_id INTEGER,
  tenant_id INTEGER REFERENCES users (id) ON UPDATE CASCADE,
  created_by INTEGER,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  board_column_id INTEGER,
  name VARCHAR(255),
  description VARCHAR(255),
  position INTEGER,
  tenant_id INTEGER REFERENCES users (id) ON UPDATE CASCADE,
  assigned_user_id INTEGER,
  created_by INTEGER,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS task_comments (
  id SERIAL PRIMARY KEY,
  task_id INTEGER,
  parent_comment_id INTEGER REFERENCES task_comments (id) ON UPDATE CASCADE ON DELETE SET NULL,
  content TEXT,
  is_deleted BOOLEAN DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  tenant_id INTEGER REFERENCES users (id) ON UPDATE CASCADE,
  created_by INTEGER,
  deleted_by INTEGER REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS task_comment_mentions (
  id SERIAL PRIMARY KEY,
  comment_id INTEGER,
  mentioned_user_id INTEGER,
  mentioned_by_user_id INTEGER,
  tenant_id INTEGER REFERENCES users (id) ON UPDATE CASCADE,
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  UNIQUE (comment_id, mentioned_user_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER,
  tenant_id INTEGER REFERENCES users (id) ON UPDATE CASCADE,
  type VARCHAR(255),
  title VARCHAR(255),
  message TEXT,
  data JSONB,
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_by_user_id INTEGER REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
