import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import type { Role } from "@tara/shared";
import { Button, Card, Input, Select, TaraLogo } from "@tara/ui";
import { useAuth } from "../../context/AuthContext.js";
import { getRoleDashboardPath } from "../../lib/roleRoutes.js";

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
        <div className="text-center flex flex-col items-center">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display text-[28px] font-semibold text-[#101014]">
            <TaraLogo size={40} />
            <span>Hyderabad Properties</span>
          </Link>
          <p className="mt-1.5 text-[14px] text-[#3D3D47]">
            Create your account to enter Hyderabad Properties &amp; TARA AI CRM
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
  const [email, setEmail] = useState("admin.tara@gmail.com");
  const [password, setPassword] = useState("Admin@1234");
  const [destination, setDestination] = useState<"dashboard" | "/home">("dashboard");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const signedIn = await login(email, password);
      navigate(destination === "/home" ? "/home" : getRoleDashboardPath(signedIn.role), {
        replace: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center flex flex-col items-center">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display text-[28px] font-semibold text-[#101014]">
            <TaraLogo size={40} />
            <span>Hyderabad Properties</span>
          </Link>
          <p className="mt-1.5 text-[14px] text-[#3D3D47]">
            Log in or create an account to access Hyderabad Properties &amp; Staff CRM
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
              onChange={(e) => setDestination(e.target.value as "dashboard" | "/home")}
            >
              <option value="dashboard">My Role Dashboard (/admin, /manager, /my-day)</option>
              <option value="/home">Hyderabad Properties Website</option>
            </Select>
            <Button type="submit" size="lg" loading={loading} className="w-full">
              Log in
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

          <p className="mt-5 text-center text-[14px] text-[#3D3D47]">
            New to Tara AI?{" "}
            <Link to="/signup" className="font-bold text-[#4169E1] hover:underline">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
