import { describe, expect, it } from "vitest"

import {
  type Accommodations,
  analyzeCommissionDecision,
  analyzeStudentDecisions,
  getDistinctDecisions,
  getStudentAccommodationsToShow,
  hasAccommodations,
  NO_ACCOMMODATIONS,
  THIRD_TIME_PERCENT,
} from "@/areas/deferred-exams/shared/utils/commission-decision"

// Sentences taken from real commission decisions
const THIRD_TIME =
  "Tiers temps supplémentaire pour les examens écrits et pour la préparation des examens oraux lors des épreuves durant le semestre et de session. Cet aménagement ne concerne pas les projets, exercices et rapports dont les dates de remise durant le semestre sont communiquées en avance par les enseignants aux étudiants. Dans ces cas, du temps/délai supplémentaire n'est pas autorisé."
const TABLET =
  "TABLETTE: Utilisation d'une tablette (avec clavier, stylet et logiciel Notability) pour autant que l'étudiant.e confirme le besoin à l'enseignant.e par e-mail au minimum 6 jours ouvrables avant l'épreuve."
const BREAKS =
  "Possibilité de sortir de la salle pour faire des pauses (dans la limite du tiers temps)."
const EAR_PROTECTION =
  "Possibilité de porter des protections auditives (dispositif non électronique)."
const QUIET_PLACE = "Placer l'étudiant dans un endroit calme de la salle."

function known(accommodations: Partial<Accommodations>) {
  return {
    status: "known",
    accommodations: { ...NO_ACCOMMODATIONS, ...accommodations },
  }
}

