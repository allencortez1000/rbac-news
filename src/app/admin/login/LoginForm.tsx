'use client'

import { useActionState, useState } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { signIn, type SignInState } from '../actions'
import { NoticeDialog, NoticeWithoutScript, type Notice } from '../NoticeDialog'
import { fieldClass, labelClass } from '../ui'

const START: SignInState = { error: null, username: '', attempt: 0 }

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, START)
  // The try whose window was closed.
  const [closed, setClosed] = useState(0)
  // Refused: a window in the middle of the page says why; closed, the box to fill in again has the keyboard.
  const refused: Notice | null = state.error ? { tone: 'problem', title: 'Not signed in', text: state.error, field: state.username ? 'password' : 'username' } : null
  return (
    <>
      {refused && <NoticeWithoutScript notice={refused} />}
      {/* After a failed try the form starts again with the username kept and the password empty. */}
      <form key={state.attempt} action={action} className="mt-7 space-y-5">
        <div>
          <label htmlFor="username" className={labelClass}>
            Username
          </label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            defaultValue={state.username}
            autoFocus={!state.username}
            className={`${fieldClass} h-12`}
          />
        </div>
        <div>
          <label htmlFor="password" className={labelClass}>
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            autoFocus={Boolean(state.username)}
            className={`${fieldClass} h-12`}
          />
        </div>
        <ArrowButton type="submit" variant="dark" disabled={pending} className="w-full justify-between">
          {pending ? 'Signing in…' : 'Sign in'}
        </ArrowButton>
      </form>
      {refused && closed !== state.attempt && (
        <NoticeDialog
          key={state.attempt}
          notice={refused}
          onClosed={() => {
            setClosed(state.attempt)
            if (refused.field) document.getElementById(refused.field)?.focus()
          }}
        />
      )}
    </>
  )
}
