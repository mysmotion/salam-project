const fs = require('fs');
const path = require('path');
const TV_PRODUCT_DETAILS = require('./tvProductDetails');
const APPROVED_CATALOG_PRODUCT_DETAILS = require('./approvedCatalogProductDetails');
const APPROVED_REMAINING_PRODUCT_DETAILS = require('./approvedRemainingProductDetails');
const { PRODUCT_IMAGE_PATHS } = require('./productImagePaths');

const PRODUCT_IMAGE_DIRECTORY = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'frontend',
  'assets',
  'images',
  'products',
);

const VERIFIED_PRODUCT_DETAILS = Object.freeze({
  ...TV_PRODUCT_DETAILS,
  ...APPROVED_CATALOG_PRODUCT_DETAILS,
  ...APPROVED_REMAINING_PRODUCT_DETAILS,
  1: {
    expectedBrand: 'Toshiba',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur traîneau',
    name: 'Toshiba VC-CF22A — Aspirateur traîneau cyclonique',
    shortDescription: 'Aspirateur traîneau cyclonique filaire compact avec bac de 0,25 L, corps de 2,2 kg et câble de 5 m.',
    description: "Le Toshiba VC-CF22A est un aspirateur traîneau cyclonique filaire compact, conçu pour rester facile à déplacer avec son corps de 2,2 kg. Son bac de 0,25 L et ses éléments lavables simplifient l’entretien, tandis que son câble de 5 m convient au nettoyage quotidien. Il est fourni avec un suceur plat et une brosse d’entretien.",
    specifications: {
      Type: 'Aspirateur traîneau cyclonique filaire',
      'Capacité du bac': '0,25 L',
      "Puissance d’aspiration": '290 à environ 80 W',
      'Consommation électrique': '850 à environ 250 W',
      Filtration: 'Environ 99 % des particules de 0,5 μm ou plus',
      'Poids du corps': '2,2 kg',
      'Niveau sonore': '63 à environ 58 dB',
      'Longueur du câble': '5 m',
      'Dimensions (L × P × H)': '220 × 295 × 255 mm',
      'Accessoires inclus': 'Suceur plat et brosse d’entretien',
    },
    imageFilename: 'product_1.png',
    sourceUrl: 'https://www.toshiba-lifestyle.com/jp/vacuum_cleaners/vc-cf22a/spec/',
  },
  8: {
    expectedBrand: 'Brandt',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur traîneau',
    name: 'Brandt ASTAS3RMW — Aspirateur traîneau avec sac',
    shortDescription: 'Aspirateur traîneau avec sac de 3 L, filtre HEPA 13, cinq vitesses et rayon d’action de 12 m.',
    description: "Le Brandt ASTAS3RMW est un aspirateur traîneau avec sac de 3 L équipé d’un filtre HEPA 13. Ses cinq vitesses, son rayon d’action de 12 m et son tube télescopique permettent d’adapter le nettoyage aux différentes surfaces. La brosse parquet, le suceur et la brosse ronde complètent son équipement.",
    specifications: {
      Type: 'Aspirateur traîneau avec sac',
      'Capacité du sac': '3 L',
      Filtration: 'HEPA 13',
      'Puissance maximale': '800 W',
      "Puissance d’aspiration maximale": '190 AirW',
      'Niveaux de puissance': '5',
      'Niveau sonore': '69 dB',
      "Rayon d’action": '12 m',
      Tube: 'Télescopique',
      'Accessoires inclus': 'Sac, brosse ronde, brosse parquet et suceur',
    },
    imageFilename: 'product_8.png',
    sourceUrl: 'https://www.brandt.fr/traineau-avec-sac/1428--astas3rmw-3660767986893.html',
  },
  47: {
    expectedBrand: 'Whirlpool',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur balai',
    name: 'Whirlpool VS2511 — Aspirateur balai 2-en-1 sans fil',
    shortDescription: 'Aspirateur balai et à main 2-en-1 avec batterie lithium-ion 25,2 V, bac de 0,7 L et filtre HEPA 13 lavable.',
    description: "Le Whirlpool VS2511 réunit un aspirateur balai sans fil et un aspirateur à main amovible. Sa batterie lithium-ion de 25,2 V offre jusqu’à 50 minutes d’utilisation et son bac sans sac de 0,7 L se prête aux nettoyages prolongés. Le filtre HEPA 13 lavable et les cinq accessoires, dont une brosse UV pour literie, répondent à plusieurs usages domestiques.",
    specifications: {
      Type: 'Aspirateur balai et à main 2-en-1 sans fil',
      'Collecte de la poussière': 'Sans sac',
      Batterie: 'Lithium-ion 25,2 V',
      'Autonomie maximale': '50 min',
      'Temps de charge': '5 h',
      'Capacité du bac': '0,7 L',
      Filtration: 'HEPA 13 lavable',
      'Niveaux de puissance': '2',
      'Dimensions (H × L × P)': '1128 × 264 × 175 mm',
      'Accessoires inclus': 'Brosse UV pour literie, suceur long, brosse textile, flexible et brosse',
    },
    imageFilename: 'product_47.png',
    sourceUrl: 'https://www.whirlpool.com.hk/english/vs2511-2-in-1-handheld-stick-vacuum-cleaner',
  },
  53: {
    expectedBrand: 'Toshiba',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur balai',
    name: 'Toshiba VC-CLX73 — Aspirateur balai sans fil cyclonique',
    shortDescription: 'Aspirateur balai cyclonique sans filtre avec batterie amovible, charge d’environ 2,5 h et poids prêt à l’emploi de 1,7 kg.',
    description: "Le Toshiba VC-CLX73 est un aspirateur balai sans fil à système cyclonique sans filtre. Sa batterie lithium-ion amovible se recharge en environ 2,5 heures et fournit près de 35 minutes en mode standard avec la tête motorisée. Son poids de 1,7 kg prêt à l’emploi et son support facilitent son utilisation et son rangement.",
    specifications: {
      Type: 'Aspirateur balai sans fil cyclonique sans filtre',
      'Capacité du bac': '0,13 L',
      Batterie: 'Lithium-ion amovible',
      'Autonomie en mode standard': 'Environ 35 min avec la tête, 40 min sans la tête',
      'Autonomie en mode automatique': 'Environ 10 à 20 min',
      'Autonomie en mode fort': 'Environ 8 min',
      'Temps de charge': 'Environ 2,5 h',
      'Poids prêt à l’emploi': '1,7 kg',
      'Dimensions (L × P × H)': '229 × 180 × 1095 mm',
      'Accessoires inclus': 'Support, suceur plat, brosse ronde, accessoire 2-en-1 et brosse d’entretien',
    },
    imageFilename: 'product_53.png',
    sourceUrl: 'https://www.toshiba-lifestyle.com/jp/vacuum_cleaners/vc-clx73/spec/',
  },
  57: {
    expectedBrand: 'Whirlpool',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur balai',
    name: 'Whirlpool VS1405 — Aspirateur balai 2-en-1 sans fil',
    shortDescription: 'Aspirateur balai et à main sans sac avec batterie NiMH 14,4 V, bac de 0,4 L et filtre HEPA lavable.',
    description: "Le Whirlpool VS1405 se transforme d’aspirateur balai en aspirateur à main pour traiter les sols, les meubles et les recoins. Ce modèle sans sac associe un bac de 0,4 L à une filtration cyclonique et à un filtre HEPA lavable. Sa brosse rotative et ses deux accessoires accompagnent les tâches de nettoyage courantes.",
    specifications: {
      Type: 'Aspirateur balai et à main 2-en-1 sans fil',
      'Collecte de la poussière': 'Sans sac',
      Batterie: 'NiMH 14,4 V',
      'Capacité du bac': '0,4 L',
      Filtration: 'Cyclonique avec filtre HEPA lavable',
      Brosse: 'Brosse rotative',
      'Dimensions (H × L × P)': '1124,8 × 277,7 × 197 mm',
      'Accessoires inclus': 'Suceur plat et brosse/suceur 2-en-1',
    },
    imageFilename: 'product_57.png',
    sourceUrl: 'https://www.whirlpool.com.hk/english/vs1405-2-in-1-handheld-stick-vacuum-cleaner',
  },
  69: {
    expectedBrand: 'Samsung',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur traîneau',
    name: 'Samsung VC18M2120SB/SG — Aspirateur traîneau sans sac VC2100M',
    shortDescription: 'Aspirateur traîneau sans sac avec turbine anti-emmêlement Cyclone Force, bac de 1,5 L et rayon d’action de 9 m.',
    description: "Le Samsung VC18M2120SB/SG est un aspirateur traîneau sans sac de la gamme VC2100M. Sa turbine anti-emmêlement Cyclone Force limite l’enroulement des cheveux et poils tout en dirigeant les poussières vers le bac de 1,5 L. Son câble de 6 m et son rayon d’action de 9 m permettent de couvrir une pièce avec moins de changements de prise.",
    specifications: {
      Type: 'Aspirateur traîneau sans sac',
      Technologie: 'Cyclone Force avec turbine anti-emmêlement',
      'Capacité du bac': '1,5 L',
      'Puissance électrique maximale': '1800 W',
      "Puissance d’aspiration": '380 W',
      'Niveau sonore': '87 dBA',
      'Longueur du câble': '6 m',
      "Rayon d’action": '9 m',
      Poids: '4,6 kg',
      'Dimensions (L × H × P)': '272 × 243 × 398 mm',
    },
    imageFilename: 'product_69.png',
    sourceUrl: 'https://www.samsung.com/africa_fr/vacuum-cleaners/canister/vc2100m-canister-with-cyclone-force-and-anti-tangle-turbine-vitality-blue-vc18m2120sb-sg/',
  },
  89: {
    expectedBrand: 'Bosch',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur balai',
    name: 'Bosch BCS711XXL — Aspirateur balai sans fil Unlimited 7',
    shortDescription: 'Aspirateur balai sans fil Unlimited 7 avec tube flexible à 90°, batterie 18 V interchangeable et autonomie maximale de 40 min.',
    description: "Le Bosch BCS711XXL Unlimited 7 est un aspirateur balai sans fil doté d’un tube flexible à 90° pour atteindre plus facilement les zones sous les meubles. Sa batterie 18 V de 3 Ah est interchangeable avec les appareils Power For All Alliance et offre jusqu’à 40 minutes d’autonomie. La brosse motorisée AllFloor DynamicPower avec éclairage LED et le mode automatique adaptent le nettoyage aux différents sols.",
    specifications: {
      Type: 'Aspirateur balai sans fil et sans sac',
      Batterie: 'Lithium-ion 18 V, 3 Ah, interchangeable Power For All Alliance',
      'Autonomie maximale': '40 min en mode Eco sans brosse motorisée',
      'Autonomie avec brosse motorisée': '30 min en mode Eco, 15 min en mode Auto, 10 min en mode Turbo',
      'Temps de charge': '5 h',
      'Capacité du bac': '0,3 L',
      'Niveaux de puissance': 'Eco, Auto et Turbo',
      Filtration: 'Filtration de 99,9 % des poussières',
      'Poids prêt à l’emploi': '2,9 kg',
      'Équipement': 'Tube flexible à 90° et brosse AllFloor DynamicPower avec LED',
    },
    imageFilename: 'product_89.png',
    sourceUrl: 'https://www.bosch-home.com/ch/fr/product/BCS711XXL',
  },
  94: {
    expectedBrand: 'Brandt',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur balai',
    name: 'Brandt ASB30R — Aspirateur balai 2-en-1 sans fil',
    shortDescription: 'Aspirateur balai multifonction 2-en-1 avec tube flexible, batterie amovible 25,2 V et autonomie maximale de 48 min.',
    description: "Le Brandt ASB30R est un aspirateur balai multifonction 2-en-1 équipé d’un tube flexible pour nettoyer sous les meubles. Sa batterie lithium-ion amovible de 25,2 V atteint 48 minutes d’autonomie et son bac de 0,5 L se vide sans sac. Trois vitesses, un filtre HEPA lavable et une base murale complètent cet appareil pensé pour un usage polyvalent.",
    specifications: {
      Type: 'Aspirateur balai multifonction 2-en-1 sans fil',
      Batterie: 'Lithium-ion amovible 25,2 V',
      'Autonomie maximale': '48 min',
      'Temps de charge': '5 h',
      'Capacité du bac': '0,5 L',
      Filtration: 'Filtre HEPA anti-allergie lavable',
      'Niveaux de puissance': '3',
      'Poids net': '2,96 kg',
      'Niveau sonore': '78 dB',
      'Accessoires inclus': 'Tête 2-en-1, support mural, suceur plat et brosse ronde',
    },
    imageFilename: 'product_94.png',
    sourceUrl: 'https://www.brandt.fr/balai/1423--asb30r-3660767986862.html',
  },
  96: {
    expectedBrand: 'Brandt',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur traîneau',
    name: 'Brandt ASTAS3B — Aspirateur traîneau avec sac',
    shortDescription: 'Aspirateur traîneau avec sac de 3 L, filtre HEPA 12 lavable, tube télescopique et rayon d’action de 10 m.',
    description: "Le Brandt ASTAS3B est un aspirateur traîneau avec sac de 3 L destiné au nettoyage des sols durs, tapis et parquets. Son filtre HEPA 12 lavable, son variateur de puissance et son indicateur de sac plein facilitent l’entretien au quotidien. Il dispose d’un rayon d’action de 10 m et d’un tube télescopique.",
    specifications: {
      Type: 'Aspirateur traîneau avec sac',
      'Capacité du sac': '3 L',
      Filtration: 'HEPA 12 lavable',
      'Puissance maximale': '700 W',
      "Puissance d’aspiration maximale": '150 AirW',
      'Niveau sonore': '72 dB',
      "Rayon d’action": '10 m',
      Tube: 'Télescopique',
      'Poids net': '4,8 kg',
      'Accessoires inclus': 'Sac microfibre, brosse principale, brosse parquet et brosse/suceur 2-en-1',
    },
    imageFilename: 'product_96.png',
    sourceUrl: 'https://www.brandt.fr/traineau-avec-sac/1416--astas3b-3660767986923.html',
  },
  120: {
    expectedBrand: 'Toshiba',
    expectedCategory: 'Aspirateur',
    expectedType: 'Aspirateur balai',
    name: 'Toshiba VC-CLS13 — Aspirateur balai sans fil compact',
    shortDescription: 'Aspirateur balai sans fil compact de 1,2 kg avec bac de 0,15 L et environ 32 min d’autonomie standard avec la tête.',
    description: "Le Toshiba VC-CLS13 est un aspirateur balai sans fil compact qui ne pèse que 1,2 kg prêt à l’emploi. Son bac de 0,15 L et sa batterie lithium-ion offrent environ 32 minutes de nettoyage en mode standard avec la tête, pour une recharge d’environ 4,5 heures. La brosse ronde et le suceur plat permettent de passer des sols aux zones étroites.",
    specifications: {
      Type: 'Aspirateur balai sans fil cyclonique',
      'Capacité du bac': '0,15 L',
      Batterie: 'Lithium-ion',
      'Autonomie en mode standard': 'Environ 32 min avec la tête, 35 min sans la tête',
      'Autonomie en mode recommandé': 'Environ 20 min',
      'Autonomie en mode fort': 'Environ 8 min',
      'Temps de charge': 'Environ 4,5 h',
      'Poids prêt à l’emploi': '1,2 kg',
      'Dimensions (L × P × H)': '230 × 140 × 1020 mm',
      'Accessoires inclus': 'Brosse ronde, suceur plat et brosse d’entretien',
    },
    imageFilename: 'product_120.png',
    sourceUrl: 'https://www.toshiba-lifestyle.com/jp/vacuum_cleaners/vc-cls13/spec/',
  },
});