describe("analyzeCommissionDecision", () => {
  it("reads the extra third time for written exams", () => {
    expect(analyzeCommissionDecision(THIRD_TIME)).toEqual(
      known({ extraTimePercent: THIRD_TIME_PERCENT }),
    )
  })

  it("reads the variants of the extra third time", () => {
    const variants = [
      "Tiers temps supplémentaire pour les examens écrits lors des épreuves durant le semestre et de session.",
      "Tiers temps supplémentaire pour les examens écrits et oraux (préparation et passage) lors des épreuves durant le semestre et de session.",
      "Tiers temps supplémentaire pour les examens écrits et le passage des examens oraux lors des épreuves durant le semestre et de session.",
    ]

    for (const variant of variants) {
      expect(analyzeCommissionDecision(variant)).toEqual(
        known({ extraTimePercent: THIRD_TIME_PERCENT }),
      )
    }
  })

  it("reads the tablet", () => {
    expect(analyzeCommissionDecision(`${TABLET} ${THIRD_TIME}`)).toEqual(
      known({ extraTimePercent: THIRD_TIME_PERCENT, tablet: true }),
    )
  })

  it("reads the breaks within the third time", () => {
    const variants = [
      BREAKS,
      "Possibilité de sortir de la salle pour prendre des pauses (dans la limite d'un tiers temps).",
      "Possibilité de sortir de la salle pour faire des pauses (dans la limite du tiers-temps).",
      "Possibilité de prendre des pauses (dans la limite du tiers temps).",
    ]

    for (const variant of variants) {
      expect(analyzeCommissionDecision(`${THIRD_TIME} ${variant}`)).toEqual(
        known({
          extraTimePercent: THIRD_TIME_PERCENT,
          breaksCapPercent: THIRD_TIME_PERCENT,
        }),
      )
    }
  })

  it("reads the compensation of the stopped time as breaks", () => {
    const text =
      "« LORS DES EXAMENS: Possibilité de prendre le matériel nécessaire pour contrôler et ajuster la glycémie. En cas de crise d'hyper ou d'hypoglycémie, il sera possible de compenser le temps d'arrêt nécessaires pour passer aux toilettes, s'injecter de l'insuline, se resucrer et récupérer. Si l'étudiant va aux toilettes en dehors d'une crise, il n'y aura pas de compensation de temps. Dès que l'étudiant est apte à reprendre, le temps reprend et il sera possible de compenser le temps d'arrêt en fin d'examen (dans la limite d'un tiers-temps). Le temps supplémentaire octroyé par examen ne pourra pas dépasser le tiers temps. »"

    expect(analyzeCommissionDecision(text)).toEqual(
      known({ breaksCapPercent: THIRD_TIME_PERCENT }),
    )
  })

  it("accepts a break whose cap is given in another sentence", () => {
    const text =
      "En cas de douleur, l'étudiant a la possibilité de sortir de la salle pour prendre des pauses. Il sera possible de compenser le temps de pause en fin d'examen (dans la limite d'un tiers-temps)."

    expect(analyzeCommissionDecision(text)).toEqual(
      known({ breaksCapPercent: THIRD_TIME_PERCENT }),
    )
  })

  it("reads a cap given as a percentage", () => {
    expect(
      analyzeCommissionDecision(
        "Possibilité de prendre des pauses (dans la limite de 20 %).",
      ),
    ).toEqual(known({ breaksCapPercent: 20 }))
  })

  it("reads the end date of the accommodations", () => {
    expect(
      analyzeCommissionDecision(
        `${THIRD_TIME} Cet aménagement est valable jusqu'au 20 juillet 2026.`,
      ),
    ).toEqual(
      known({ extraTimePercent: THIRD_TIME_PERCENT, validUntil: "2026-07-20" }),
    )
    expect(
      analyzeCommissionDecision(
        `${THIRD_TIME} Cet aménagement est valable jusqu'au 1er août 2027.`,
      ),
    ).toEqual(
      known({ extraTimePercent: THIRD_TIME_PERCENT, validUntil: "2027-08-01" }),
    )
  })

  it("ignores the measures that are not about time or the tablet", () => {
    expect(
      analyzeCommissionDecision(
        `${THIRD_TIME} ${QUIET_PLACE} ${EAR_PROTECTION}`,
      ),
    ).toEqual(known({ extraTimePercent: THIRD_TIME_PERCENT }))
  })

  it("ignores the extended time of oral exams and the toilets without delay", () => {
    const text =
      "EXAMEN: Pour les épreuves orales, être placé en face de l'étudiant et bien articulé, répéter la question ou l'écrire, au besoin. Prévoir un temps de passage allongé de 33 %.[BR]Pour les épreuves écrites, possibilité de demander à l'enseignant de répéter la question.[BR]Possibilité de se rendre aux toilettes sans délai durant les examens."

    expect(analyzeCommissionDecision(text)).toEqual(known({}))
  })

  it("gives no accommodation when the text gives none", () => {
    expect(
      analyzeCommissionDecision(`${QUIET_PLACE} ${EAR_PROTECTION}`),
    ).toEqual(known({}))
    expect(analyzeCommissionDecision("")).toEqual(known({}))
  })

  it("reads apostrophes and spaces written differently", () => {
    expect(
      analyzeCommissionDecision(
        "Tiers  temps supplémentaire pour les examens\nécrits. Possibilité de prendre des pauses (dans la limite d’un tiers temps).",
      ),
    ).toEqual(
      known({
        extraTimePercent: THIRD_TIME_PERCENT,
        breaksCapPercent: THIRD_TIME_PERCENT,
      }),
    )
  })

  describe("unknown", () => {
    it("when breaks are taken out of the exam time", () => {
      const text =
        "Possibilité de sortir de la salle pour prendre des pauses et se prodiguer des soins. Le temps de pause sera décompté du temps d'examen. Il sera possible de compenser le temps d'arrêt en fin d'examen dans la limite d'un tiers temps."

      expect(analyzeCommissionDecision(text)).toEqual({ status: "unknown" })
    })

    it("when breaks have no cap", () => {
      expect(
        analyzeCommissionDecision(
          "En cas de douleur, l'étudiant a la possibilité de sortir de la salle pour prendre des pauses.",
        ),
      ).toEqual({ status: "unknown" })
    })

    it("when two different caps are given", () => {
      expect(
        analyzeCommissionDecision(
          "Possibilité de prendre des pauses (dans la limite de 20 %). Le temps supplémentaire octroyé par examen ne pourra pas dépasser le tiers temps.",
        ),
      ).toEqual({ status: "unknown" })
    })

    it("when the extra time is not a known formula", () => {
      const variants = [
        "20 % de temps supplémentaire pour les examens écrits.",
        "Temps supplémentaire de 15 minutes par heure d'examen.",
        "Tiers temps supplémentaire pour les examens oraux.",
      ]

      for (const variant of variants) {
        expect(analyzeCommissionDecision(variant)).toEqual({
          status: "unknown",
        })
      }
    })

    it("when a device is not a known formula", () => {
      const variants = [
        "Utilisation d'un ordinateur portable pour les examens écrits.",
        "Possibilité d'utiliser une tablette sans connexion.",
      ]

      for (const variant of variants) {
        expect(analyzeCommissionDecision(variant)).toEqual({
          status: "unknown",
        })
      }
    })

    it("when the end date cannot be read", () => {
      expect(
        analyzeCommissionDecision(
          `${THIRD_TIME} Cet aménagement est valable jusqu'à la fin du semestre.`,
        ),
      ).toEqual({ status: "unknown" })
      expect(
        analyzeCommissionDecision(
          `${THIRD_TIME} Cet aménagement est valable jusqu'au 20 juilet 2026.`,
        ),
      ).toEqual({ status: "unknown" })
    })
  })
})

