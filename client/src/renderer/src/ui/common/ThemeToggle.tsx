import { useAppState } from '@renderer/store/services'
import { uk } from '../strings'

export function ThemeToggle() {
  const theme = useAppState((s) => s.theme)
  const setTheme = useAppState((s) => s.setTheme)
  const next = theme === 'light' ? 'dark' : 'light'
  return (
    <button className="button button--quiet" type="button" onClick={() => setTheme(next)}>
      {theme === 'light' ? uk.theme.toDark : uk.theme.toLight}
    </button>
  )
}
