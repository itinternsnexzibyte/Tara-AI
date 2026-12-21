import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import type { Role } from "@tara/shared";
import { Button, Card, Input, Select } from "@tara/ui";
import { useAuth } from "../../context/AuthContext.js";

export function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("EXECUTIVE");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({ name, email, phone, password, role });
      navigate("/home", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7F4] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="font-display text-[28px] font-semibold text-[#0A302C]">
            Tara AI
          </Link>
          <p className="mt-1 text-[14px] text-[#52635F]">
            Create your account to enter the Tara Homes website & CRM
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
              label="Full name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ruchira Reddy"
            />
            <Input
              label="Email address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@tarahomes.in"
            />
            <Input
              label="Mobile number"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98480 12345"
            />
            <Select
              label="Account role"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
            >
              <option value="EXECUTIVE">Sales Executive / Buyer</option>
              <option value="MANAGER">Sales Manager</option>
              <option value="ADMIN">Admin</option>
            </Select>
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
              Create account & enter website
            </Button>
          </form>

          <p className="mt-5 text-center text-[14px] text-[#52635F]">
            Already have an account?{" "}
            <Link to="/login" className="font-bold text-[#0F4C45] hover:underline">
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
  const [email, setEmail] = useState("admin@tarahomes.in");
  const [password, setPassword] = useState("Admin@12345");
  const [destination, setDestination] = useState<"/home" | "/crm">("/home");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7F4] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="font-display text-[28px] font-semibold text-[#0A302C]">
            Tara AI
          </Link>
          <p className="mt-1 text-[14px] text-[#52635F]">
            Log in to enter the Tara Homes website or Tara CRM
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
            <Select
              label="Open after login"
              value={destination}
              onChange={(e) => setDestination(e.target.value as "/home" | "/crm")}
            >
              <option value="/home">Tara Homes Website (Projects & Tara AI)</option>
              <option value="/crm">Tara CRM Dashboard (Leads, WhatsApp, Voice AI)</option>
            </Select>
            <Button type="submit" size="lg" loading={loading} className="w-full">
              Log in
            </Button>
          </form>

          <div className="mt-6 border-t border-[#D5DDD9] pt-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#52635F]">
              <ShieldCheck className="h-4 w-4 text-[#0F4C45]" /> Quick demo logins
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

          <p className="mt-5 text-center text-[14px] text-[#52635F]">
            New to Tara AI?{" "}
            <Link to="/signup" className="font-bold text-[#0F4C45] hover:underline">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
