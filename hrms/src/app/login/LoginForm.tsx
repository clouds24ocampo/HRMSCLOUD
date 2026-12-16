"use client";

import { useActionState, useState } from "react";
import { login } from "./actions";
import { Alert, Field, SubmitButton } from "@/components/Fields";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  const [email, setEmail] = useState(""); // React clears uncontrolled fields after a failed submit
  return (
    <form
      action={action}
      className="space-y-4"
    >
      <Field
        label="Email, username, or Employee ID"
        id="email"
        type="text"
        autoCapitalize="none"
        spellCheck={false}
        autoComplete="username"
        placeholder="name@company.com, username or employee ID"
        required
        autoFocus
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Field label="Password" id="password" type="password" autoComplete="current-password" required />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <SubmitButton pending={pending}>Sign in</SubmitButton>
    </form>
  );
}
