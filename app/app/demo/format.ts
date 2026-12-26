// Somente apresentação. Os cálculos continuam usando os números originais.
export const quantity = new Intl.NumberFormat("pt-BR", {
  maximumSignificantDigits: 21,
}).format;
export const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
}).format;
