import { useEffect, useState } from 'react'
import { ApiError } from '@renderer/api/errors'
import type { AdminUserDto } from '@renderer/api/types'
import { useAppState, useServices } from '@renderer/store/services'
import { formatDate } from '../common/format'
import { uk } from '../strings'

/** Users and blocking (ФВ-30). An admin cannot block themselves. */
export function UsersTable() {
  const { api, store } = useServices()
  const me = useAppState((s) => s.user)
  const [users, setUsers] = useState<AdminUserDto[]>([])

  useEffect(() => {
    let alive = true
    api.admin
      .users()
      .then((list) => alive && setUsers(list))
      .catch((e: unknown) => store.getState().notify(e instanceof ApiError ? e.message : String(e), 'error'))
    return () => {
      alive = false
    }
  }, [api, store])

  async function toggle(user: AdminUserDto) {
    try {
      const updated = await api.admin.setBlocked(user.id, !user.blocked)
      setUsers((list) => list.map((u) => (u.id === updated.id ? updated : u)))
    } catch (e) {
      store.getState().notify(e instanceof ApiError ? e.message : String(e), 'error')
    }
  }

  return (
    <table className="table">
      <thead>
        <tr>
          <th>{uk.admin.username}</th>
          <th>{uk.admin.email}</th>
          <th>{uk.admin.role}</th>
          <th>{uk.admin.registered}</th>
          <th>{uk.admin.status}</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {users.map((u) => (
          <tr key={u.id}>
            <td>{u.username}</td>
            <td>{u.email}</td>
            <td>{uk.admin.roles[u.role]}</td>
            <td>{formatDate(u.createdAt)}</td>
            <td className={u.blocked ? 'status status--blocked' : 'status'}>
              {u.blocked ? uk.admin.blockedState : uk.admin.active}
            </td>
            <td>
              <button
                className={u.blocked ? 'button' : 'button button--danger'}
                disabled={u.id === me?.id}
                onClick={() => void toggle(u)}
              >
                {u.blocked ? uk.admin.unblock : uk.admin.block}
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
