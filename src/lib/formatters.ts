export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const date = new Date(Date.UTC(year, monthIndex, 1));
  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function computeOverallScore(
  outputQuality: number,
  attendance: number,
  teamwork: number
): number {
  return Number(((outputQuality + attendance + teamwork) / 3).toFixed(2));
}

export function getScoreTier(score: number): {
  label: string;
  badgeClass: string;
  barClass: string;
} {
  if (score >= 4.4) {
    return {
      label: "Exceeding",
      badgeClass: "bg-teal-50 text-teal-800 border-teal-200/80",
      barClass: "bg-teal-700",
    };
  }
  if (score >= 3.5) {
    return {
      label: "Strong",
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200/80",
      barClass: "bg-sky-600",
    };
  }
  if (score >= 2.8) {
    return {
      label: "Developing",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200/80",
      barClass: "bg-amber-500",
    };
  }
  return {
    label: "Needs Support",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200/80",
    barClass: "bg-rose-600",
  };
}
