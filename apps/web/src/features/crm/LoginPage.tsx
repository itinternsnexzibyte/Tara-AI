import React, { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { Button, Card, Input, TaraLogo } from "@tara/ui";
import { useAuth } from "../../context/AuthContext.js";
import { getRoleDashboardPath } from "../../lib/roleRoutes.js";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin.tara@gmail.com");
  const [password, setPassword] = useState("Admin@1234");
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
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center flex flex-col items-center">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display text-[26px] font-semibold text-[#101014]">
            <TaraLogo size={38} />
            <span>Tara CRM</span>
          </Link>
          <p className="mt-1.5 text-[14px] text-[#3D3D47]">
            Sign in with your Tara AI staff account
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-[8px] border border-[#F5C2C2] bg-[#FDECEC] px-3.5 py-2.5 text-[14px] text-[#C93B3B]">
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

          <div className="mt-6 border-t border-[#D0D1DB] pt-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#3D3D47]">
              <ShieldCheck className="h-4 w-4 text-[#4169E1]" /> Sample accounts (1-click fill)
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEmail("admin.tara@gmail.com");
                  setPassword("Admin@1234");
                }}
              >
                Admin
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEmail("manager.tara@gmail.com");
                  setPassword("Manager@1234");
                }}
              >
                Manager
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEmail("executive.tara@gmail.com");
                  setPassword("Executive@1234");
                }}
              >
                Executive
              </Button>
            </div>
          </div>
        </Card>

        <p className="text-center text-[13px] text-[#3D3D47]">
          <Link to="/" className="text-[#4169E1] font-medium hover:underline">
            ← Return to Tara AI landing page
          </Link>
        </p>
      </div>
    </div>
  );
}