const VERIFIED_PRODUCT_IDS = Object.freeze(
  Object.keys(VERIFIED_PRODUCT_DETAILS).map(Number).sort((a, b) => a - b),
);

function resolveVerifiedProductImage(relativePath) {
  if (!relativePath) return null;

  const pathSegments = relativePath.split('/');
  if (!fs.existsSync(path.join(PRODUCT_IMAGE_DIRECTORY, ...pathSegments))) return null;

  const publicApiUrl = (process.env.PUBLIC_API_URL
    || `http://localhost:${process.env.PORT || 5050}`)
    .replace(/\/$/, '');
  const encodedPath = pathSegments.map(encodeURIComponent).join('/');
  return `${publicApiUrl}/images/products/${encodedPath}`;
}

function applyVerifiedProductDetails(product) {
  const details = VERIFIED_PRODUCT_DETAILS[product.id];
  if (!details) return product;

  const imageRelativePath = PRODUCT_IMAGE_PATHS[product.id]
    || details.imageRelativePath
    || details.imageFilename
    || null;

  if (product.brand !== details.expectedBrand
    || product.category !== details.expectedCategory
    || product.name !== details.expectedType) {
    throw new Error(
      `Le produit #${product.id} ne correspond plus à la ligne officielle attendue `
      + `(${details.expectedBrand}, ${details.expectedType}, ${details.expectedCategory}).`,
    );
  }

  return {
    ...product,
    name: details.name,
    shortDescription: details.shortDescription,
    description: details.description,
    specifications: { ...details.specifications },
    imageFilename: details.imageFilename || null,
    imageRelativePath,
    imageUrl: resolveVerifiedProductImage(imageRelativePath),
    verificationSource: details.sourceUrl,
  };
}

module.exports = {
  VERIFIED_PRODUCT_DETAILS,
  VERIFIED_PRODUCT_IDS,
  applyVerifiedProductDetails,
  resolveVerifiedProductImage,
};
