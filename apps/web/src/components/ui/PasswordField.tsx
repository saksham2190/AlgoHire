import { useState } from "react";

import type { UseFormRegisterReturn } from "react-hook-form";

import { FormField } from "./FormField";

interface PasswordFieldProps {
  id: string;
  registration: UseFormRegisterReturn;
  error: string | undefined;
  autoComplete: "current-password" | "new-password";
  hint?: string;
}

export function PasswordField({ id, registration, error, autoComplete, hint }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  const describedBy = [hint ? `${id}-hint` : undefined, error ? `${id}-error` : undefined]
    .filter(Boolean)
    .join(" ");

  return (
    <FormField id={id} label="Password" error={error} {...(hint ? { hint } : {})}>
      <div className="password-wrapper">
        <input
          {...registration}
          id={id}
          type={visible ? "text" : "password"}
          className="form-input password-input"
          autoComplete={autoComplete}
          placeholder="Enter your password"
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
        />

        <button
          type="button"
          className="password-toggle"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => {
            setVisible((previous) => !previous);
          }}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </FormField>
  );
}
