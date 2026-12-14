"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShieldCheck, Trash2, UserPlus, Users, X } from "lucide-react";
import type { DependentRow, FamilyConnectionRow } from "@/types/database";
import { useApp } from "@/components/providers/app-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

interface IncomingConnection extends FamilyConnectionRow {
  patient?: {
    id: string;
    full_name: string;
    email: string;
    timezone: string;
  } | null;
}

export function FamilyMembersClient({
  initialOutgoing,
  initialIncoming,
  initialDependents,
}: {
  initialOutgoing: FamilyConnectionRow[];
  initialIncoming: IncomingConnection[];
  initialDependents: DependentRow[];
}) {
  const router = useRouter();
  const { toast } = useApp();

  const [outgoing, setOutgoing] = useState<FamilyConnectionRow[]>(initialOutgoing);
  const [incoming, setIncoming] = useState<IncomingConnection[]>(initialIncoming);
  const [dependents, setDependents] = useState<DependentRow[]>(initialDependents);

  // Invite form state
  const [invitedEmail, setInvitedEmail] = useState("");
  const [memberName, setMemberName] = useState("");
  const [relationship, setRelationship] = useState("Spouse / Parent");
  const [memberRole, setMemberRole] = useState<"family_member" | "caregiver">("family_member");
  const [waitingMinutes, setWaitingMinutes] = useState(30);
  const [followUpMinutes, setFollowUpMinutes] = useState(15);
  const [receiveAlerts, setReceiveAlerts] = useState(true);
  const [shareNames, setShareNames] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  // Dependent (child/ward) form state
  const [depName, setDepName] = useState("");
  const [depDob, setDepDob] = useState("");
  const [depRel, setDepRel] = useState<"child" | "ward">("child");
  const [depConsent, setDepConsent] = useState(false);
  const [addingDep, setAddingDep] = useState(false);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviting(true);

    try {
      const res = await fetch("/api/family/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invited_email: invitedEmail,
          member_name: memberName,
          relationship,
          member_role: memberRole,
          consent_given: consentGiven,
          receive_alerts: receiveAlerts,
          share_medicine_names: shareNames,
          waiting_period_minutes: Number(waitingMinutes),
          follow_up_minutes: Number(followUpMinutes),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteError(data.error || "Could not send invite");
        return;
      }

      setOutgoing((prev) => [data.connection, ...prev]);
      setInvitedEmail("");
      setMemberName("");
      setConsentGiven(false);
      toast("Trusted family connection invited", "success");
      router.refresh();
    } finally {
      setInviting(false);
    }
  };

  const handleToggleAlert = async (conn: FamilyConnectionRow) => {
    const res = await fetch("/api/family/connections", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        connection_id: conn.id,
        receive_alerts: !conn.receive_alerts,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setOutgoing((prev) => prev.map((c) => (c.id === conn.id ? data.connection : c)));
      toast(
        data.connection.receive_alerts ? "Escalation alerts enabled" : "Escalation alerts paused",
        "info"
      );
    }
  };

  const handleDeleteConnection = async (id: string) => {
    const res = await fetch(`/api/family/connections?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setOutgoing((prev) => prev.filter((c) => c.id !== id));
      toast("Connection removed", "info");
      router.refresh();
    }
  };

  const handleRespondInvite = async (id: string, status: "accepted" | "revoked") => {
    const res = await fetch("/api/family/connections", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connection_id: id, status }),
    });
    if (res.ok) {
      const data = await res.json();
      setIncoming((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...data.connection } : c))
      );
      toast(status === "accepted" ? "Family invite accepted" : "Invite declined", "success");
      router.refresh();
    }
  };

  const handleAddDependent = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingDep(true);
    try {
      const res = await fetch("/api/family/dependents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: depName,
          date_of_birth: depDob,
          relationship: depRel,
          parental_consent: depConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not add dependent", "error");
        return;
      }
      setDependents((prev) => [data.dependent, ...prev]);
      setDepName("");
      setDepDob("");
      setDepConsent(false);
      toast("Guardian-managed profile created", "success");
    } finally {
      setAddingDep(false);
    }
  };

  const handleDeleteDependent = async (id: string) => {
    const res = await fetch(`/api/family/dependents?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setDependents((prev) => prev.filter((d) => d.id !== id));
      toast("Dependent profile removed", "info");
    }
  };

  return (
    <div className="space-y-6">
      {/* Incoming Invitations */}
      {incoming.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Incoming Family & Caregiver Requests</CardTitle>
            <CardDescription>
              Accept invitations from family members who want you to check in when a dose is
              unconfirmed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {incoming.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div>
                  <p className="font-semibold">
                    {inv.patient?.full_name || inv.patient?.email || "Family Member"}
                  </p>
                  <p className="text-xs text-slate-500">
                    Role: {inv.member_role.replace("_", " ")} • Relationship: {inv.relationship} •
                    Waiting period: {inv.waiting_period_minutes} min
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      inv.status === "accepted"
                        ? "green"
                        : inv.status === "revoked"
                          ? "red"
                          : "amber"
                    }
                  >
                    {inv.status}
                  </Badge>
                  {inv.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => handleRespondInvite(inv.id, "accepted")}
                      >
                        <Check className="h-3.5 w-3.5" /> Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRespondInvite(inv.id, "revoked")}
                      >
                        <X className="h-3.5 w-3.5" /> Decline
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Invite Trusted Family Member / Caregiver */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-blue-600" />
              Connect Trusted Family Member or Caregiver
            </CardTitle>
            <CardDescription>
              Configure waiting periods and privacy consent before sharing unconfirmed-dose alerts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="space-y-4">
              {inviteError && <Alert variant="error">{inviteError}</Alert>}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="member_name">Member Name *</Label>
                  <Input
                    id="member_name"
                    placeholder="Priya Sharma"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="invited_email">Email Address *</Label>
                  <Input
                    id="invited_email"
                    type="email"
                    placeholder="priya@example.com"
                    value={invitedEmail}
                    onChange={(e) => setInvitedEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="relationship">Relationship</Label>
                  <Input
                    id="relationship"
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="member_role">Role</Label>
                  <Select
                    id="member_role"
                    value={memberRole}
                    onChange={(e) =>
                      setMemberRole(e.target.value as "family_member" | "caregiver")
                    }
                  >
                    <option value="family_member">Family Member</option>
                    <option value="caregiver">Caregiver</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="follow_up_minutes">Follow-Up Delay (min)</Label>
                  <Input
                    id="follow_up_minutes"
                    type="number"
                    min={5}
                    max={60}
                    value={followUpMinutes}
                    onChange={(e) => setFollowUpMinutes(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label htmlFor="waiting_period">Family Alert Wait Period (min)</Label>
                  <Input
                    id="waiting_period"
                    type="number"
                    min={15}
                    max={240}
                    value={waitingMinutes}
                    onChange={(e) => setWaitingMinutes(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={receiveAlerts}
                    onChange={(e) => setReceiveAlerts(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span>Send escalation alerts to this person when a dose stays unconfirmed</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareNames}
                    onChange={(e) => setShareNames(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span>
                    Optional: Share medicine names (unchecked by default for minimal medical detail
                    exposure)
                  </span>
                </label>
                <label className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded"
                  />
                  <span>
                    <ShieldCheck className="mr-1 inline h-4 w-4 text-blue-600" />I give explicit
                    consent to notify this family member/caregiver when my scheduled doses remain
                    unconfirmed.
                  </span>
                </label>
              </div>

              <Button type="submit" loading={inviting}>
                Send Family Invite
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Connected Members List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-blue-600" />
              My Connected Supporters
            </CardTitle>
            <CardDescription>
              Toggle alerts on/off or revoke access at any time.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {outgoing.length === 0 ? (
              <p className="text-sm text-slate-500">No family members or caregivers connected yet.</p>
            ) : (
              outgoing.map((conn) => (
                <div
                  key={conn.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-sm dark:border-slate-800"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{conn.member_name || conn.invited_email}</span>
                      <Badge
                        variant={
                          conn.status === "accepted"
                            ? "green"
                            : conn.status === "revoked"
                              ? "red"
                              : "amber"
                        }
                      >
                        {conn.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {conn.invited_email} • {conn.relationship} • Follow-up {conn.follow_up_minutes}
                      m → Family alert {conn.waiting_period_minutes}m
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant={conn.receive_alerts ? "secondary" : "outline"}
                      onClick={() => handleToggleAlert(conn)}
                    >
                      {conn.receive_alerts ? "Alerts On" : "Alerts Off"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Remove connection"
                      onClick={() => handleDeleteConnection(conn.id)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Guardian-Managed Child / Dependent Accounts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-600" />
            Guardian-Managed Child & Dependent Accounts
          </CardTitle>
          <CardDescription>
            Parents and legal guardians can manage medication schedules for children or wards with
            parental consent.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleAddDependent} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="dep_name">Child / Dependent Full Name</Label>
                <Input
                  id="dep_name"
                  value={depName}
                  onChange={(e) => setDepName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="dep_dob">Date of Birth</Label>
                <Input
                  id="dep_dob"
                  type="date"
                  value={depDob}
                  onChange={(e) => setDepDob(e.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <Label htmlFor="dep_rel">Relationship</Label>
              <Select
                id="dep_rel"
                value={depRel}
                onChange={(e) => setDepRel(e.target.value as "child" | "ward")}
              >
                <option value="child">Child (Parental Guardian)</option>
                <option value="ward">Dependent Ward (Legal Guardian)</option>
              </Select>
            </div>
            <label className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs font-medium dark:border-slate-800 dark:bg-slate-800/50 cursor-pointer">
              <input
                type="checkbox"
                checked={depConsent}
                onChange={(e) => setDepConsent(e.target.checked)}
                required
                className="mt-0.5 h-4 w-4 rounded"
              />
              <span>
                I confirm I am the parent or authorized legal guardian and consent to managing this
                dependent&apos;s medication reminders.
              </span>
            </label>
            <Button type="submit" loading={addingDep}>
              Add Dependent Profile
            </Button>
          </form>

          <div className="space-y-2.5">
            {dependents.length === 0 ? (
              <p className="text-sm text-slate-500">No dependent profiles added yet.</p>
            ) : (
              dependents.map((dep) => (
                <div
                  key={dep.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold">{dep.full_name}</p>
                    <p className="text-xs text-slate-500 capitalize">
                      {dep.relationship} • DOB: {dep.date_of_birth}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDeleteDependent(dep.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
