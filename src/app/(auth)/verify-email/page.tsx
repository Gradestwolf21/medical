import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function VerifyEmailPage() {
  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          Account ready
        </CardTitle>
        <CardDescription>
          Accounts created on MediCare are activated immediately—no separate email confirmation step is required before signing in.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Go to Sign In
        </Link>
      </CardContent>
    </Card>
  );
}
