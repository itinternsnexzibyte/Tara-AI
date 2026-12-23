import React, { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, Check, Headset, ShieldCheck, Users } from "lucide-react";
import { PORTAL_LABELS, STAFF_PORTALS, type StaffPortal } from "@tara/shared";
import { Button, Card, Input, TaraLogo } from "@tara/ui";
import { DemoLogins } from "../../components/DemoLogins.js";
import { useAuth } from "../../context/AuthContext.js";
import { ApiClientError } from "../../lib/api.js";
import { getRoleDashboardPath } from "../../lib/roleRoutes.js";

/** What each group usually looks after. What a person may really open follows from Team & Roles. */
const PORTALS: Record<StaffPortal, { icon: React.ComponentType<{ className?: string }>; summary: string; duties: string[] }> = {
  admin: {
    icon: ShieldCheck,
    summary: "Runs the whole business and the system.",
    duties: ["Business-wide dashboard and reports", "Staff accounts and what each role may do", "Properties, projects and website content", "Settings, connections and customer data"],
  },
  manager: {
    icon: Users,
    summary: "Leads the sales or marketing team.",
    duties: ["Team dashboard and pipeline", "Assigning leads and approving holds", "Listings, owner submissions and articles", "Campaigns, templates and team reports"],
  },
  executive: {
    icon: Headset,
    summary: "Looks after their own buyers.",
    duties: ["Today's calls, tasks and overdue work", "Your own leads and conversations", "Follow-ups and site visits", "Recording sales"],
  },
};

function Shell({ wide, children }: { wide?: boolean; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ivory px-4 py-12">
      <div className={`w-full ${wide ? "max-w-5xl" : "max-w-md"} space-y-6`}>
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display text-[26px] font-semibold text-ink">
            <TaraLogo size={38} />
            <span>Tara CRM</span>
          </Link>
        </div>
        {children}
        <p className="text-center text-[13px] text-muted">
          <Link to="/" className="inline-block py-1 font-medium text-burgundy hover:underline">
            ← Back to the website
          </Link>
        </p>
      </div>
    </main>
  );
}

function Duties({ portal }: { portal: StaffPortal }) {
  return (
    <ul className="space-y-2 text-[14px] text-ink">
      {PORTALS[portal].duties.map((duty) => (
        <li key={duty} className="flex gap-2">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-burgundy" aria-hidden="true" />
          {duty}
        </li>
      ))}
    </ul>
  );
}

/** Where "Staff sign in" leads: one door for each group of staff. */
export function StaffLoginChoicePage() {
  const { user } = useAuth();
  if (user) return <Navigate to={getRoleDashboardPath(user.role)} replace />;
  return (
    <Shell wide>
      <div className="text-center">
        <h1 className="font-display text-[34px] font-medium leading-10 text-ink">Staff sign in</h1>
        <p className="mt-2 text-[15px] text-muted">Choose the login for your role.</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-3">
        {STAFF_PORTALS.map((portal) => {
          const Icon = PORTALS[portal].icon;
          return (
            <li key={portal}>
              <Card className="flex h-full flex-col">
                <Icon className="h-6 w-6 text-burgundy" aria-hidden="true" />
                <h2 className="mt-3 font-display text-[24px] font-semibold text-ink">{PORTAL_LABELS[portal]}</h2>
                <p className="mb-4 mt-1 text-[14px] text-muted">{PORTALS[portal].summary}</p>
                <div className="mb-6">
                  <Duties portal={portal} />
                </div>
                <Link
                  to={`/crm/login/${portal}`}
                  className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-burgundy px-4 text-[15px] font-semibold text-white hover:bg-night focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                >
                  {PORTAL_LABELS[portal]} login <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Card>
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}

export function StaffLoginPage() {
  const asked = useParams().portal;
  const portal = STAFF_PORTALS.find((p) => p === asked);
  const { user } = useAuth();
  if (user) return <Navigate to={getRoleDashboardPath(user.role)} replace />;
  if (!portal) return <Navigate to="/crm/login" replace />;
  // A new key empties the form when someone moves to another login
  return <PortalForm key={portal} portal={portal} />;
}

function PortalForm({ portal }: { portal: StaffPortal }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<{ text: string; portal?: StaffPortal } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const signedIn = await login(email, password, portal);
      navigate(getRoleDashboardPath(signedIn.role), { replace: true });
    } catch (err) {
      const own = err instanceof ApiClientError && err.code === "WRONG_PORTAL" ? STAFF_PORTALS.find((p) => p === err.fields?.portal) : undefined;
      setError({ text: err instanceof Error ? err.message : "Sign in failed.", portal: own });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Shell>
      <div className="text-center">
        <h1 className="font-display text-[34px] font-medium leading-10 text-ink">{PORTAL_LABELS[portal]} login</h1>
        <p className="mt-2 text-[15px] text-muted">{PORTALS[portal].summary}</p>
      </div>
      <Card>
        <form method="post" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="rounded-control border border-danger-line bg-danger-soft px-3.5 py-2.5 text-[14px] text-danger">
              {error.text}{" "}
              {error.portal && (
                <Link to={`/crm/login/${error.portal}`} className="font-semibold underline">
                  Go to the {PORTAL_LABELS[error.portal]} login
                </Link>
              )}
            </div>
          )}
          <Input label="Work email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" size="lg" loading={loading} className="w-full">
            Sign in to CRM
          </Button>
        </form>
        <p className="mt-4 text-center text-[14px]">
          <Link to="/forgot-password" className="inline-block py-1 font-medium text-burgundy hover:underline">
            Forgot your password?
          </Link>
        </p>
        <DemoLogins
          portal={portal}
          onPick={(nextEmail, nextPassword) => {
            setEmail(nextEmail);
            setPassword(nextPassword);
          }}
        />
        <div className="mt-5 border-t border-line pt-4">
          <h2 className="mb-3 text-[14px] font-semibold text-ink">In this area</h2>
          <Duties portal={portal} />
        </div>
      </Card>
      <p className="text-center text-[14px]">
        <Link to="/crm/login" className="inline-block py-1 font-medium text-burgundy hover:underline">
          Use a different login
        </Link>
      </p>
    </Shell>
  );
}
