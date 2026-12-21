import React, { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { Button, Card, Input } from "@tara/ui";
import { useAuth } from "../../context/AuthContext.js";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@tarahomes.in");
  const [password, setPassword] = useState("Admin@12345");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to="/crm" replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate("/crm", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7F4] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="font-display text-[26px] font-semibold text-[#0A302C]">
            Tara CRM
          </Link>
          <p className="mt-1 text-[14px] text-[#52635F]">
            Sign in with your Tara Homes staff account
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-[8px] border border-[#F6C8C3] bg-[#FDECEA] px-3.5 py-2.5 text-[14px] text-[#B23A32]">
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

          <div className="mt-6 border-t border-[#D5DDD9] pt-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#52635F]">
              <ShieldCheck className="h-4 w-4 text-[#0F4C45]" /> Development seed accounts (RBAC)
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEmail("admin@tarahomes.in");
                  setPassword("Admin@12345");
                }}
              >
                Admin
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEmail("manager@tarahomes.in");
                  setPassword("Manager@12345");
                }}
              >
                Manager
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEmail("priya@tarahomes.in");
                  setPassword("Exec@12345");
                }}
              >
                Executive
              </Button>
            </div>
          </div>
        </Card>

        <p className="text-center text-[13px] text-[#52635F]">
          <Link to="/" className="text-[#0F4C45] font-medium hover:underline">
            ← Return to Tara Homes public website
          </Link>
        </p>
      </div>
    </div>
  );
}
