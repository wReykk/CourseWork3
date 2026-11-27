import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { ServicesContext, type Services } from '@renderer/store/services'
import { LoginPage } from './auth/LoginPage'
import { RegisterPage } from './auth/RegisterPage'
import { Toasts } from './common/Toasts'
import { Shell } from './layout/Shell'
import { createPages } from './pages'
import { uk } from './strings'

export function App({ services }: { services: Services }) {
  const mode = useStore(services.store, (s) => s.mode)
  const theme = useStore(services.store, (s) => s.theme)

  useEffect(() => {
    void services.start()
  }, [services])

  useEffect(() => {
    document.documentElement.dataset['theme'] = theme
  }, [theme])

  return (
    <ServicesContext.Provider value={services}>
      <div className="app" data-theme={theme}>
        {mode === 'loading' && (
          <div className="splash">
            <p className="splash__name">{uk.appName}</p>
            <p className="hint">{uk.loading}</p>
          </div>
        )}
        {mode === 'auth' && <AuthScreen />}
        {(mode === 'online' || mode === 'offline') && <Shell pages={createPages()} />}
        <Toasts />
      </div>
    </ServicesContext.Provider>
  )
}

function AuthScreen() {
  const [registering, setRegistering] = useState(false)
  return registering ? (
    <RegisterPage onLogin={() => setRegistering(false)} />
  ) : (
    <LoginPage onRegister={() => setRegistering(true)} />
  )
}
