import { useState } from "react";

import { Link, Navigate } from "react-router-dom";

import { useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "../../components/ui/Button";

import { FormField } from "../../components/ui/FormField";

import { PasswordField } from "../../components/ui/PasswordField";

import { ApiError } from "../../services/api-client";

import { useAuthStore } from "../../store/auth.store";

import { registerAccount } from "../../features/auth/auth.api";

import { registerFormSchema, type RegisterFormInput } from "../../features/auth/auth.schema";

export function RegisterPage() {
  const [accepted, setAccepted] = useState(false);

  const status = useAuthStore((state) => state.status);

  const busy = useAuthStore((state) => state.busy);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormInput>({
    resolver: zodResolver(registerFormSchema),

    defaultValues: {
      displayName: "",
      email: "",
      password: "",
    },
  });

  async function onSubmit(input: RegisterFormInput): Promise<void> {
    try {
      await registerAccount(input);

      reset();

      setAccepted(true);
    } catch (error) {
      resetField("password");

      setError("root", {
        message: error instanceof ApiError ? error.message : "Unable to process registration.",
      });
    }
  }

  if (status === "authenticated") {
    return <Navigate to="/account" replace />;
  }

  if (accepted) {
    return (
      <div className="auth-heading">
        <h1>Registration request accepted</h1>

        <p className="muted">Continue to sign in with your credentials.</p>

        <Link to="/login" className="button button--primary auth-submit">
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="auth-heading">
        <h1>Create your account</h1>

        <p className="muted">Get started with AlgoHire.</p>
      </div>

      <form className="auth-form" noValidate onSubmit={handleSubmit(onSubmit)}>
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

        {errors.root?.message && (
          <p className="field-error" role="alert">
            {errors.root.message}
          </p>
        )}

        <Button
          type="submit"
          className="auth-submit"
          disabled={isSubmitting || busy || status === "checking"}
        >
          {isSubmitting ? "Submitting..." : "Create account"}
        </Button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </>
  );
}
