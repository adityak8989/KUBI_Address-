"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { StaffRole, StaffUser } from "@/lib/types";

interface StaffLoginGateProps {
  requiredRole: StaffRole;
  title: string;
  children: (ctx: { accessToken: string; staff: StaffUser }) => ReactNode;
}

export function StaffLoginGate({
  requiredRole,
  title,
  children,
}: StaffLoginGateProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadStaffProfile(token: string) {
    const res = await fetch("/api/staff/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "No staff profile linked to this login.");
    }
    return data.staff as StaffUser;
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createBrowserSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.access_token && active) {
          const profile = await loadStaffProfile(session.access_token);
          if (active) {
            setAccessToken(session.access_token);
            setStaff(profile);
          }
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to check login.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError || !data.session?.access_token) {
        throw new Error(signInError?.message || "Invalid email or password.");
      }
      const profile = await loadStaffProfile(data.session.access_token);
      setAccessToken(data.session.access_token);
      setStaff(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    setAccessToken(null);
    setStaff(null);
  }

  if (loading && !staff) {
    return <div className="card">Checking staff session...</div>;
  }

  if (!accessToken || !staff) {
    return (
      <div className="card" style={{ maxWidth: 460 }}>
        <h2>{title} — Staff Login</h2>
        <p className="muted">
          Sign in with your Supabase staff account (role:{" "}
          <strong>{requiredRole}</strong>).
        </p>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleLogin}>
          <div className="field">
            <label htmlFor="staff-email">Email</label>
            <input
              id="staff-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@example.org"
            />
          </div>
          <div className="field">
            <label htmlFor="staff-password">Password</label>
            <input
              id="staff-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    );
  }

  if (staff.role !== requiredRole && staff.role !== "admin") {
    return (
      <div className="card">
        <div className="alert alert-error">
          Access denied: signed in as <strong>{staff.email}</strong> (role:{" "}
          <strong>{staff.role}</strong>), which cannot access the{" "}
          <strong>{requiredRole}</strong> portal.
        </div>
        <button className="btn btn-secondary" onClick={handleLogout}>
          Sign Out
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="card row-between no-print">
        <div>
          <strong>{staff.organization_name}</strong>{" "}
          <span className="muted">
            ({staff.email} • role: {staff.role})
          </span>
        </div>
        <button className="btn btn-secondary" onClick={handleLogout}>
          Sign Out
        </button>
      </div>
      {children({ accessToken, staff })}
    </div>
  );
}
