"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Camera, CheckSquare, Pill, ScanText, Upload } from "lucide-react";
import { medicineSchema } from "@/lib/validations/schemas";
import { extractMedicineLabelFromImage } from "@/lib/ocr/medicine-ocr";
import type { DependentRow, MedicineRow } from "@/types/database";
import type { OcrSuggestion } from "@/types/domain";
import { useApp } from "@/components/providers/app-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

type MedicineFormValues = z.input<typeof medicineSchema>;

interface MedicineFormProps {
  userId?: string;
  dependents: DependentRow[];
  initialMedicine?: MedicineRow;
  initialSignedImageUrl?: string | null;
}

export function MedicineForm({
  dependents,
  initialMedicine,
  initialSignedImageUrl,
}: MedicineFormProps) {
  const router = useRouter();
  const { toast } = useApp();
  const isEditing = Boolean(initialMedicine);

  const [previewUrl, setPreviewUrl] = useState<string | null>(initialSignedImageUrl ?? null);
  const [imagePath, setImagePath] = useState<string | null>(initialMedicine?.image_url ?? null);
  const [uploading, setUploading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrSuggestion | null>(
    initialMedicine?.ocr_extracted_text
      ? {
          rawText: initialMedicine.ocr_extracted_text,
          suggestedName: null,
          suggestedStrength: null,
          confidenceNote:
            "OCR text previously captured. Verify details against the actual medicine label.",
        }
      : null
  );
  const [serverError, setServerError] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<MedicineFormValues>({
    resolver: zodResolver(medicineSchema),
    defaultValues: initialMedicine
      ? {
          name: initialMedicine.name,
          prescribed_dosage: initialMedicine.prescribed_dosage,
          medicine_type: initialMedicine.medicine_type,
          doctor_instructions: initialMedicine.doctor_instructions ?? "",
          prescribed_by: initialMedicine.prescribed_by ?? "",
          start_date: initialMedicine.start_date,
          end_date: initialMedicine.end_date ?? "",
          stock_quantity: initialMedicine.stock_quantity,
          low_stock_threshold: initialMedicine.low_stock_threshold,
          stock_unit: initialMedicine.stock_unit,
          dependent_id: initialMedicine.dependent_id,
          image_url: initialMedicine.image_url,
          ocr_extracted_text: initialMedicine.ocr_extracted_text,
          ocr_verified: initialMedicine.ocr_verified,
          status: initialMedicine.status,
        }
      : {
          medicine_type: "tablet",
          start_date: todayStr,
          stock_quantity: 30,
          low_stock_threshold: 5,
          stock_unit: "tablets",
          ocr_verified: false,
          status: "active",
        },
  });

  const ocrExtractedText = watch("ocr_extracted_text");
  const ocrVerified = watch("ocr_verified");

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setServerError(null);

    const localPreview = URL.createObjectURL(file);
    setPreviewUrl(localPreview);

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucket", "medicine-images");

      const res = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || "Failed to upload medicine photo");
      }

      setImagePath(data.url);
      setValue("image_url", data.url);
      toast("Medicine photo uploaded securely", "success");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Failed to upload medicine photo");
    } finally {
      setUploading(false);
    }

    // Optional AI/OCR extraction — NEVER auto-assumes identity or dosage
    setScanning(true);
    try {
      const suggestion = await extractMedicineLabelFromImage(file);
      setOcrResult(suggestion);
      if (suggestion.rawText) {
        setValue("ocr_extracted_text", suggestion.rawText);
        setValue("ocr_verified", false);
      }
    } catch {
      toast("OCR could not read image text; please enter details manually.", "info");
    } finally {
      setScanning(false);
    }
  };

  const applySuggestedName = () => {
    if (ocrResult?.suggestedName) {
      setValue("name", ocrResult.suggestedName, { shouldValidate: true });
      toast("Suggested name copied to field — please verify carefully.", "info");
    }
  };

  const onSubmit = async (values: MedicineFormValues) => {
    setServerError(null);
    if (values.ocr_extracted_text && !values.ocr_verified) {
      setServerError(
        "Please check the verification box confirming you checked the medicine label and entered your doctor's prescribed dosage."
      );
      return;
    }

    const payload = {
      ...values,
      image_url: imagePath ?? values.image_url ?? null,
      dependent_id: values.dependent_id || null,
    };

    const url = isEditing ? `/api/medicines/${initialMedicine!.id}` : "/api/medicines";
    const method = isEditing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error || "Failed to save medicine");
      return;
    }

    toast(isEditing ? "Medicine updated" : "Medicine added successfully", "success");
    router.push(`/medicines/${data.medicine.id}`);
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {serverError && <Alert variant="error">{serverError}</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Photo & Optional OCR Verification Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-blue-600" />
              Medicine Photo & OCR
            </CardTitle>
            <CardDescription>
              Capture via camera or upload a package photo. OCR assists label reading only.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-xl border border-dashed border-blue-200 bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800/40">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Medicine preview"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="p-4 text-center text-xs text-slate-500">
                  No photo uploaded yet
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300">
                <Camera className="h-4 w-4" />
                <span>Camera</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageSelect}
                  className="sr-only"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                <Upload className="h-4 w-4" />
                <span>Upload File</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageSelect}
                  className="sr-only"
                />
              </label>
            </div>

            {(uploading || scanning) && (
              <p className="text-xs font-medium text-blue-600">
                {uploading ? "Uploading photo securely…" : "Extracting label text with OCR…"}
              </p>
            )}

            {ocrResult && ocrResult.rawText && (
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/40">
                <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
                  <ScanText className="h-4 w-4" />
                  OCR Extracted Text (Verify Before Saving)
                </div>

                {ocrResult.suggestedName && (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-white/80 p-2 dark:bg-slate-900">
                    <div>
                      <p className="text-[11px] text-slate-500">Detected label line:</p>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {ocrResult.suggestedName}
                      </p>
                      {ocrResult.suggestedStrength && (
                        <p className="text-[11px] text-slate-500">
                          Visible strength text: {ocrResult.suggestedStrength}
                        </p>
                      )}
                    </div>
                    <Button type="button" size="sm" variant="secondary" onClick={applySuggestedName}>
                      Use Draft Name
                    </Button>
                  </div>
                )}

                <pre className="max-h-24 overflow-auto whitespace-pre-wrap rounded-lg bg-white/70 p-2 font-mono text-[11px] text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  {ocrResult.rawText}
                </pre>

                <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                  {ocrResult.confidenceNote}
                </p>

                <label className="flex items-start gap-2 font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded"
                    checked={Boolean(ocrVerified)}
                    onChange={(e) => setValue("ocr_verified", e.target.checked)}
                  />
                  <span className="inline-flex items-center gap-1">
                    <CheckSquare className="h-3.5 w-3.5 text-blue-600" />
                    I verified the medicine identity and entered my doctor&apos;s prescribed dosage.
                  </span>
                </label>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Core Medicine Fields */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Pill className="h-5 w-5 text-blue-600" />
              {isEditing ? "Edit Medicine Details" : "Medicine Information"}
            </CardTitle>
            <CardDescription>
              Enter the exact medicine name and dosage prescribed by your doctor.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="name">Medicine Name *</Label>
                <Input id="name" placeholder="e.g., Metformin 500mg" {...register("name")} />
                {errors.name && (
                  <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="prescribed_dosage">Doctor&apos;s Prescribed Dosage *</Label>
                <Input
                  id="prescribed_dosage"
                  placeholder="e.g., 1 tablet after breakfast"
                  {...register("prescribed_dosage")}
                />
                {errors.prescribed_dosage && (
                  <p className="mt-1 text-xs text-rose-600">{errors.prescribed_dosage.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="medicine_type">Medicine Type</Label>
                <Select id="medicine_type" {...register("medicine_type")}>
                  <option value="tablet">Tablet</option>
                  <option value="capsule">Capsule</option>
                  <option value="syrup">Syrup</option>
                  <option value="injection">Injection</option>
                  <option value="drops">Drops</option>
                  <option value="inhaler">Inhaler</option>
                  <option value="cream">Cream / Ointment</option>
                  <option value="other">Other</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="status">Course Status</Label>
                <Select id="status" {...register("status")}>
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="completed">Completed</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="dependent_id">For Account</Label>
                <Select id="dependent_id" {...register("dependent_id")}>
                  <option value="">Myself</option>
                  {dependents.map((dep) => (
                    <option key={dep.id} value={dep.id}>
                      {dep.full_name} ({dep.relationship})
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="start_date">Start Date *</Label>
                <Input id="start_date" type="date" {...register("start_date")} />
                {errors.start_date && (
                  <p className="mt-1 text-xs text-rose-600">{errors.start_date.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="end_date">End Date (Optional)</Label>
                <Input id="end_date" type="date" {...register("end_date")} />
                {errors.end_date && (
                  <p className="mt-1 text-xs text-rose-600">{errors.end_date.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="stock_quantity">Available Stock Quantity</Label>
                <Input
                  id="stock_quantity"
                  type="number"
                  step="0.5"
                  min={0}
                  {...register("stock_quantity")}
                />
                {errors.stock_quantity && (
                  <p className="mt-1 text-xs text-rose-600">{errors.stock_quantity.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="low_stock_threshold">Low-Stock Alert Threshold</Label>
                <Input
                  id="low_stock_threshold"
                  type="number"
                  step="0.5"
                  min={0}
                  {...register("low_stock_threshold")}
                />
              </div>
              <div>
                <Label htmlFor="stock_unit">Stock Unit</Label>
                <Input id="stock_unit" placeholder="tablets / ml / puffs" {...register("stock_unit")} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="prescribed_by">Prescribed By (Doctor)</Label>
                <Input id="prescribed_by" placeholder="Dr. R. Verma" {...register("prescribed_by")} />
              </div>
            </div>

            <div>
              <Label htmlFor="doctor_instructions">Doctor&apos;s Instructions</Label>
              <Textarea
                id="doctor_instructions"
                placeholder="e.g., Take with warm water after meals. Do not skip without consulting your doctor."
                {...register("doctor_instructions")}
              />
            </div>

            <input type="hidden" {...register("ocr_extracted_text")} value={ocrExtractedText ?? ""} />

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => router.back()}>
                Cancel
              </Button>
              <Button type="submit" loading={isSubmitting || uploading}>
                {isEditing ? "Save Changes" : "Save Medicine & Configure Reminders"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
