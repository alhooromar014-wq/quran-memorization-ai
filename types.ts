
export interface Surah {
  number: number;
  name: string;
  englishName: string;
  numberOfAyahs: number;
}

export interface Ayah {
  number: number;
  text: string;
  numberInSurah: number;
}

export interface Reciter {
  identifier: string;
  name: string;
  englishName: string;
}

export enum WordStatus {
  CORRECT = 'correct',
  INCORRECT = 'incorrect',
  MISSING = 'missing'
}

export interface AnalyzedWord {
  text: string;
  status: WordStatus;
  expected?: string;
}

export interface RecitationResult {
  accuracy: number;
  analysis: AnalyzedWord[];
  feedback: string;
}

export interface UserProgress {
  date: string;
  surahName: string;
  ayahNumber: number;
  accuracy: number;
}
