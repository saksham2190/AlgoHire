import { useState } from "react";

import { Link } from "react-router-dom";

import { useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "../../components/ui/Button";

import { FormField } from "../../components/ui/FormField";

import { PasswordField } from "../../components/ui/PasswordField";

import { loginFormSchema, type LoginFormInput } from "../../features/auth/auth.schema";

export function LoginPage() {
  const [validated, setValidated] = useState(false);

  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm<LoginFormInput>({
    resolver: zodResolver(loginFormSchema),

    defaultValues: {
      email: "",
      password: "",
    },
  });

  function onSubmit(): void {
    resetField("password");

    setValidated(true);
  }

  return (
    <>
      <div className="auth-heading">
        <h1>Welcome back</h1>

        <p className="muted">Sign in to your AlgoHire workspace.</p>
      </div>

      <p className="auth-preview-note">
        Development preview. Use test credentials only. Authentication will be connected in the next
        milestone.
      </p>

      <form
        className="auth-form"
        noValidate
        onChange={() => setValidated(false)}
        onSubmit={handleSubmit(onSubmit)}
      >
        <FormField id="login-email" label="Email address" error={errors.email?.message}>
          <input
            {...register("email")}
            id="login-email"
            type="email"
            className="form-input"
            placeholder="you@example.com"
            autoComplete="username"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "login-email-error" : undefined}
          />
        </FormField>

        <PasswordField
          id="login-password"
          registration={register("password")}
          autoComplete="current-password"
          error={errors.password?.message}
        />

        {validated && (
          <p className="auth-notice" role="status">
            Form validation passed. No login request was sent.
          </p>
        )}

        <Button type="submit" className="auth-submit">
          Validate sign-in
        </Button>
      </form>

      <p className="auth-switch">
        New to AlgoHire? <Link to="/register">Create account</Link>
      </p>
    </>
  );
}
