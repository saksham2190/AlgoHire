import { Link, Navigate } from "react-router-dom";

import { useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "../../components/ui/Button";

import { FormField } from "../../components/ui/FormField";

import { PasswordField } from "../../components/ui/PasswordField";

import { useAuthStore } from "../../store/auth.store";

import { ApiError } from "../../services/api-client";

import { loginFormSchema, type LoginFormInput } from "../../features/auth/auth.schema";

export function LoginPage() {
  const login = useAuthStore((state) => state.login);

  const status = useAuthStore((state) => state.status);

  const busy = useAuthStore((state) => state.busy);

  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInput>({
    resolver: zodResolver(loginFormSchema),

    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(input: LoginFormInput): Promise<void> {
    try {
      await login(input);

      resetField("password");
    } catch (error) {
      resetField("password");

      setError("root", {
        message:
          error instanceof ApiError
            ? error.status === 401
              ? "Unable to sign in. Check your email and password."
              : error.message
            : "Unable to sign in. Please try again.",
      });
    }
  }

  if (status === "authenticated") {
    return <Navigate to="/account" replace />;
  }

  return (
    <>
      <div className="auth-heading">
        <h1>Welcome back</h1>

        <p className="muted">Sign in to your AlgoHire workspace.</p>
      </div>

      <form className="auth-form" noValidate onSubmit={handleSubmit(onSubmit)}>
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
          {isSubmitting
            ? "Signing in..."
            : status === "checking"
              ? "Checking session..."
              : "Sign in"}
        </Button>
      </form>

      <p className="auth-switch">
        New to AlgoHire? <Link to="/register">Create account</Link>
      </p>
    </>
  );
}
