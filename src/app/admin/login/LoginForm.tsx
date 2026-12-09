'use client'

import { useActionState } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { signIn, type SignInState } from '../actions'
import { errorClass, fieldClass, labelClass } from '../ui'

const START: SignInState = { error: null, username: '', attempt: 0 }

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, START)
  return (
    // After a failed try the form starts again with the username kept and the password empty.
    <form key={state.attempt} action={action} className="mt-7 space-y-5">
      {state.error && (
        <p role="alert" className={errorClass}>
          {state.error}
        </p>
      )}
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
  )
}
