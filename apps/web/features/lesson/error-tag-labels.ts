import type { ErrorTag } from "@aleng/content";

export const ERROR_TAG_LABELS: Record<ErrorTag, string> = {
  ALB_ARTICLE_OMISSION: "Mungon nyja (a / an / the)",
  ALB_ARTICLE_MISUSE: "Përdorim i gabuar i nyjës",
  ALB_SUBJECT_DROP: "Mos e hiq përemrin vetor (I / it)",
  ALB_DO_SUPPORT: "Kujdes me do / does te pyetjet & mohimet",
  ALB_DOUBLE_NEGATION: "Shmang mohimin e dyfishtë",
  ALB_PRESENT_PERFECT: "Present Perfect vs Past Simple",
  ALB_WORD_ORDER: "Rendi i fjalëve (SVO)",
  ALB_ADJ_POSITION: "Mbiemri vjen para emrit",
  ALB_GENDER_PRONOUN: "Sendet marrin 'it', jo 'he/she'",
  ALB_UNCOUNTABLE: "Emër i panumërueshëm (pa -s)",
  ALB_PREPOSITION: "Kujdes parafjalën (in / on / at)",
  ALB_MAKE_DO: "Dallimi make vs do",
  ALB_SAY_TELL: "Dallimi say vs tell",
  ALB_FALSE_FRIEND: "False friend (fjalë mashtruese)",
  ALB_3RD_PERSON_S: "Kujdes -s në vetën e 3-të njëjës",
  ALB_SPELLING_PRONUNCIATION: "Shqiptimi ≠ shkrimi",
  ALB_V_FOR_W: "Tingulli /w/ kundrejt /v/",
  ALB_TH_SPELLING: "Shqiptimi i 'th' (/θ/ ose /ð/)",
  ALB_SHORT_LONG_VOWEL: "Zanore e shkurtër vs e gjatë",
  ALB_AE_VOWEL: "Zanorja /æ/ (si te 'cat')",
};

export function getErrorTagLabel(tag: string): string {
  return ERROR_TAG_LABELS[tag as ErrorTag] ?? tag;
}
