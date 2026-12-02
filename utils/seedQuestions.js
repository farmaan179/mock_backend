const Question = require('../models/Question');

const SAMPLE_NEET_QUESTIONS = [
  // ================= NEET 2026 Exam Paper (12 Questions) =================
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Physics',
    chapter: 'Electrostatics',
    questionText:
      'Two point charges +4 μC and +1 μC are separated by a distance of 6 cm in air. At what distance from the +4 μC charge on the line joining them is the net electric field zero?',
    options: ['2 cm', '3 cm', '4 cm', '5 cm'],
    correctOption: 2,
    explanation:
      'For the net electric field to be zero between two like charges, E1 = E2 => k(4)/x^2 = k(1)/(6 - x)^2. Taking square root gives 2/x = 1/(6 - x), so 12 - 2x = x, giving x = 4 cm from the +4 μC charge.',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Physics',
    chapter: 'Current Electricity',
    questionText:
      'A copper wire of resistance R is stretched to double its original length without changing its volume. What will be its new resistance?',
    options: ['R / 2', '2R', '4R', '8R'],
    correctOption: 2,
    explanation:
      'Since volume V = A * L remains constant, doubling the length (L\' = 2L) halves the cross-sectional area (A\' = A/2). Resistance R\' = ρ(2L)/(A/2) = 4(ρL/A) = 4R.',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Physics',
    chapter: 'Ray Optics and Optical Instruments',
    questionText:
      'A convex lens of focal length 20 cm is placed in contact with a concave lens of focal length 40 cm. What is the power of the combination?',
    options: ['+2.5 D', '-2.5 D', '+7.5 D', '+1.5 D'],
    correctOption: 0,
    explanation:
      'Power P1 = 100/20 = +5 D and P2 = -100/40 = -2.5 D. Net power P = P1 + P2 = +5 - 2.5 = +2.5 D.',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Chemistry',
    chapter: 'Chemical Bonding and Molecular Structure',
    questionText:
      'Which of the following molecules has a trigonal bipyramidal geometry according to VSEPR theory?',
    options: ['SF6', 'PCl5', 'NH3', 'BF3'],
    correctOption: 1,
    explanation:
      'In PCl5, phosphorus has 5 valence electrons and forms 5 sigma bonds with Cl atoms with 0 lone pairs (sp3d hybridization), resulting in trigonal bipyramidal geometry.',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Chemistry',
    chapter: 'Thermodynamics',
    questionText:
      'For a reaction to be spontaneous at all temperatures, what should be the signs of ΔH and ΔS?',
    options: [
      'ΔH > 0 and ΔS < 0',
      'ΔH < 0 and ΔS < 0',
      'ΔH < 0 and ΔS > 0',
      'ΔH > 0 and ΔS > 0',
    ],
    correctOption: 2,
    explanation:
      'From Gibbs free energy equation ΔG = ΔH - TΔS, ΔG is always negative (spontaneous at all temperatures T > 0) when ΔH < 0 (exothermic) and ΔS > 0 (increase in entropy).',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Chemistry',
    chapter: 'Equilibrium',
    questionText:
      'What is the pH of a 10^-3 M aqueous solution of HCl at 25°C?',
    options: ['1', '2', '3', '11'],
    correctOption: 2,
    explanation:
      'HCl is a strong monoprotic acid and dissociates completely, so [H+] = 10^-3 M. Therefore pH = -log10(10^-3) = 3.',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Botany',
    chapter: 'Cell: The Unit of Life',
    questionText:
      'Which cell organelle is known as the site of aerobic respiration and ATP synthesis in eukaryotic cells?',
    options: [
      'Golgi apparatus',
      'Mitochondria',
      'Lysosome',
      'Peroxisome',
    ],
    correctOption: 1,
    explanation:
      'Mitochondria are the sites of aerobic respiration (Krebs cycle and oxidative phosphorylation), producing cellular energy in the form of ATP.',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Botany',
    chapter: 'Photosynthesis in Higher Plants',
    questionText:
      'In C4 plants, the primary CO2 acceptor in mesophyll cells is:',
    options: [
      'Ribulose-1,5-bisphosphate (RuBP)',
      'Phosphoenolpyruvate (PEP)',
      '3-Phosphoglyceric acid (3-PGA)',
      'Oxaloacetic acid (OAA)',
    ],
    correctOption: 1,
    explanation:
      'In C4 plants (Hatch and Slack pathway), the primary CO2 acceptor in mesophyll cells is a 3-carbon molecule called Phosphoenolpyruvate (PEP), catalyzed by PEP carboxylase to form OAA.',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Botany',
    chapter: 'Molecular Basis of Inheritance',
    questionText:
      'Which enzyme is responsible for synthesizing RNA from a DNA template during transcription in prokaryotes?',
    options: [
      'DNA polymerase I',
      'DNA ligase',
      'DNA-dependent RNA polymerase',
      'Reverse transcriptase',
    ],
    correctOption: 2,
    explanation:
      'In prokaryotes, a single DNA-dependent RNA polymerase catalyzes the transcription of all types of RNA (mRNA, tRNA, and rRNA) from the DNA template strand.',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Zoology',
    chapter: 'Breathing and Exchange of Gases',
    questionText:
      'What is the normal tidal volume (TV) in a healthy human adult during quiet breathing?',
    options: ['500 mL', '1100 mL', '2500 mL', '4500 mL'],
    correctOption: 0,
    explanation:
      'Tidal volume (TV) is the volume of air inspired or expired during a normal respiration, which is approximately 500 mL (6000 to 8000 mL per minute).',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Zoology',
    chapter: 'Body Fluids and Circulation',
    questionText:
      'Which component of the human heart conducting system is called the pacemaker?',
    options: [
      'Atrio-ventricular node (AVN)',
      'Bundle of His',
      'Sino-atrial node (SAN)',
      'Purkinje fibres',
    ],
    correctOption: 2,
    explanation:
      'The Sino-atrial node (SAN), located in the right upper corner of the right atrium, generates the maximum number of action potentials (70-75 min^-1) and initiates rhythmic contraction, hence is called the pacemaker.',
  },
  {
    testId: 'neet-2026',
    testTitle: 'NEET 2026 Exam Paper',
    category: 'NEET',
    subject: 'Zoology',
    chapter: 'Biotechnology: Principles and Processes',
    questionText:
      'Which restriction enzyme is commonly used to cleave DNA at the palindromic sequence 5\'-GAATTC-3\'?',
    options: ['Hind III', 'EcoRI', 'BamHI', 'PvuII'],
    correctOption: 1,
    explanation:
      'EcoRI (isolated from Escherichia coli RY13) recognizes the 6-base pair palindromic sequence 5\'-GAATTC-3\' and cuts between G and A to produce sticky ends.',
  },

  // ================= ReNEET 2026 Exam Paper (12 Questions) =================
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Physics',
    chapter: 'Laws of Motion',
    questionText:
      'A block of mass 5 kg rests on a rough horizontal surface with coefficient of static friction μs = 0.4. What minimum horizontal force is required to just start moving the block? (g = 10 m/s^2)',
    options: ['10 N', '20 N', '25 N', '50 N'],
    correctOption: 1,
    explanation:
      'Limiting friction f_max = μs * N = μs * m * g = 0.4 * 5 * 10 = 20 N. Thus, a minimum horizontal force of 20 N is needed to initiate motion.',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Physics',
    chapter: 'Gravitation',
    questionText:
      'At what height above the Earth\'s surface does the acceleration due to gravity drop to 25% of its value on the surface? (R = radius of Earth)',
    options: ['R / 2', 'R', '2R', '3R'],
    correctOption: 1,
    explanation:
      'g\' = g * [R / (R + h)]^2. Given g\' = g/4, so [R / (R + h)]^2 = 1/4 => R / (R + h) = 1/2 => R + h = 2R => h = R.',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Physics',
    chapter: 'Dual Nature of Radiation and Matter',
    questionText:
      'The de Broglie wavelength of an electron accelerated through a potential difference of 100 V is approximately:',
    options: ['1.227 Å', '2.45 Å', '0.61 Å', '12.27 Å'],
    correctOption: 0,
    explanation:
      'For an electron, de Broglie wavelength λ ≈ 12.27 / √V Å. Substituting V = 100 V gives λ ≈ 12.27 / 10 = 1.227 Å.',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Chemistry',
    chapter: 'Electrochemistry',
    questionText:
      'How many Faradays of electricity are required to deposit 1 mole of Al from molten Al2O3?',
    options: ['1 F', '2 F', '3 F', '6 F'],
    correctOption: 2,
    explanation:
      'The reduction half-reaction is Al3+ + 3e- -> Al(s). Since 3 moles of electrons are needed per mole of Al, 3 Faradays (3 F) of charge are required.',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Chemistry',
    chapter: 'Coordination Compounds',
    questionText:
      'What is the IUPAC name of [Co(NH3)6]Cl3?',
    options: [
      'Hexaamminecobalt(III) chloride',
      'Hexaamminecobalt(II) chloride',
      'Hexaaminecobaltate(III) chloride',
      'Trichloridohexaamminecobalt(III)',
    ],
    correctOption: 0,
    explanation:
      'NH3 is a neutral ammine ligand (6 ligands = hexaammine), and 3 Cl- counter-ions balance the +3 oxidation state of cobalt, so the name is Hexaamminecobalt(III) chloride.',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Chemistry',
    chapter: 'Organic Chemistry: Basic Principles',
    questionText:
      'Which of the following carbocations is the most stable?',
    options: [
      'CH3+ (Methyl)',
      'CH3CH2+ (Primary)',
      '(CH3)2CH+ (Secondary)',
      '(CH3)3C+ (Tertiary)',
    ],
    correctOption: 3,
    explanation:
      'The tertiary butyl carbocation (CH3)3C+ is stabilized by nine hyperconjugable α-hydrogens and the +I (inductive) effect of three methyl groups, making it the most stable among the given options.',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Botany',
    chapter: 'Cell Cycle and Cell Division',
    questionText:
      'During which stage of Meiosis I does crossing over between non-sister chromatids of homologous chromosomes occur?',
    options: ['Leptotene', 'Zygotene', 'Pachytene', 'Diplotene'],
    correctOption: 2,
    explanation:
      'Crossing over (exchange of genetic material between non-sister chromatids of homologous chromosomes) takes place during the Pachytene stage of Prophase I, mediated by the enzyme recombinase.',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Botany',
    chapter: 'Principles of Inheritance and Variation',
    questionText:
      'In a monohybrid cross between two heterozygous tall pea plants (Tt × Tt), what is the expected genotypic ratio in the F2 generation?',
    options: ['3 : 1', '1 : 2 : 1', '9 : 3 : 3 : 1', '1 : 1'],
    correctOption: 1,
    explanation:
      'Crossing Tt × Tt produces TT (25%), Tt (50%), and tt (25%), giving a genotypic ratio of 1 TT : 2 Tt : 1 tt (1 : 2 : 1), while the phenotypic ratio is 3 : 1.',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Botany',
    chapter: 'Ecosystem',
    questionText:
      'According to Lindeman\'s 10% law, if producers fix 10,000 J of energy, how much energy is available to secondary consumers?',
    options: ['1000 J', '100 J', '10 J', '1 J'],
    correctOption: 1,
    explanation:
      'Only about 10% of energy is transferred to each successive trophic level: Producers (10,000 J) -> Primary consumers (1,000 J) -> Secondary consumers (100 J).',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Zoology',
    chapter: 'Human Reproduction',
    questionText:
      'Which hormone surge triggers ovulation during the menstrual cycle?',
    options: [
      'Progesterone',
      'Luteinizing Hormone (LH)',
      'Oxytocin',
      'Prolactin',
    ],
    correctOption: 1,
    explanation:
      'Rapid secretion of Luteinizing Hormone (LH) leading to its maximum level during the mid-cycle (around day 14), called the LH surge, induces rupture of the Graafian follicle and release of the ovum (ovulation).',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Zoology',
    chapter: 'Neural Control and Coordination',
    questionText:
      'During depolarization of a resting axonal membrane, which ion rapidly enters the axoplasm?',
    options: ['K+ ions', 'Na+ ions', 'Cl- ions', 'Ca2+ ions'],
    correctOption: 1,
    explanation:
      'When a stimulus is applied at a site on the polarized membrane, voltage-gated Na+ channels open and the membrane becomes freely permeable to Na+, leading to rapid influx of Na+ and depolarization.',
  },
  {
    testId: 'reneet-2026',
    testTitle: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    subject: 'Zoology',
    chapter: 'Animal Kingdom',
    questionText:
      'Presence of a water vascular system is the most distinctive feature of which phylum?',
    options: ['Porifera', 'Mollusca', 'Echinodermata', 'Coelenterata'],
    correctOption: 2,
    explanation:
      'Echinoderms (Phylum Echinodermata) possess a unique water vascular system which helps in locomotion, capture and transport of food, and respiration.',
  },
];

const seedQuestionsIfEmpty = async ({ force = false } = {}) => {
  const existingCount = await Question.countDocuments();
  if (existingCount > 0 && !force) {
    return { seeded: false, count: existingCount };
  }

  if (existingCount === 0) {
    const inserted = await Question.insertMany(SAMPLE_NEET_QUESTIONS);
    console.log(`Seeded ${inserted.length} sample NEET questions.`);
    return { seeded: true, count: inserted.length };
  }

  return { seeded: false, count: existingCount };
};

module.exports = {
  SAMPLE_NEET_QUESTIONS,
  seedQuestionsIfEmpty,
};

