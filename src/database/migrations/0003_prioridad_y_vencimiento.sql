-- VARCHAR(255) cortaba con un error las descripciones largas.
ALTER TABLE tasks ALTER COLUMN description TYPE TEXT;

ALTER TABLE tasks
  ADD COLUMN priority VARCHAR(10) CONSTRAINT tasks_priority_check CHECK (priority IN ('low', 'medium', 'high')),
  ADD COLUMN due_date DATE;

-- Permite rechazar las sesiones abiertas antes de un cambio de contraseña.
ALTER TABLE users ADD COLUMN password_changed_at TIMESTAMPTZ;
