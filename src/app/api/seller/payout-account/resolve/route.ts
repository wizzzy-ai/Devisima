import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/guards";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { paystackPayoutProvider } from "@/lib/payouts/paystack-provider";

const accountSchema = z.object({
  bankCode: z.string().min(1).max(20).regex(/^[A-Za-z0-9_-]+$/),
  accountNumber: z.string().regex(/^\d{10}$/),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Sign in to verify a bank account." }, { status: 401 });
  if (user.role !== "SELLER" || user.status !== "ACTIVE") return NextResponse.json({ message: "Only active sellers can verify a bank account." }, { status: 403 });

  const parsed = accountSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Enter a valid Nigerian bank and 10-digit account number." }, { status: 400 });

  const limit = await checkRateLimit("payoutAccountResolve", user.id);
  if (!limit.allowed) return NextResponse.json({ message: "Too many account verification attempts. Try again later." }, { status: 429 });

  try {
    const banks = await paystackPayoutProvider.listBanks();
    const bank = banks.find((option) => option.code === parsed.data.bankCode);
    if (!bank) return NextResponse.json({ message: "Choose a supported Nigerian bank." }, { status: 400 });

    const resolved = await paystackPayoutProvider.resolveAccount(parsed.data.accountNumber, bank.code);
    if (resolved.accountNumber !== parsed.data.accountNumber || !resolved.accountName.trim()) {
      return NextResponse.json({ message: "The account details could not be verified." }, { status: 422 });
    }
    return NextResponse.json({ accountName: resolved.accountName }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error: unknown) {
    console.error("Bank resolve error:", error instanceof Error ? error.name : "Unknown error");
    if (error instanceof Error && error.message.startsWith("429:")) {
      return NextResponse.json({ message: "Bank verification is temporarily rate-limited. Try again later." }, { status: 429 });
    }
    return NextResponse.json({ message: "We could not verify this account right now. Please try again." }, { status: 503 });
  }
}
