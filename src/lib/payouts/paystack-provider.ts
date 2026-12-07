import "server-only";
import type { PayoutProvider, ResolvedBankAccount, TransferResult } from "./provider";

const API = "https://api.paystack.co";

// Static list of Nigerian banks (bank codes are stable)
const NIGERIAN_BANKS = [
  { name: "Access Bank", code: "044" },
  { name: "Access Bank (Diamond)", code: "063" },
  { name: "Citibank Nigeria", code: "023" },
  { name: "Ecobank Nigeria", code: "050" },
  { name: "Fidelity Bank", code: "070" },
  { name: "First Bank of Nigeria", code: "011" },
  { name: "First City Monument Bank (FCMB)", code: "214" },
  { name: "Globus Bank", code: "00103" },
  { name: "Guaranty Trust Bank (GTBank)", code: "058" },
  { name: "Heritage Bank", code: "030" },
  { name: "Jaiz Bank", code: "301" },
  { name: "Keystone Bank", code: "082" },
  { name: "Kuda Bank", code: "50211" },
  { name: "Nova Merchant Bank", code: "561" },
  { name: "Parallex Bank", code: "104" },
  { name: "Polaris Bank", code: "076" },
  { name: "PremiumTrust Bank", code: "105" },
  { name: "Providus Bank", code: "101" },
  { name: "Stanbic IBTC Bank", code: "221" },
  { name: "Standard Chartered Bank", code: "068" },
  { name: "Sterling Bank", code: "232" },
  { name: "Suntrust Bank", code: "100" },
  { name: "Titan Trust Bank", code: "102" },
  { name: "Union Bank of Nigeria", code: "032" },
  { name: "United Bank for Africa (UBA)", code: "033" },
  { name: "Unity Bank", code: "215" },
  { name: "Wema Bank", code: "035" },
  { name: "Zenith Bank", code: "057" },
  { name: "9mobile 9Payment Service Bank", code: "120001" },
  { name: "Airtel Smartcash PSB", code: "120004" },
  { name: "Globacom (Glo)", code: "120003" },
  { name: "MTN Mobile Money", code: "120002" },
  { name: "Opay Digital Services Limited (OPay)", code: "999992" },
  { name: "PalmPay", code: "999991" },
  { name: "Paga", code: "100002" },
  { name: "Pocket App", code: "00716" },
];

function secret() {
  const value = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!value) throw new Error("Payout provider is not configured.");
  return value;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json", ...init.headers },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => null) as { status?: boolean; data?: T; message?: string } | null;
  if (!response.ok || body?.status !== true || body.data === undefined) {
    console.error("Paystack API request failed", { status: response.status });
    throw new Error(`${response.status}: Payout provider request failed.`);
  }
  return body.data;
}

type PaystackTransfer = { reference: string; status: string; transfer_code?: string | null; amount: number; currency: string };

function transferResult(data: PaystackTransfer): TransferResult {
  return { reference: data.reference, status: data.status, transferCode: data.transfer_code ?? null, amount: data.amount, currency: data.currency };
}

export const paystackPayoutProvider: PayoutProvider = {
  async listBanks() {
    // Return static list of Nigerian banks (no API call, no rate limits)
    return NIGERIAN_BANKS;
  },
  async resolveAccount(accountNumber: string, bankCode: string) {
    const query = new URLSearchParams({ account_number: accountNumber, bank_code: bankCode });
    const data = await request<{ account_name: string; account_number: string }>(`/bank/resolve?${query}`);
    return { accountName: data.account_name, accountNumber: data.account_number } satisfies ResolvedBankAccount;
  },
  async createRecipient(input) {
    const data = await request<{ recipient_code: string; details?: { bank_name?: string | null } }>("/transferrecipient", {
      method: "POST",
      body: JSON.stringify({ type: "nuban", name: input.accountName, account_number: input.accountNumber, bank_code: input.bankCode, currency: "NGN", email: input.email }),
    });
    if (!data.recipient_code) throw new Error("Payout provider returned an invalid recipient.");
    return { recipientCode: data.recipient_code, bankName: data.details?.bank_name || "" };
  },
  async initiateTransfer(input) {
    const data = await request<PaystackTransfer>("/transfer", {
      method: "POST",
      body: JSON.stringify({ source: "balance", amount: input.amountMinor, recipient: input.recipientCode, reference: input.reference, reason: input.reason, currency: "NGN" }),
    });
    return transferResult(data);
  },
  async verifyTransfer(reference: string) {
    const data = await request<PaystackTransfer>(`/transfer/verify/${encodeURIComponent(reference)}`);
    return transferResult(data);
  },
};
