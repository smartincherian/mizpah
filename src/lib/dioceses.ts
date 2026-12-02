import type { Rite } from "./constants";

/**
 * Catholic dioceses in Kerala, by Church sui iuris. Offered as suggestions in the
 * church form (people can still type any other diocese, e.g. outside Kerala).
 */
export const KERALA_DIOCESES: Partial<Record<Rite, string[]>> = {
  latin: [
    "Archdiocese of Thiruvananthapuram",
    "Archdiocese of Verapoly",
    "Archdiocese of Calicut",
    "Diocese of Alleppey",
    "Diocese of Cochin",
    "Diocese of Kannur",
    "Diocese of Kollam",
    "Diocese of Kottapuram",
    "Diocese of Neyyattinkara",
    "Diocese of Punalur",
    "Diocese of Sultanpet",
    "Diocese of Vijayapuram",
  ],
  syro_malabar: [
    "Archdiocese of Ernakulam–Angamaly",
    "Archdiocese of Changanacherry",
    "Archdiocese of Kottayam",
    "Archdiocese of Tellicherry",
    "Archdiocese of Thrissur",
    "Diocese of Idukki",
    "Diocese of Irinjalakuda",
    "Diocese of Kanjirappally",
    "Diocese of Kothamangalam",
    "Diocese of Mananthavady",
    "Diocese of Palai",
    "Diocese of Palghat",
    "Diocese of Thamarassery",
  ],
  syro_malankara: [
    "Major Archdiocese of Thiruvananthapuram",
    "Archdiocese of Tiruvalla",
    "Diocese of Bathery",
    "Diocese of Mavelikara",
    "Diocese of Muvattupuzha",
    "Diocese of Parassala",
    "Diocese of Pathanamthitta",
  ],
};

/** Rites whose churches share dioceses (the 1962 Missal is celebrated in Latin dioceses). */
export function dioceseRites(rite: Rite): Rite[] {
  return rite === "latin" || rite === "latin_tlm" ? ["latin", "latin_tlm"] : [rite];
}

export function knownDioceses(rite: Rite): string[] {
  return KERALA_DIOCESES[rite === "latin_tlm" ? "latin" : rite] ?? [];
}
