"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Camera,
  Download,
  PhoneCall,
  Shield,
  Stethoscope,
  Trash2,
  User,
} from "lucide-react";
import type { ProfileRow, SupportedLanguage, ThemePreference } from "@/types/database";
import { profileUpdateSchema } from "@/lib/validations/schemas";
import { useApp } from "@/components/providers/app-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { DPDP_PRIVACY_SUMMARY } from "@/lib/security/safety";

type ProfileFormValues = z.input<typeof profileUpdateSchema>;

const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Singapore",
  "Australia/Sydney",
];

export function ProfileManager({
  initialProfile,
  initialAvatarUrl,
}: {
  initialProfile: ProfileRow;
  initialAvatarUrl: string | null;
}) {
  const router = useRouter();
  const { setTheme, setLanguage, toast } = useApp();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      full_name: initialProfile.full_name,
      phone: initialProfile.phone ?? "",
      timezone: initialProfile.timezone || "Asia/Kolkata",
      language: initialProfile.language || "en",
      theme: initialProfile.theme || "system",
      doctor_name: initialProfile.doctor_name ?? "",
      doctor_phone: initialProfile.doctor_phone ?? "",
      emergency_contact_name: initialProfile.emergency_contact_name ?? "",
      emergency_contact_phone: initialProfile.emergency_contact_phone ?? "",
      data_retention_days: initialProfile.data_retention_days ?? 365,
    },
  });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucket", "avatars");

      const res = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || "Failed to upload photo");
      }

      setAvatarUrl(data.url);
      toast("Profile photo updated", "success");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const onSubmit = async (values: ProfileFormValues) => {
    setErrorMsg(null);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Failed to update profile");
      return;
    }

    setLanguage(values.language as SupportedLanguage);
    setTheme(values.theme as ThemePreference);
    toast("Profile and preferences saved", "success");
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/privacy/delete-account", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Account deletion failed");
      }
      toast("Your account and data have been permanently deleted.", "info");
      router.push("/");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete account");
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Profile Photo Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-blue-600" />
              Account Photo
            </CardTitle>
            <CardDescription>
              Role: <span className="font-medium capitalize">{initialProfile.role.replace("_", " ")}</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <div className="relative h-28 w-28 overflow-hidden rounded-full border-4 border-blue-100 bg-blue-50 dark:border-slate-700 dark:bg-slate-800">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={initialProfile.full_name || "Profile photo"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-blue-600 dark:text-sky-400">
                  {(initialProfile.full_name || initialProfile.email).slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300">
              <Camera className="h-4 w-4" />
              <span>{uploadingPhoto ? "Uploading…" : "Upload Profile Photo"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoUpload}
                disabled={uploadingPhoto}
                className="sr-only"
              />
            </label>
            <p className="text-center text-xs text-slate-500">
              Stored privately in your account storage (max 5 MB).
            </p>
          </CardContent>
        </Card>

        {/* Main Profile & Emergency Contacts Form */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Personal Details, Contacts & Preferences</CardTitle>
            <CardDescription>
              Keep your timezone accurate for on-time reminders and emergency contacts handy.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input id="full_name" {...register("full_name")} />
                  {errors.full_name && (
                    <p className="mt-1 text-xs text-rose-600">{errors.full_name.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input id="phone" placeholder="+91 98765 43210" {...register("phone")} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="timezone">Time Zone</Label>
                  <Select id="timezone" {...register("timezone")}>
                    {TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="language">Language</Label>
                  <Select id="language" {...register("language")}>
                    <option value="en">English</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                    <option value="ta">தமிழ் (Tamil)</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="theme">Theme</Label>
                  <Select id="theme" {...register("theme")}>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                    <option value="system">System</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-2">
                <div>
                  <Label htmlFor="doctor_name" className="flex items-center gap-1.5">
                    <Stethoscope className="h-4 w-4 text-blue-600" /> Doctor Name
                  </Label>
                  <Input id="doctor_name" placeholder="Dr. Meera Nair" {...register("doctor_name")} />
                </div>
                <div>
                  <Label htmlFor="doctor_phone">Doctor Phone</Label>
                  <Input id="doctor_phone" placeholder="+91 ..." {...register("doctor_phone")} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="emergency_contact_name" className="flex items-center gap-1.5">
                    <PhoneCall className="h-4 w-4 text-rose-600" /> Emergency Contact Name
                  </Label>
                  <Input
                    id="emergency_contact_name"
                    placeholder="Priya Sharma"
                    {...register("emergency_contact_name")}
                  />
                </div>
                <div>
                  <Label htmlFor="emergency_contact_phone">Emergency Contact Phone</Label>
                  <Input
                    id="emergency_contact_phone"
                    placeholder="+91 ..."
                    {...register("emergency_contact_phone")}
                  />
                </div>
              </div>

              <div className="max-w-xs">
                <Label htmlFor="data_retention_days">Data Retention Period (Days)</Label>
                <Input
                  id="data_retention_days"
                  type="number"
                  min={30}
                  max={3650}
                  {...register("data_retention_days")}
                />
              </div>

              <Button type="submit" loading={isSubmitting}>
                Save Profile Settings
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* DPDP Privacy, Export & Account Deletion */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-blue-600" />
            Privacy & Data Protection (India DPDP)
          </CardTitle>
          <CardDescription>{DPDP_PRIVACY_SUMMARY}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 text-sm">
            <p className="font-medium">
              Consent Timestamp:{" "}
              <span className="text-slate-600 dark:text-slate-300">
                {initialProfile.dpdp_consent_at
                  ? new Date(initialProfile.dpdp_consent_at).toLocaleString()
                  : "Recorded at signup"}
              </span>
            </p>
            <a
              href="/api/privacy/export"
              className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300"
            >
              <Download className="h-4 w-4" />
              Export All Personal Data (JSON)
            </a>
          </div>

          <div className="space-y-2">
            {!confirmDelete ? (
              <Button variant="outline" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-4 w-4 text-rose-600" />
                Request Account Deletion
              </Button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-900 dark:bg-rose-950/40">
                <span className="text-xs font-medium text-rose-800 dark:text-rose-200">
                  Permanently delete account & all records?
                </span>
                <Button variant="danger" size="sm" loading={deleting} onClick={handleDeleteAccount}>
                  Yes, Delete Forever
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
