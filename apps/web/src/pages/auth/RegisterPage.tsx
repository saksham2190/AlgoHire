import { useState } from "react";

import { Link } from "react-router-dom";

import { useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "../../components/ui/Button";

import { FormField } from "../../components/ui/FormField";

import { PasswordField } from "../../components/ui/PasswordField";

import { registerFormSchema, type RegisterFormInput } from "../../features/auth/auth.schema";

export function RegisterPage() {
  const [validated, setValidated] = useState(false);

  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm<RegisterFormInput>({
    resolver: zodResolver(registerFormSchema),

    defaultValues: {
      displayName: "",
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
        <h1>Create your account</h1>

        <p className="muted">Get started with AlgoHire.</p>
      </div>

      <p className="auth-preview-note">
        Development preview. Use test credentials only. Account creation is not connected yet.
      </p>

      <form
        className="auth-form"
        noValidate
        onChange={() => setValidated(false)}
        onSubmit={handleSubmit(onSubmit)}
      >
        <FormField id="register-name" label="Full name" error={errors.displayName?.message}>
          <input
            {...register("displayName")}
            id="register-name"
            type="text"
            className="form-input"
            placeholder="Your full name"
            autoComplete="name"
            aria-invalid={Boolean(errors.displayName)}
            aria-describedby={errors.displayName ? "register-name-error" : undefined}
          />
        </FormField>

        <FormField id="register-email" label="Email address" error={errors.email?.message}>
          <input
            {...register("email")}
            id="register-email"
            type="email"
            className="form-input"
            placeholder="you@example.com"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "register-email-error" : undefined}
          />
        </FormField>

        <PasswordField
          id="register-password"
          registration={register("password")}
          autoComplete="new-password"
          hint="Use at least 15 characters."
          error={errors.password?.message}
        />

        {validated && (
          <p className="auth-notice" role="status">
            Form validation passed. No account was created.
          </p>
        )}

        <Button type="submit" className="auth-submit">
          Validate registration
        </Button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </>
  );
}
