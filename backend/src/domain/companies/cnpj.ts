export function isValidCnpj(cnpj: string): boolean {
  if (cnpj.length !== 14) {
    return false;
  }

  if (/^(\d)\1+$/.test(cnpj)) {
    return false;
  }

  const firstDigit = calculateCheckDigit(cnpj.slice(0, 12));
  const secondDigit = calculateCheckDigit(cnpj.slice(0, 12) + firstDigit);

  return Number(cnpj[12]) === firstDigit && Number(cnpj[13]) === secondDigit;
}

function calculateCheckDigit(cnpj: string): number {
  const weights =
    cnpj.length === 12
      ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
      : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  const sum = cnpj
    .split('')
    .reduce((total, digit, index) => total + Number(digit) * weights[index], 0);

  const remainder = sum % 11;

  return remainder < 2 ? 0 : 11 - remainder;
}
