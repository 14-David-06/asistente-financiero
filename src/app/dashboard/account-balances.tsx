import type { FinanceAccount } from "@/lib/finance/types";
import styles from "./dashboard.module.css";

export type AccountBalance = FinanceAccount & { balance: number };

function formatCurrency(value: number, currencyCode: string) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: currencyCode,
    maximumFractionDigits: 2,
  }).format(value);
}

export function AccountBalances({ accounts }: { accounts: AccountBalance[] }) {
  const totalsByCurrency = new Map<string, number>();
  for (const account of accounts) {
    totalsByCurrency.set(
      account.currency_code,
      (totalsByCurrency.get(account.currency_code) ?? 0) + account.balance,
    );
  }

  return (
    <section className={styles.accountBalances} aria-labelledby="account-balances-heading">
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.eyebrow}>DINERO DISPONIBLE</p>
          <h2 id="account-balances-heading">Saldos por cuenta</h2>
        </div>
        <div className={styles.balanceTotals}>
          {[...totalsByCurrency].map(([currencyCode, total]) => (
            <span key={currencyCode}>
              Total {currencyCode}: <strong>{formatCurrency(total, currencyCode)}</strong>
            </span>
          ))}
        </div>
      </div>
      {accounts.length === 0 ? (
        <p className={styles.setupNotice}>Crea una cuenta para empezar a ver tus saldos.</p>
      ) : (
        <div className={styles.accountBalanceGrid}>
          {accounts.map((account) => (
            <article className={styles.accountBalanceCard} key={account.id}>
              <span>{account.name}</span>
              <strong>{formatCurrency(account.balance, account.currency_code)}</strong>
              <small>{account.currency_code}</small>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
