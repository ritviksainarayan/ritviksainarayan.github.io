// Publication metadata and a saved fallback for the daily Google Scholar feed.
// Figure pages refer to the specified arXiv revisions. Dates use journal issues.
// count is from Google Scholar. verifiedCount is an independently checked total.
// Keep Scholar cluster IDs as strings to preserve all digits.
const researchTopics = [
  {
    "id": "tides",
    "name": "Tides & Migration",
    "papers": [
      {
        "id": "toi-5882",
        "subject": "TOI-5882",
        "title": "The Tale of a Hungry Subgiant and Its Brown Dwarf: Interior Radiative Damping Dominates the Tidal Evolution of TOI-5882",
        "authors": [
          "Ritvik Sai Narayan",
          "Melinda Soares-Furtado",
          "Richard H. D. Townsend"
        ],
        "journal": "The Astrophysical Journal Letters",
        "arxiv": "2605.04141v2",
        "doi": "10.3847/2041-8213/ae7e89",
        "question": "Which tidal dissipation mechanism sets the engulfment timescale of the brown dwarf TOI‑5882 b as its host evolves off the main sequence?",
        "result": "Radiative damping of internal gravity waves in the subgiant drives the brown dwarf’s inspiral. Compared with classical equilibrium-tide models, our coupled MESA and GYRE-tides models shorten the predicted engulfment timescale by a factor of 2–6, or ≈25–110 Myr.",
        "figure": 1,
        "page": 5,
        "width": 1800,
        "height": 1024,
        "caption": "Models with radiative damping reach Roche-lobe overflow in ≈22–30 Myr, versus ≈58–130 Myr for equilibrium tides.",
        "alt": "The stellar evolutionary track at left and orbital period decay at right. The cyan and magenta curves reach Roche-lobe overflow before the green and gold curves.",
        "date": "2026-07",
        "volume": "1005, L35",
        "summary": "We couple the binary evolution of TOI‑5882 to the subgiant’s linear tidal response. Classical equilibrium tides underestimate the rate of change of the star’s angular momentum by orders of magnitude. Nonresonant dissipation of internal gravity waves drives the early inspiral. Resonance crossings dominate as the subgiant approaches Roche-lobe overflow.",
        "citations": {
          "count": 3,
          "verifiedCount": 4,
          "updated": "2026-12-24"
        },
        "scholarCluster": "12841144354699666887"
      },
      {
        "id": "exomoons",
        "subject": "Exomoonlight Sonata",
        "title": "Exomoonlight Sonata: On the Fate of Exomoons Around Migrating White Dwarf Planets",
        "authors": [
          "Ritvik Sai Narayan",
          "Joseph R. Livesey",
          "Juliette Becker"
        ],
        "journal": "arXiv e-prints",
        "arxiv": "2610.27484v1",
        "question": "Can exomoons survive the high-eccentricity migration of giant planets around white dwarfs?",
        "result": "For a pseudosynchronously rotating planet, the corotation radius exceeds the Hill radius at pericenter. All bound moons therefore migrate inward. Rapid tidal decay at small separations and strong pericenter perturbations at large separations make survival unlikely.",
        "figure": 3,
        "page": 8,
        "width": 1920,
        "height": 804,
        "caption": "Below the black contour, the satellite’s tidal decay timescale is shorter than the planet’s migration timescale.",
        "alt": "Migration timescale ratios across three stages of circularization. Black contours mark equal timescales and cyan curves locate evection resonance.",
        "date": "2026-10",
        "summary": "We model a hierarchical white dwarf–planet–moon system after excitation of the planetary eccentricity. We compare the tidal migration timescales of the inner and outer orbits and derive the conditions for evection resonance. At separations where tidal decay is slow, the work done by the white dwarf near pericenter can approach the moon’s orbital binding energy.",
        "citations": {
          "count": 0,
          "updated": "2026-12-24"
        },
        "scholarCluster": "14949153967511430050"
      }
    ]
  },
  {
    "id": "planets",
    "name": "Young Planets",
    "papers": [
      {
        "id": "rosette",
        "subject": "Rosette Nebula",
        "title": "Twinkle Twinkle Little Star, Roman Sees Where You Are: Predicting Exoplanet Transit Yields in the Rosette Nebula with the Nancy Grace Roman Space Telescope",
        "authors": [
          "Ritvik Sai Narayan",
          "Melinda Soares-Furtado",
          "Mary Anne Limbach",
          "Nishanth Ramanujam",
          "Andrew Vanderburg",
          "Johanna M. Vos"
        ],
        "journal": "The Astronomical Journal",
        "arxiv": "2510.23708v2",
        "doi": "10.3847/1538-3881/ae547d",
        "question": "How does the observing baseline affect Roman’s sensitivity to transiting planets in the ≈10 Myr Rosette Nebula?",
        "result": "Our injection–recovery simulations predict 33 ± 9 detections in 30 days and 29 ± 8 in 14 days. Planets with radii of 1–2 R⊕ and periods ≲8 days dominate both samples. The longer baseline primarily improves sensitivity to longer-period planets around FGK stars.",
        "figure": 8,
        "page": 15,
        "width": 1560,
        "height": 1034,
        "caption": "A simulated 30-day Roman survey in host mass and semimajor axis. Marker size scales with planet radius.",
        "alt": "Simulated detections around M dwarfs in red and FGK stars in yellow, with the terrestrial solar system planets and TRAPPIST-1 for comparison.",
        "date": "2026-05",
        "volume": "171, 282",
        "summary": "We use the Roman Exposure Time Calculator to estimate the photometric precision achievable for Rosette members. Monte Carlo simulations incorporate nebular extinction and the intrinsic variability of young stars. Most simulated detections around M dwarfs require only two weeks of monitoring, providing a way to probe planetary radii and migration at an early evolutionary stage.",
        "citations": {
          "count": 2,
          "verifiedCount": 3,
          "updated": "2026-12-24"
        },
        "scholarCluster": "16598133306937084460"
      },
      {
        "id": "gj-523b",
        "subject": "GJ 523 b",
        "title": "GJ 523 b is a Massive, 220 Myr–old Mega-Earth, Likely on a Polar Orbit",
        "authors": [
          "Maxwell A. Kroft",
          "Thomas G. Beatty",
          "Joseph M. Salzer",
          "Claire Zwicker",
          "Anastasia Triantafillides",
          "Juliette Becker",
          "Melinda Soares-Furtado",
          "Jessi Cisewski-Kehe",
          "Jack J. Lissauer",
          "Tara Fetherolf",
          "Tayt S. Armitage",
          "Joseph R. Livesey",
          "Ritvik Sai Narayan",
          "Susanna Widicus Weaver",
          "Ke Zhang",
          "Allyson Bieryla",
          "David R. Ciardi",
          "Catherine A. Clark",
          "Miranda Felsmann",
          "Rachel B. Fernandes",
          "Steve B. Howell",
          "Michael B. Lund"
        ],
        "journal": "The Astronomical Journal",
        "arxiv": "2603.24682v2",
        "doi": "10.3847/1538-3881/aec6a3",
        "question": "What constraints do the bulk density and spin–orbit geometry of GJ 523 b place on its formation?",
        "result": "Our joint NEID and TESS analysis yields a mass of 23.5 ± 3.3 M⊕ and a radius of 2.56 ± 0.14 R⊕. The inferred density of 7.7 ± 1.8 g cm⁻³ implies a low atmospheric mass fraction. A minimum obliquity of 70.0° ± 5.5° favors a nearly polar orbit.",
        "figure": 13,
        "page": 15,
        "width": 1600,
        "height": 914,
        "caption": "GJ 523 b (red) in the mass–radius plane, compared with model curves for different interior and envelope compositions.",
        "alt": "Measured mass and radius of GJ 523 b with uncertainties, overlaid on confirmed exoplanets and three mass–radius relations.",
        "date": "2027-01",
        "volume": "173, 29",
        "summary": "We combine radial velocities and transit photometry to characterize GJ 523 b, a sub-Neptune on a 17.75-day orbit. Gyrochronology of the host and comoving stars gives an age of 219 ± 81 Myr. The stellar rotation period, projected rotation velocity and radius constrain the stellar inclination. The combination of high density, youth and large obliquity challenges standard formation scenarios.",
        "citations": {
          "count": 2,
          "verifiedCount": 4,
          "updated": "2026-12-24"
        },
        "scholarCluster": "6837159643729933715"
      }
    ]
  },
  {
    "id": "stars",
    "name": "Stars & Clusters",
    "papers": [
      {
        "id": "ngc-188",
        "subject": "NGC 188",
        "title": "WIYN Open Cluster Study. XCVII. An Extended Radial-velocity Survey and Spectroscopic Binary Orbits in the Open Cluster NGC 188",
        "authors": [
          "Ritvik Sai Narayan",
          "Evan Linck",
          "Robert D. Mathieu",
          "Aaron M. Geller"
        ],
        "journal": "The Astronomical Journal",
        "arxiv": "2509.12315v2",
        "doi": "10.3847/1538-3881/ae2d14",
        "question": [
          "How common are binaries among main-sequence stars in NGC 188?",
          "How do the orbital periods of red giant binaries compare with those of main-sequence binaries?",
          "Could mass transfer from red giants produce blue stragglers and blue lurkers?"
        ],
        "result": [
          "With nearly three decades of WIYN and APOGEE‑2 radial velocities, we derived 35 new single-lined spectroscopic binary orbits. The completeness-corrected main-sequence binary frequency is (33.1 ± 3.8)% for P < 10⁴ days.",
          "We find a deficit of short-period red giant binaries. The shortest observed orbital period increases as the primary expands.",
          "This deficit is consistent with mass transfer producing some of the cluster’s blue stragglers and blue lurkers. A nearly circular 940-day orbit and an ultraviolet excess make WOCS 3953 a blue lurker candidate."
        ],
        "figure": 8,
        "page": 20,
        "width": 1080,
        "height": 1080,
        "caption": "Orbital period versus primary surface gravity in NGC 188. The dashed line marks the onset of Roche-lobe overflow for equal-mass binaries.",
        "alt": "The minimum orbital period rises as surface gravity decreases from main-sequence stars (yellow) to subgiants and red giants (red). Blue marks asymptotic giants. Triangles indicate lower limits on orbital period.",
        "date": "2026-02",
        "volume": "171, 102",
        "summary": "We combine WIYN and APOGEE-2 radial velocities with Gaia DR3 astrometry to reassess membership and orbital properties in this 6.4 ± 0.2 Gyr open cluster. The extended time series nearly doubles the previous survey baseline. The deficit of short-period giant binaries suggests that mass transfer may have produced some of the cluster’s blue stragglers and blue lurkers.",
        "citations": {
          "count": 10,
          "updated": "2026-12-24"
        },
        "scholarCluster": "11074937957698031041"
      },
      {
        "id": "kelt-20",
        "subject": "KELT-20",
        "title": "TESS Hunt for Young and Maturing Exoplanets (THYME). XIV. A Comoving-based Age Constraint for KELT-20",
        "authors": [
          "Adam Distler",
          "Melinda Soares-Furtado",
          "Andrew W. Mann",
          "Adam L. Kraus",
          "Jonathan Gagné",
          "Juliette Becker",
          "Ritvik Sai Narayan",
          "Max Clark",
          "Andrew Vanderburg",
          "Joseph E. Rodriguez",
          "Laura K. Rogers",
          "Ronan Kerr"
        ],
        "journal": "The Astronomical Journal",
        "arxiv": "2603.01313v1",
        "doi": "10.3847/1538-3881/ae4c48",
        "question": "How does the age of KELT‑20 constrain the migration timescale of its ultrahot Jupiter?",
        "result": "We identified 77 candidate comoving stars in Gaia DR3. Isochrone fitting, gyrochronology, photometric variability and stellar activity constrain the system’s age to 58 ± 5 Myr. KELT‑20 b had already reached its 3.5-day orbit by this age.",
        "figure": 2,
        "page": 4,
        "width": 960,
        "height": 1354,
        "caption": "The color–magnitude diagram alone favors a 59 Myr isochrone. Combining the age diagnostics yields 58 ± 5 Myr.",
        "alt": "KELT-20 is marked by a coral star on the color–magnitude diagram of its comoving association. The black line is the best-fitting isochrone.",
        "date": "2026-04",
        "volume": "171, 248",
        "summary": "Dating a young A star directly is difficult because its position on the main sequence changes slowly. We use stars sharing KELT‑20’s space motion as independent age tracers. Radial velocities allow a full three-dimensional kinematic assessment for 19 candidates. The resulting age places an upper bound on the time available for orbital migration.",
        "citations": {
          "count": 7,
          "updated": "2026-12-24"
        },
        "scholarCluster": "13723815009768569698"
      },
      {
        "id": "ursa-major",
        "subject": "Ursa Major",
        "title": "A Multimethod Age Determination for the Ursa Major Moving Group",
        "authors": [
          "Julia Sheffler",
          "Max Clark",
          "Melinda Soares-Furtado",
          "Adam Distler",
          "Ritvik Sai Narayan",
          "Jenna Karcheski",
          "Kenneth Nordsieck"
        ],
        "journal": "The Astronomical Journal",
        "arxiv": "2601.08985v1",
        "doi": "10.3847/1538-3881/ae38be",
        "question": "Do independent stellar age diagnostics identify a coeval population in the Ursa Major moving group?",
        "result": "Among 1,172 kinematic candidates within 100 pc, lithium equivalent widths, gyrochronology and photometric variability yield a joint age of 418{+32/−34} Myr for the dominant population, despite contamination by field stars.",
        "figure": 8,
        "page": 12,
        "width": 1500,
        "height": 750,
        "caption": "The joint posterior (black) combines lithium, rotation and photometric variability constraints.",
        "alt": "The three individual age distributions overlap near 400 Myr. The joint posterior peaks near 418 Myr.",
        "date": "2026-03",
        "volume": "171, 143",
        "summary": "Previous age estimates for the Ursa Major moving group span 200 Myr to 1 Gyr. We select candidates using Gaia DR3 space motions and compare lithium depletion, stellar rotation and photometric variability. The three age distributions overlap, providing an age benchmark for the evolution of stellar activity and for planetary systems such as HD 63433.",
        "citations": {
          "count": 0,
          "updated": "2026-12-24"
        },
        "scholarCluster": "10599950082843269667"
      }
    ]
  }
];

if (typeof module !== "undefined") module.exports = researchTopics;
