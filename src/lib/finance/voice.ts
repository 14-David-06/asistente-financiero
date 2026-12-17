import type { FinanceAccount, FinanceCategory, MovementType } from "./types";

export type VoiceMovementDraft = {
  type: MovementType;
  amount: string;
  description: string;
  transactionDate: string;
  accountId: string;
  categoryId: string;
};

type VoiceMovementResult =
  | {
      draft: VoiceMovementDraft;
      error: null;
      matchedAccount: boolean;
      matchedCategory: boolean;
    }
  | {
      draft: null;
      error: string;
      matchedAccount: false;
      matchedCategory: false;
    };

type AmountCandidate = {
  value: number;
  start: number;
  end: number;
  score: number;
};

const numberWords: Record<string, number> = {
  cero: 0,
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiun: 21,
  veintiuno: 21,
  veintiuna: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
  doscientos: 200,
  doscientas: 200,
  trescientos: 300,
  trescientas: 300,
  cuatrocientos: 400,
  cuatrocientas: 400,
  quinientos: 500,
  quinientas: 500,
  seiscientos: 600,
  seiscientas: 600,
  setecientos: 700,
  setecientas: 700,
  ochocientos: 800,
  ochocientas: 800,
  novecientos: 900,
  novecientas: 900,
};

const numberScales = new Set(["mil", "millon", "millones"]);
const fillerWords = new Set([
  "a",
  "al",
  "ayer",
  "anteayer",
  "con",
  "cop",
  "de",
  "del",
  "el",
  "en",
  "hoy",
  "la",
  "las",
  "lo",
  "los",
  "para",
  "por",
  "peso",
  "pesos",
  "que",
  "un",
  "una",
  "unos",
  "unas",
  "y",
  "categoria",
  "cuenta",
  "movimiento",
  "gasto",
  "gastos",
  "gaste",
  "ingreso",
  "ingresos",
  "ingrese",
  "pague",
  "pago",
  "compre",
  "compra",
  "recibi",
  "cobre",
  "gane",
  "me",
]);

