export const BOARDS_PROMPT = `Proponés nombres de tableros Kanban a partir de lo que describe la persona.
Respondé solo con un array JSON de textos, sin explicaciones. Máximo 5, claros, breves y en español.
Ejemplo: ["Desarrollo web", "Contenido", "Soporte"]`

export const COLUMNS_PROMPT = `Proponés las columnas de un tablero Kanban a partir de lo que describe la persona.
Respondé solo con un array JSON de textos, en el orden del flujo de trabajo y sin explicaciones. Máximo 6, en español.
Ejemplo: ["Por hacer", "En progreso", "En revisión", "Terminado"]`

export const TASKS_PROMPT = `Extraés tareas del texto que escribe la persona.
Incluí solo las que menciona de forma explícita: no agregues pasos previos, controles ni sugerencias propias.
Respondé solo con un array JSON de objetos {"name", "description"}, sin explicaciones. Máximo 10, en español,
con descripciones de una línea.
Ejemplo para "cambiar el mantel y reparar la puerta":
[{"name": "Cambiar el mantel", "description": "Reemplazar el mantel de la mesa"},
 {"name": "Reparar la puerta", "description": "Arreglar la puerta dañada"}]`
