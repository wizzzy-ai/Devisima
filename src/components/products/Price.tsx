import { LocalizedPrice } from "@/components/currency/CurrencyProvider";

interface PriceProps {
  price: number;
  currency?: string;
  size?: "sm" | "md" | "lg";
}

export function Price({ price, currency = "NGN", size = "md" }: PriceProps) {
  const sizeClasses = {
    sm: "text-sm",
    md: "text-lg",
    lg: "text-xl",
  };

  return (
    <div className={`${sizeClasses[size]} font-semibold text-foreground`}>
      <LocalizedPrice amount={price} currency={currency} />
    </div>
  );
}
