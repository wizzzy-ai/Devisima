"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";

type ExistingReview = { rating: number; comment: string };

export function ReviewSubmissionForm({
  productId,
  existingReview,
}: {
  productId: string;
  existingReview: ExistingReview | null;
}) {
  const router = useRouter();
  const [rating, setRating] = useState(existingReview?.rating ?? 0);
  const [comment, setComment] = useState(existingReview?.comment ?? "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (rating < 1) {
      setError("Select a star rating before submitting.");
      return;
    }
    if (comment.trim().length < 10) {
      setError("Please write at least 10 characters about your experience.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, rating, comment }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || "Could not submit your review.");
      setMessage(result?.message || "Your review has been saved.");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit your review.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submitReview} className="mt-5 rounded-2xl border border-[#dce8e2] bg-white p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-sm font-semibold text-[#173d36]">{existingReview ? "Update your review" : "Share your experience"}</p>
        <p className="mt-1 text-xs leading-5 text-[#718078]">Your review will be marked as a verified purchase.</p>
      </div>
      <fieldset className="mt-4">
        <legend className="text-xs font-semibold text-[#52675e]">Your rating</legend>
        <div className="mt-2 flex items-center gap-1" role="radiogroup" aria-label="Product rating">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="cursor-pointer rounded-md p-1 transition hover:scale-110 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#0F4C5C]">
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
                aria-label={`${value} star${value === 1 ? "" : "s"}`}
                className="sr-only"
              />
              <Star className={`h-7 w-7 ${value <= rating ? "fill-[#e6a520] text-[#e6a520]" : "text-[#cbd5cf]"}`} />
            </label>
          ))}
          <span className="ml-2 text-xs text-[#718078]">{rating ? `${rating} out of 5` : "Select a rating"}</span>
        </div>
      </fieldset>
      <label className="mt-4 block text-xs font-semibold text-[#52675e]">
        Your review
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          minLength={10}
          maxLength={3000}
          required
          rows={4}
          placeholder="What did you like? How has this product worked for you?"
          className="mt-2 block w-full resize-y rounded-xl border border-[#dce5df] bg-[#fcfdfc] px-3.5 py-3 text-sm font-normal leading-6 text-[#263d34] outline-none transition placeholder:text-[#97a49d] focus:border-[#3aa88f] focus:ring-3 focus:ring-[#35D0BA]/20"
        />
        <span className="mt-1 block text-right text-[11px] font-normal text-[#829089]">{comment.length}/3000</span>
      </label>
      {error && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="mt-3 rounded-xl border border-[#cfe8d9] bg-[#eff9f2] px-3 py-2 text-sm text-[#17664f]">{message}</p>}
      <button type="submit" disabled={submitting} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#0F4C5C] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b5c5b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35D0BA] disabled:cursor-wait disabled:opacity-60 sm:w-auto">
        {submitting ? "Submitting…" : existingReview ? "Update review" : "Publish review"}
      </button>
    </form>
  );
}
