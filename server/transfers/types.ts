export type Wallet = {
  id: number;
  handle: string;
  ownerName: string;
  balancePence: number;
  updatedAt: string;
};

export type Transfer = {
  id: number;
  fromWalletId: number;
  toWalletId: number;
  amountPence: number;
  note: string;
  riskScore: number;
  createdAt: string;
};

export type TransferRequest = {
  fromWalletId: number;
  toWalletId: number;
  amountPence: number;
  note: string;
};

export type TransferReceipt = {
  transfer: Transfer;
  from: Pick<Wallet, 'id' | 'balancePence'>;
  to: Pick<Wallet, 'id' | 'balancePence'>;
};
