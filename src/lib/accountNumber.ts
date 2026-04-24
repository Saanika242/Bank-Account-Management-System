// Generate a 12-digit account number split into 3 readable blocks.
// Not cryptographically unique — the DB has a UNIQUE constraint that will
// reject duplicates and we'll just retry.
export function generateAccountNumber(): string {
  const block = () => Math.floor(1000 + Math.random() * 9000).toString();
  return `${block()} ${block()} ${block()}`;
}
