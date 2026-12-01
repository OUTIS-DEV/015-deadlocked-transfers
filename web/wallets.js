// Potluck wallet screen: lists balances and sends one transfer at a time.
const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
const rows = document.querySelector('#wallets');
const total = document.querySelector('#total');
const from = document.querySelector('#from');
const to = document.querySelector('#to');
const result = document.querySelector('#result');

function cell(text) {
  const td = document.createElement('td');
  td.textContent = text;
  return td;
}

function option(wallet) {
  const element = document.createElement('option');
  element.value = String(wallet.id);
  element.textContent = `${wallet.ownerName} (@${wallet.handle})`;
  return element;
}

async function refresh() {
  const response = await fetch('/api/wallets');
  const { wallets, totalPence } = await response.json();
  rows.replaceChildren(...wallets.map((wallet) => {
    const tr = document.createElement('tr');
    tr.append(cell(String(wallet.id)), cell(`@${wallet.handle}`), cell(wallet.ownerName), cell(money.format(wallet.balancePence / 100)));
    return tr;
  }));
  total.textContent = `${wallets.length} wallets · ${money.format(totalPence / 100)} in total`;
  if (from.options.length === 0) {
    from.append(...wallets.map(option));
    to.append(...wallets.map(option));
    to.selectedIndex = 1;
  }
}

document.querySelector('#pay').addEventListener('submit', async (event) => {
  event.preventDefault();
  result.textContent = 'Sending…';
  const response = await fetch('/api/transfers', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      fromWalletId: Number(from.value),
      toWalletId: Number(to.value),
      amountPence: Math.round(Number(document.querySelector('#amount').value) * 100),
      note: document.querySelector('#note').value,
    }),
  });
  const body = await response.json();
  result.textContent = response.ok
    ? `Sent ${money.format(body.transfer.amountPence / 100)} (transfer ${body.transfer.id}).`
    : body.message;
  await refresh();
});

void refresh();
