export type AccountTier = 'PARENTAL' | 'ADULT';

export interface AgeAccountProfile {
  birthDate: string; // DD/MM/AAAA
  age: number; // 0..99
  tier: AccountTier; // PARENTAL (0..17) | ADULT (18..99)
  parentEmail: string;
  freeChatAllowed: boolean;
  publicRoomsAllowed: boolean;
  verifiedAt: number;
}

export interface BirthDateCheckResult {
  valid: boolean;
  error: string | null;
  birthDate: string;
  age: number | null;
  tier: AccountTier | null;
}

const STORAGE_KEY = 'among_br_age_profile_v1';

export function formatDdMmYyyyInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function evaluateBirthDate(
  input: string,
  referenceDate: Date = new Date()
): BirthDateCheckResult {
  const trimmed = input.trim();
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return {
      valid: false,
      error: 'Informe a data completa no formato dd/mm/aaaa.',
      birthDate: trimmed,
      age: null,
      tier: null,
    };
  }

  const [ddStr, mmStr, yyyyStr] = trimmed.split('/');
  const day = Number(ddStr);
  const month = Number(mmStr);
  const year = Number(yyyyStr);

  if (month < 1 || month > 12) {
    return {
      valid: false,
      error: 'Mês inválido. Use um valor entre 01 e 12.',
      birthDate: trimmed,
      age: null,
      tier: null,
    };
  }

  if (year < 1900) {
    return {
      valid: false,
      error: 'Ano inválido para verificação (0 a 99 anos).',
      birthDate: trimmed,
      age: null,
      tier: null,
    };
  }

  const testDate = new Date(year, month - 1, day);
  if (
    testDate.getFullYear() !== year ||
    testDate.getMonth() !== month - 1 ||
    testDate.getDate() !== day
  ) {
    return {
      valid: false,
      error: 'Dia inválido para o mês e ano informados.',
      birthDate: trimmed,
      age: null,
      tier: null,
    };
  }

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (testDate.getTime() > today.getTime()) {
    return {
      valid: false,
      error: 'A data de nascimento não pode estar no futuro.',
      birthDate: trimmed,
      age: null,
      tier: null,
    };
  }

  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() - (month - 1);
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }

  if (age < 0 || age > 99) {
    return {
      valid: false,
      error: 'Idade fora da faixa permitida (0 a 99 anos).',
      birthDate: trimmed,
      age: null,
      tier: null,
    };
  }

  const tier: AccountTier = age <= 17 ? 'PARENTAL' : 'ADULT';

  return {
    valid: true,
    error: null,
    birthDate: trimmed,
    age,
    tier,
  };
}

export function loadAgeProfile(): AgeAccountProfile | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AgeAccountProfile>;
    if (!parsed.birthDate) return null;
    const check = evaluateBirthDate(parsed.birthDate);
    if (!check.valid || check.age === null || !check.tier) return null;

    return {
      birthDate: check.birthDate,
      age: check.age,
      tier: check.tier,
      parentEmail: typeof parsed.parentEmail === 'string' ? parsed.parentEmail : '',
      freeChatAllowed: check.tier === 'ADULT',
      publicRoomsAllowed:
        check.tier === 'ADULT'
          ? true
          : typeof parsed.publicRoomsAllowed === 'boolean'
          ? parsed.publicRoomsAllowed
          : true,
      verifiedAt: typeof parsed.verifiedAt === 'number' ? parsed.verifiedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveAgeProfile(profile: AgeAccountProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function clearAgeProfile(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
