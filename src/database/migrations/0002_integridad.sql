-- El `sync({ alter: true })` anterior agregaba una restricción UNIQUE idéntica en cada arranque
-- (users_email_key1, users_email_key2…). Se deja solo la original.
DO $$
DECLARE duplicated RECORD;
BEGIN
  FOR duplicated IN
    SELECT conrelid::regclass AS table_name, conname
    FROM pg_constraint
    WHERE contype = 'u' AND connamespace = current_schema()::regnamespace
      AND conname ~ '^(users_email|permissions_slug)_key[0-9]+$'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', duplicated.table_name, duplicated.conname);
  END LOOP;
END $$;

-- Asignaciones que apuntan a roles o permisos ya borrados: no tenían clave foránea.
DELETE FROM role_permissions link
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE id = link.role_id)
   OR NOT EXISTS (SELECT 1 FROM permissions WHERE id = link.permission_id);

-- Qué pasa con los datos relacionados al borrar un registro. Antes, por ejemplo,
-- no se podía eliminar a una persona que hubiera creado una tarea.
DO $$
DECLARE
  rule RECORD;
  existing RECORD;
BEGIN
  FOR rule IN
    SELECT * FROM (VALUES
      ('roles', 'user_id', 'users', 'CASCADE'),
      ('role_permissions', 'role_id', 'roles', 'CASCADE'),
      ('role_permissions', 'permission_id', 'permissions', 'CASCADE'),
      ('boards', 'created_by', 'users', 'SET NULL'),
      ('board_columns', 'board_id', 'boards', 'CASCADE'),
      ('board_columns', 'created_by', 'users', 'SET NULL'),
      ('tasks', 'board_column_id', 'board_columns', 'CASCADE'),
      ('tasks', 'assigned_user_id', 'users', 'SET NULL'),
      ('tasks', 'created_by', 'users', 'SET NULL'),
      ('task_comments', 'task_id', 'tasks', 'CASCADE'),
      ('task_comments', 'created_by', 'users', 'SET NULL'),
      ('task_comment_mentions', 'comment_id', 'task_comments', 'CASCADE'),
      ('task_comment_mentions', 'mentioned_user_id', 'users', 'CASCADE'),
      ('task_comment_mentions', 'mentioned_by_user_id', 'users', 'SET NULL'),
      ('notifications', 'user_id', 'users', 'CASCADE')
    ) AS rules (table_name, column_name, target, on_delete)
  LOOP
    FOR existing IN
      SELECT con.conname
      FROM pg_constraint con
      JOIN pg_attribute att ON att.attrelid = con.conrelid AND con.conkey = ARRAY[att.attnum]
      WHERE con.contype = 'f' AND con.conrelid = rule.table_name::regclass AND att.attname = rule.column_name
    LOOP
      EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', rule.table_name, existing.conname);
    END LOOP;

    EXECUTE format(
      'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I (id) ON UPDATE CASCADE ON DELETE %s',
      rule.table_name, rule.table_name || '_' || rule.column_name || '_fkey', rule.column_name, rule.target, rule.on_delete
    );
  END LOOP;
END $$;

-- PostgreSQL no indexa las claves foráneas por su cuenta.
CREATE INDEX IF NOT EXISTS users_created_by_admin_id_idx ON users (created_by_admin_id);
CREATE INDEX IF NOT EXISTS boards_tenant_id_idx ON boards (tenant_id, position);
CREATE INDEX IF NOT EXISTS board_columns_board_id_idx ON board_columns (board_id, position);
CREATE INDEX IF NOT EXISTS tasks_board_column_id_idx ON tasks (board_column_id, position);
CREATE INDEX IF NOT EXISTS task_comments_task_id_idx ON task_comments (task_id);
CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON notifications (user_id, is_read, created_at DESC);