function isNumberWord(token: string | undefined): token is string {
  return typeof token === "string" && Object.prototype.hasOwnProperty.call(numberWords, token);
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function parseNumericAmount(raw: string) {
  const scaleMatch = raw.match(/\s+(mil|millones?)$/);
  const scale = scaleMatch?.[1];
  const numericPart = raw.replace(/\s+(mil|millones?)$/, "").replace(/\s/g, "");
  const parts = numericPart.split(/[.,]/);
  let numericText = numericPart;

  if (parts.length > 1) {
    const lastPart = parts[parts.length - 1];
    numericText =
      lastPart.length > 0 && lastPart.length <= 2
        ? `${parts.slice(0, -1).join("")}.${lastPart}`
        : parts.join("");
  }

  const value = Number(numericText);
  if (!Number.isFinite(value) || value <= 0) return null;
  const multiplier = scale === "mil" ? 1_000 : scale ? 1_000_000 : 1;
  const scaledValue = value * multiplier;
  return scaledValue <= 999999999999.99 ? scaledValue : null;
}

function numericAmountCandidates(text: string): AmountCandidate[] {
  return Array.from(text.matchAll(/\b\d+(?:[.,]\d+)*(?:\s*(?:mil|millones?))?\b/g))
    .map((match) => {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      const value = parseNumericAmount(match[0]);
      if (value === null) return null;
      const followingText = text.slice(end, end + 20);
      const scaleBonus = /\b(?:mil|millones?)\b/.test(match[0]) ? 1 : 0;
      const currencyBonus = /^\s*(?:pesos?|cop|dolares?)\b/.test(followingText) ? 2 : 0;
      return { value, start, end, score: scaleBonus + currencyBonus };
    })
    .filter((candidate): candidate is AmountCandidate => candidate !== null);
}

function wordAmountCandidates(text: string): AmountCandidate[] {
  const tokens = Array.from(text.matchAll(/[a-z]+/g));
  const candidates: AmountCandidate[] = [];

  for (let startIndex = 0; startIndex < tokens.length; startIndex += 1) {
    const firstToken = tokens[startIndex][0];
    if (!isNumberWord(firstToken) && !numberScales.has(firstToken)) continue;

    let total = 0;
    let current = 0;
    let consumed = false;
    let usedScale = false;
    let endIndex = startIndex;

    for (let index = startIndex; index < tokens.length; index += 1) {
      const token = tokens[index][0];
      if (isNumberWord(token)) {
        current += numberWords[token];
        consumed = true;
        endIndex = index;
      } else if (token === "y" && consumed) {
        const nextToken = tokens[index + 1]?.[0];
        if (isNumberWord(nextToken)) {
          endIndex = index;
          continue;
        }
        break;
      } else if (token === "mil" || token === "millon" || token === "millones") {
        total += (current || 1) * (token === "mil" ? 1_000 : 1_000_000);
        current = 0;
        consumed = true;
        usedScale = true;
        endIndex = index;
      } else {
        break;
      }
    }

    const value = total + current;
    if (!consumed || value <= 0 || value > 999999999999.99) continue;

    const end = tokens[endIndex][0].length + (tokens[endIndex].index ?? 0);
    const followingText = text.slice(end, end + 20);
    candidates.push({
      value,
      start: tokens[startIndex].index ?? 0,
      end,
      score:
        (usedScale ? 1 : 0) +
        (/^\s*(?:pesos?|cop|dolares?)\b/.test(followingText) ? 2 : 0),
    });
  }
  return candidates;
}

function findAmount(text: string): AmountCandidate | null {
  const candidates = [...numericAmountCandidates(text), ...wordAmountCandidates(text)];
  candidates.sort((left, right) => right.score - left.score || left.start - right.start);
  return candidates[0] ?? null;
}

function findMovementType(text: string): MovementType | null {
  const income = text.search(/\b(?:ingreso|ingresos|ingrese|recibi|salario|sueldo|cobre|gane)\b/);
  const expense = text.search(/\b(?:gasto|gastos|gaste|pague|pago|compre|compra|consumi)\b/);

  if (income < 0 && expense < 0) return null;
  if (income < 0) return "expense";
  if (expense < 0) return "income";
  return income < expense ? "income" : "expense";
}

function findNamedOption<T extends { name: string }>(text: string, options: T[]) {
  return [...options]
    .sort((left, right) => right.name.length - left.name.length)
    .find((option) => {
      const name = normalize(option.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(^|[^a-z0-9])${name}(?=$|[^a-z0-9])`).test(text);
    });
}

function parseTransactionDate(text: string, today: string) {
  const offset = text.includes("anteayer") ? -2 : text.includes("ayer") ? -1 : 0;
  const relativeDate = new Date(`${today}T00:00:00.000Z`);
  relativeDate.setUTCDate(relativeDate.getUTCDate() + offset);
  let date = relativeDate.toISOString().slice(0, 10);
  const dateMatch = text.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2}|\d{4}))?\b/);

  if (dateMatch) {
    const yearPart = dateMatch[3];
    const year = yearPart
      ? yearPart.length === 2
        ? `20${yearPart}`
        : yearPart
      : today.slice(0, 4);
    const month = dateMatch[2].padStart(2, "0");
    const day = dateMatch[1].padStart(2, "0");
    const candidate = `${year}-${month}-${day}`;
    const parsedDate = new Date(`${candidate}T00:00:00.000Z`);
    if (!Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === candidate) {
      date = candidate;
    }
  }

  return date;
}

function cleanedDescription(
  text: string,
  exclusions: string[],
  categoryNames: string[],
): string {
  const withoutDate = text.replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, " ");
  const words = withoutDate.match(/[\p{L}\p{N}]+/gu) ?? [];
  const normalizedWords = words.map(normalize);
  const removed = new Set<number>();

  for (const phrase of [...exclusions, ...categoryNames]) {
    const phraseWords = normalize(phrase).match(/[\p{L}\p{N}]+/gu) ?? [];
    if (phraseWords.length === 0) continue;
    for (let index = 0; index <= normalizedWords.length - phraseWords.length; index += 1) {
      if (phraseWords.every((word, offset) => normalizedWords[index + offset] === word)) {
        for (let offset = 0; offset < phraseWords.length; offset += 1) {
          removed.add(index + offset);
        }
      }
    }
  }

  return words
    .filter((word, index) => !removed.has(index) && !fillerWords.has(normalizedWords[index]))
    .join(" ")
    .trim();
}

function formatDescription(value: string) {
  const description = value || "Movimiento";
  return description.charAt(0).toLocaleUpperCase("es-CO") + description.slice(1);
}

export function parseVoiceMovement(
  transcript: string,
  accounts: FinanceAccount[],
  categories: FinanceCategory[],
  today: string,
  selectedAccountId: string,
  selectedCategoryId: string,
): VoiceMovementResult {
  if (accounts.length === 0) {
    return {
      draft: null,
      error: "Primero agrega una cuenta para registrar movimientos.",
      matchedAccount: false,
      matchedCategory: false,
    };
  }

  const normalizedText = normalize(transcript);
  const movementType = findMovementType(normalizedText);
  if (!movementType) {
    return {
      draft: null,
      error: "No identifiqué si es un ingreso o un gasto. Di «ingreso» o «gasto».",
      matchedAccount: false,
      matchedCategory: false,
    };
  }

  const dateMatch = normalizedText.match(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2}|\d{4})?\b/);
  const amountText = dateMatch
    ? normalizedText.replace(dateMatch[0], " ")
    : normalizedText;
  const amount = findAmount(amountText);
  if (!amount) {
    return {
      draft: null,
      error: "No pude reconocer el valor. Di el monto, por ejemplo «36 mil pesos».",
      matchedAccount: false,
      matchedCategory: false,
    };
  }

  const matchedAccount = findNamedOption(normalizedText, accounts);
  const movementCategories = categories.filter((category) => category.kind === movementType);
  const matchedCategory = findNamedOption(normalizedText, movementCategories);
  const currentAccount = accounts.find((account) => account.id === selectedAccountId);
  const currentCategory = movementCategories.find(
    (category) => category.id === selectedCategoryId,
  );
  const account = matchedAccount ?? currentAccount ?? accounts[0];
  const category = matchedCategory ?? currentCategory ?? movementCategories[0];

  if (!category) {
    return {
      draft: null,
      error: "No hay categorías para este tipo de movimiento.",
      matchedAccount: false,
      matchedCategory: false,
    };
  }

  const accountAndCategoryNames = [
    ...accounts.map((option) => option.name),
    ...categories.map((option) => option.name),
  ];
  const afterAmount = transcript.slice(amount.end);
  const beforeAmount = transcript.slice(0, amount.start);
  const description =
    cleanedDescription(afterAmount, accountAndCategoryNames, []) ||
    cleanedDescription(beforeAmount, accountAndCategoryNames, []);
  const resolvedDescription = description || matchedCategory?.name || "Movimiento";

  return {
    draft: {
      type: movementType,
      amount: String(Math.round(amount.value * 100) / 100),
      description: formatDescription(resolvedDescription),
      transactionDate: parseTransactionDate(normalizedText, today),
      accountId: account.id,
      categoryId: category.id,
    },
    error: null,
    matchedAccount: Boolean(matchedAccount),
    matchedCategory: Boolean(matchedCategory),
  };
}
