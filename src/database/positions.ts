import type { Transaction } from 'sequelize'
import type { Sequelize } from 'sequelize-typescript'

/** Guarda la posición de cada fila según su lugar en `ids`, en una sola consulta. */
export const savePositions = async (
  sequelize: Sequelize,
  table: 'boards' | 'board_columns' | 'tasks',
  ids: number[],
  transaction: Transaction
) => {
  if (!ids.length) return

  await sequelize.query(
    `UPDATE ${table} AS item SET position = sorted.position - 1, updated_at = now()
     FROM unnest(ARRAY[:ids]::int[]) WITH ORDINALITY AS sorted (id, position)
     WHERE item.id = sorted.id AND item.position IS DISTINCT FROM sorted.position - 1`,
    { replacements: { ids }, transaction }
  )
}
