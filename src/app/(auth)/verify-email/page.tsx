import Link from "next/link";
import { Mail } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function VerifyEmailPage() {
  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Mail className="h-5 w-5 text-blue-600" />
          Check your email
        </CardTitle>
        <CardDescription>
          We sent a verification link to your inbox. Please verify your email before signing in.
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
