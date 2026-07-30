"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import AuthCard from "@/components/AuthCard";

const schema = z
  .object({
    password: z.string().min(6, "Minimum 6 characters"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Passwords don't match", path: ["confirm"] });
type FormData = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  useEffect(() => {
    const supabase = createClient();
    // The browser client exchanges the recovery code in the URL for a session automatically.
    // Wait for the session to exist before showing the form.
    const check = async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) setReady(true);
      else {
        // Give detectSessionInUrl a moment on first load
        setTimeout(async () => {
          const { data: retry } = await supabase.auth.getSession();
          if (retry.session) setReady(true);
          else setError("This reset link is invalid or has expired. Request a new one from the sign-in page.");
        }, 1500);
      }
    };
    check();
  }, []);

  const onSubmit = async ({ password }: FormData) => {
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(error.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <AuthCard title="Set a new password" subtitle="Choose a new password for your account">
      {!ready && !error && <p className="text-center text-sm text-slate-500">Verifying reset link…</p>}
      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950/50">{error}</p>}
      {ready && (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="label">New password</label>
            <input className="input" type="password" {...register("password")} />
            {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
          </div>
          <div>
            <label className="label">Confirm new password</label>
            <input className="input" type="password" {...register("confirm")} />
            {errors.confirm && <p className="mt-1 text-xs text-red-500">{errors.confirm.message}</p>}
          </div>
          <button className="btn-primary w-full" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Set new password"}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
