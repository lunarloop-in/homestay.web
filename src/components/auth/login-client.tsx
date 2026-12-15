"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { TenantBranding } from "@/lib/tenant";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BrandMark } from "@/components/shared/brand-mark";
import { BrandWrapper } from "@/components/shared/brand-wrapper";

export function LoginClient({
  branding,
  isResetMode,
  nextPath = "/dashboard",
}: {
  branding: TenantBranding | null;
  isResetMode: boolean;
  nextPath?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const isWhiteLabel = Boolean(branding?.isWhiteLabel);
  const displayName = branding?.name || "StaySync Property Console";

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) throw authError;
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleOwnerSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Account creation failed");

      const supabase = createClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInErr) throw signInErr;
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send reset email");
      setMessage(
        "Password reset link sent! Check your email inbox to continue."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset request failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updErr) throw updErr;
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password update failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <BrandWrapper
      primaryColor={branding?.primary_color}
      className="min-h-screen flex flex-col justify-center bg-background px-4 py-10"
    >
      <div className="mx-auto w-full max-w-md space-y-6 animate-fade-up">
        <div className="text-center space-y-2">
          <Link href="/" className="mx-auto inline-flex">
            <BrandMark
              name={branding?.name || "StaySync"}
              logoUrl={branding?.logo_url}
              size="lg"
            />
          </Link>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">
            {displayName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isWhiteLabel
              ? "Property Owner & Caretaker Console"
              : "Sign in as a Property Owner, Caretaker, or Platform Super-Admin"}
          </p>
        </div>

        <Card>
          <CardHeader className="pb-2">
            {isResetMode ? (
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <div className="text-sm font-semibold">Set New Password</div>
                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                    {error}
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="new-password">New Password (min 6 chars)</Label>
                  <Input
                    id="new-password"
                    type="password"
                    minLength={6}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={loading}
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Update Password & Continue
                </Button>
              </form>
            ) : (
              <Tabs
                value={tab}
                onValueChange={(v) => {
                  setError(null);
                  setMessage(null);
                  setTab(v as "signin" | "signup" | "forgot");
                }}
              >
                <TabsList
                  className={`grid w-full ${
                    isWhiteLabel ? "grid-cols-2" : "grid-cols-3"
                  }`}
                >
                  <TabsTrigger value="signin">Staff Sign In</TabsTrigger>
                  {!isWhiteLabel && (
                    <TabsTrigger value="signup">New Owner</TabsTrigger>
                  )}
                  <TabsTrigger value="forgot">Reset Password</TabsTrigger>
                </TabsList>

                {error && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                    {error}
                  </div>
                )}
                {message && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    {message}
                  </div>
                )}

                <TabsContent value="signin">
                  <form onSubmit={handleSignIn} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="login-email">Email Address</Label>
                      <Input
                        id="login-email"
                        type="email"
                        required
                        placeholder="staff@property.in"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="login-password">Password</Label>
                      <Input
                        id="login-password"
                        type="password"
                        required
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                    <Button
                      type="submit"
                      size="lg"
                      className="w-full"
                      disabled={loading}
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      Sign In to Dashboard
                    </Button>
                  </form>
                </TabsContent>

                {!isWhiteLabel && (
                  <TabsContent value="signup">
                    <form
                      onSubmit={handleOwnerSignUp}
                      className="space-y-4 pt-2"
                    >
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-name">Your Full Name</Label>
                        <Input
                          id="signup-name"
                          required
                          placeholder="e.g., Vikramaditya Thakur"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-email">Owner Email</Label>
                        <Input
                          id="signup-email"
                          type="email"
                          required
                          placeholder="vikram@deodarhaven.in"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-password">
                          Password (min 6 chars)
                        </Label>
                        <Input
                          id="signup-password"
                          type="password"
                          minLength={6}
                          required
                          placeholder="Create a strong password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                      </div>
                      <Button
                        type="submit"
                        size="lg"
                        variant="accent"
                        className="w-full"
                        disabled={loading}
                      >
                        {loading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Building2 className="h-4 w-4" />
                        )}
                        Create Owner Account
                      </Button>
                    </form>
                  </TabsContent>
                )}

                <TabsContent value="forgot">
                  <form
                    onSubmit={handleForgotPassword}
                    className="space-y-4 pt-2"
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="reset-email">Account Email</Label>
                      <Input
                        id="reset-email"
                        type="email"
                        required
                        placeholder="staff@property.in"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <Button
                      type="submit"
                      size="lg"
                      className="w-full"
                      disabled={loading}
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Mail className="h-4 w-4" />
                      )}
                      Send Password Reset Link
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            )}
          </CardHeader>
          <CardContent className="pt-2 space-y-2">
            <div className="flex items-center gap-2 rounded-xl bg-secondary/50 px-3 py-2.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
              <span>
                Strict multi-tenant RLS isolation: Caretakers only see their
                assigned property&apos;s operations.
              </span>
            </div>
            {branding?.support_email && (
              <div className="text-center text-xs text-muted-foreground pt-1">
                Need help?{" "}
                <a
                  href={`mailto:${branding.support_email}`}
                  className="underline hover:text-foreground"
                >
                  {branding.support_email}
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </BrandWrapper>
  );
}
