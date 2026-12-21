"use client";

import { AccountStatus } from "@/components/account-status";
import { useAccount } from "@/hooks/use-account";
import { useSavings } from "@/hooks/use-savings";
import { transactionUrl } from "@/lib/config";
import type { HistoryItem } from "@/lib/history";
import { formatMoney } from "@/lib/money";

export default function SavingsPage() {
  const savings = useSavings();
  const { history } = useAccount();

  return (
    <>
      <h1>Savings</h1>
      <AccountStatus />
      {savings ? (
        <ul>
          <li>Total saved with Stardust: {formatMoney(savings.totalSaved)}</li>
          <li>Round-ups: {savings.roundUps}</li>
          <li>Worth now: {formatMoney(savings.currentValue)}</li>
          <li>Interest earned: {formatMoney(savings.yieldEarned)}</li>
        </ul>
      ) : (
        <p role="status">Loading your savings...</p>
      )}
      <h2>History</h2>
      {!history && <p role="status">Loading your history...</p>}
      {history && history.items.length === 0 && history.complete && <p>Nothing here yet.</p>}
      {history && (
        <ol>
          {history.items.map((item) => (
            <li key={item.id}>
              {new Date(item.at).toLocaleString()}: {describe(item)}{" "}
              <a href={transactionUrl(item.transaction)} target="_blank" rel="noreferrer">
                See the transaction
              </a>
            </li>
          ))}
        </ol>
      )}
      {history && !history.complete && (
        <p>Older activity is not shown. The totals above include everything.</p>
      )}
    </>
  );
}

function describe(item: HistoryItem): string {
  return item.kind === "round_up"
    ? `saved ${formatMoney(item.saved)} when paying ${formatMoney(item.paid)}`
    : `withdrew ${formatMoney(item.amount)}`;
}
