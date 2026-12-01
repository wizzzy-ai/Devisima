ALTER TYPE "PaymentProvider" ADD VALUE 'TWELVEAI';

ALTER TABLE "Payment"
ADD COLUMN "providerTransactionId" TEXT,
ADD COLUMN "providerFeeMinor" BIGINT,
ADD COLUMN "providerNetMinor" BIGINT;