describe("hasAccommodations", () => {
  it("is true when at least one measure is given", () => {
    expect(
      hasAccommodations({ ...NO_ACCOMMODATIONS, extraTimePercent: 33.33 }),
    ).toBe(true)
    expect(
      hasAccommodations({ ...NO_ACCOMMODATIONS, breaksCapPercent: 33.33 }),
    ).toBe(true)
    expect(hasAccommodations({ ...NO_ACCOMMODATIONS, tablet: true })).toBe(true)
  })

  it("is false when no measure is given, even with an end date", () => {
    expect(hasAccommodations(NO_ACCOMMODATIONS)).toBe(false)
    expect(
      hasAccommodations({ ...NO_ACCOMMODATIONS, validUntil: "2026-07-20" }),
    ).toBe(false)
  })
})

describe("getDistinctDecisions", () => {
  it("keeps each decision once and drops the empty cells", () => {
    expect(
      getDistinctDecisions([THIRD_TIME, null, "  ", THIRD_TIME, TABLET]),
    ).toEqual([THIRD_TIME, TABLET])
  })

  it("counts as one the texts that differ only by spaces or apostrophes", () => {
    expect(
      getDistinctDecisions([
        `${QUIET_PLACE} `,
        "Placer l’étudiant dans  un endroit calme de la salle.",
      ]),
    ).toEqual([QUIET_PLACE])
  })
})

describe("analyzeStudentDecisions", () => {
  it("analyzes the decision repeated on each exam of the student", () => {
    expect(analyzeStudentDecisions([THIRD_TIME, `${THIRD_TIME} `])).toEqual(
      known({ extraTimePercent: THIRD_TIME_PERCENT }),
    )
  })

  it("gives no accommodation when the student has no decision", () => {
    expect(analyzeStudentDecisions([])).toEqual(known({}))
    expect(analyzeStudentDecisions([null, ""])).toEqual(known({}))
  })

  it("is unknown when the student has different decisions", () => {
    expect(analyzeStudentDecisions([THIRD_TIME, QUIET_PLACE])).toEqual({
      status: "unknown",
    })
  })
})

describe("getStudentAccommodationsToShow", () => {
  const TODAY = "2026-12-03"
  const known = (accommodations: Accommodations) =>
    ({ status: "known", accommodations }) as const

  it("shows the known rights", () => {
    const accommodations = {
      ...NO_ACCOMMODATIONS,
      extraTimePercent: THIRD_TIME_PERCENT,
      tablet: true,
    }

    expect(getStudentAccommodationsToShow(known(accommodations), TODAY)).toBe(
      accommodations,
    )
  })

  it("shows rights valid until today included", () => {
    const accommodations = {
      ...NO_ACCOMMODATIONS,
      tablet: true,
      validUntil: TODAY,
    }

    expect(getStudentAccommodationsToShow(known(accommodations), TODAY)).toBe(
      accommodations,
    )
  })

  it("shows nothing for expired rights", () => {
    const accommodations = {
      ...NO_ACCOMMODATIONS,
      tablet: true,
      validUntil: "2026-12-02",
    }

    expect(
      getStudentAccommodationsToShow(known(accommodations), TODAY),
    ).toBeNull()
  })

  it("shows nothing without rights, unknown analysis or BO file", () => {
    expect(
      getStudentAccommodationsToShow(known(NO_ACCOMMODATIONS), TODAY),
    ).toBeNull()
    expect(
      getStudentAccommodationsToShow({ status: "unknown" }, TODAY),
    ).toBeNull()
    expect(getStudentAccommodationsToShow(null, TODAY)).toBeNull()
  })
})
