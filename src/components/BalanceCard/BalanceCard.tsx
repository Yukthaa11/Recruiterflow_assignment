import { formatPaise } from "../../domain/money";

interface BalanceCardProps {
  balance: number;
  memberName: string;
}

export function BalanceCard({ balance, memberName }: BalanceCardProps) {
  let balanceText = "settled up";
  let balanceClassName = "balance-card__amount balance-card__amount--settled";

  if (balance > 0) {
    balanceText = `gets back ${formatPaise(balance)}`;
    balanceClassName = "balance-card__amount balance-card__amount--positive";
  } else if (balance < 0) {
    balanceText = `owes ${formatPaise(Math.abs(balance))}`;
    balanceClassName = "balance-card__amount balance-card__amount--negative";
  }

  return (
    <article className="balance-card">
      <h3>{memberName}</h3>
      <p className={balanceClassName}>{balanceText}</p>
    </article>
  );
}
