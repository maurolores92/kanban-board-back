export type CommentNode = {
  id: number
  parentCommentId: number | null
  content: string
  isDeleted: boolean
  mentions?: unknown[]
}

export type CommentTree<T extends CommentNode> = T & { replies: CommentTree<T>[] }

/** Agrupa las respuestas dentro de su comentario y oculta el contenido de los eliminados. */
export const buildCommentTree = <T extends CommentNode>(comments: T[]): CommentTree<T>[] => {
  const nodes = comments.map((comment): CommentTree<T> => ({
    ...comment,
    ...(comment.isDeleted ? { content: 'Comentario eliminado', mentions: [] } : {}),
    replies: []
  }))
  const byId = new Map(nodes.map(node => [node.id, node]))

  return nodes.filter(node => {
    const parent = node.parentCommentId === null ? undefined : byId.get(node.parentCommentId)
    parent?.replies.push(node)

    return !parent
  })
}
