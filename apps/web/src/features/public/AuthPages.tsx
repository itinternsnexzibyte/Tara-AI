import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button, Card, Input } from "@tara/ui";
import { BrandMark } from "../../components/BrandMark.js";
import { DemoLogins } from "../../components/DemoLogins.js";
import { useAuth } from "../../context/AuthContext.js";
import { getRoleDashboardPath } from "../../lib/roleRoutes.js";

export function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({ name, email, phone, password });
      navigate((location.state as { from?: string } | null)?.from ?? "/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-ivory px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center flex flex-col items-center">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display text-[28px] font-semibold text-ink">
            <BrandMark />
          </Link>
          <h1 className="mt-6 font-display text-[32px] font-medium leading-9 text-ink">Create your account</h1>
          <p className="mt-2 text-[14px] leading-6 text-muted">
            Keep your enquiries and site visits in one place. Staff accounts are created by an administrator.
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-control border border-danger-line bg-danger-soft px-3.5 py-2.5 text-[14px] text-danger">
                {error}
              </div>
            )}
            <Input
              label="Full name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ravi Kumar"
            />
            <Input
              label="Email address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <Input
              label="Mobile number"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98480 12345"
            />
            <Input
              label="Password (min 8 characters)"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
            <Button type="submit" size="lg" loading={loading} className="w-full">
              Create account
            </Button>
          </form>

          <p className="mt-5 text-center text-[14px] text-muted">
            Already have an account?{" "}
            <Link to="/login" state={location.state} className="font-bold text-burgundy hover:underline">
              Log in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}

export function MainLoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const signedIn = await login(email, password);
      navigate((location.state as { from?: string } | null)?.from ?? getRoleDashboardPath(signedIn.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-ivory px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center flex flex-col items-center">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display text-[28px] font-semibold text-ink">
            <BrandMark />
          </Link>
          <h1 className="mt-6 font-display text-[32px] font-medium leading-9 text-ink">Log in</h1>
          <p className="mt-2 text-[14px] leading-6 text-muted">
            For customers and staff. You can browse every property without an account.
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-control border border-danger-line bg-danger-soft px-3.5 py-2.5 text-[14px] text-danger">
                {error}
              </div>
            )}
            <Input
              label="Email address"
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
              Log in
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

          <p className="mt-5 text-center text-[14px] text-muted">
            New to Tara AI?{" "}
            <Link to="/signup" state={location.state} className="font-bold text-burgundy hover:underline">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
