import { Permission } from '../modules/access/permission.model'
import { RolePermission } from '../modules/access/role-permission.model'
import { Board } from '../modules/boards/board.model'
import { BoardColumn } from '../modules/columns/column.model'
import { TaskCommentMention } from '../modules/comments/comment-mention.model'
import { TaskComment } from '../modules/comments/comment.model'
import { Notification } from '../modules/notifications/notification.model'
import { Role } from '../modules/roles/role.model'
import { Task } from '../modules/tasks/task.model'
import { Users } from '../modules/users/user.model'

export const MODELS = [
  Users,
  Role,
  Permission,
  RolePermission,
  Board,
  BoardColumn,
  Task,
  TaskComment,
  TaskCommentMention,
  Notification
]
