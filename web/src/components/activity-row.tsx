import { SHOPS, transactionUrl } from "@/lib/config";
import type { HistoryItem } from "@/lib/history";
import { formatMoney } from "@/lib/money";
import { shortAddress } from "@/lib/recipient";
import { formatTime } from "@/lib/time";
import { Icon, type IconName, payeeIcon } from "./icon";

/** "GCKF…7QXA" */
export function Address({ value }: { value: string }) {
  return (
    <span className="mono" title={value}>
      {shortAddress(value).replace("...", "…")}
    </span>
  );
}

type Row = { icon: IconName; title: React.ReactNode; amount: string; detail?: string };

function describe(item: HistoryItem): Row {
  switch (item.kind) {
    case "withdrawal":
      return { icon: "withdraw", title: "Withdrew", amount: `+${formatMoney(item.amount)}` };
    case "test_dollars":
      return { icon: "add", title: "Test dollars", amount: `+${formatMoney(item.amount)}` };
    case "round_up":
    case "payment": {
      const shop = SHOPS.find(({ address }) => address === item.recipient);
      return {
        icon: payeeIcon(shop?.id),
        title: shop?.name ?? <Address value={item.recipient} />,
        amount: formatMoney(item.paid),
        detail: item.kind === "round_up" ? `saved ${formatMoney(item.saved)}` : "nothing saved",
      };
    }
  }
}

/** A row on Home: what moved in or out of the wallet. */
export function ActivityRow({ item }: { item: HistoryItem }) {
  const { icon, title, amount, detail } = describe(item);
  return (
    <li className="row">
      <span className="ic">
        <Icon name={icon} />
      </span>
      <span className="t">
        {title}
        <small>{formatTime(item.at)}</small>
      </span>
      <span className="r">
        {amount}
        {detail && <small>{detail}</small>}
      </span>
    </li>
  );
}

/** A row on Savings: what moved in or out of the savings, with a link to the transaction. */
export function SavingsRow({ item }: { item: HistoryItem }) {
  const { icon, title } = describe(item);
  return (
    <li className="row">
      <span className="ic">
        <Icon name={icon} />
      </span>
      <span className="t">
        {item.kind === "withdrawal" ? `Withdrew ${formatMoney(item.amount)}` : title}
        <small>{formatTime(item.at)}</small>
      </span>
      <span className="r">{item.kind === "round_up" && `saved ${formatMoney(item.saved)}`}</span>
      <a
        className="go"
        href={transactionUrl(item.transaction)}
        target="_blank"
        rel="noreferrer"
        aria-label="View transaction"
      >
        <Icon name="pay" size={18} />
      </a>
    </li>
  );
}
