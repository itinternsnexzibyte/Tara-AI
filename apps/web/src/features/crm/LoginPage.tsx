import React, { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Button, Card, Input, TaraLogo } from "@tara/ui";
import { DemoLogins } from "../../components/DemoLogins.js";
import { useAuth } from "../../context/AuthContext.js";
import { getRoleDashboardPath } from "../../lib/roleRoutes.js";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to={getRoleDashboardPath(user.role)} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const signedIn = await login(email, password);
      navigate(getRoleDashboardPath(signedIn.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-ivory px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center flex flex-col items-center">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display text-[26px] font-semibold text-ink">
            <TaraLogo size={38} />
            <span>Tara CRM</span>
          </Link>
          <h1 className="mt-1.5 text-[14px] text-muted">
            Sign in with your Tara AI staff account
          </h1>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-control border border-danger-line bg-danger-soft px-3.5 py-2.5 text-[14px] text-danger">
                {error}
              </div>
            )}
            <Input
              label="Work email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" size="lg" loading={loading} className="w-full">
              Sign in to CRM
            </Button>
          </form>

          <p className="mt-4 text-center text-[14px]">
            <Link to="/forgot-password" className="font-medium text-burgundy hover:underline">
              Forgot your password?
            </Link>
          </p>
          <DemoLogins
            onPick={(nextEmail, nextPassword) => {
              setEmail(nextEmail);
              setPassword(nextPassword);
            }}
          />
        </Card>

        <p className="text-center text-[13px] text-muted">
          <Link to="/" className="text-burgundy font-medium hover:underline">
            ← Back to the website
          </Link>
        </p>
      </div>
    </div>
  );
}
