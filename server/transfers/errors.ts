/** The request body is not a valid transfer (400). */
export class InvalidTransferError extends Error {}

/** One of the wallets does not exist (404). */
export class UnknownWalletError extends Error {
  constructor(readonly walletId: number) {
    super(`No wallet ${walletId}`);
  }
}

/** The payer cannot cover the amount (422). */
export class InsufficientFundsError extends Error {
  constructor(readonly walletId: number, readonly balancePence: number, readonly amountPence: number) {
    super(`Wallet ${walletId} has ${balancePence}p, cannot send ${amountPence}p`);
  }
}
